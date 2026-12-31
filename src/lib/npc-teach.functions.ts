import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminOnly } from "@/lib/admin-only";
import { RULE_MOST, RULES_MOST, sameVoice, tidyRule, tidyVoice, VOICE_MOST, VOICES, type Voice } from "@/lib/npc-voices";
import { npcOf } from "@/lib/npcs";
import type { Sample } from "@/lib/npc-teach.server";

const key = z.enum(["blacksmith", "jester", "gatekeeper"]);
const words = (most: number, least = 0) => z.string().trim().min(least, "Say how it talks.").max(most);
const voice = z.object({ how: words(VOICE_MOST.how, 1), likes: words(VOICE_MOST.likes), cold: words(VOICE_MOST.cold), lines: words(VOICE_MOST.lines) }).transform(tidyVoice);
const rule = z.string().transform(tidyRule).pipe(z.string().min(1, "Write the rule first.").max(RULE_MOST));
const id = z.string().uuid();

export interface NpcRule { id: string; body: string; active: boolean }
export interface NpcBook { voice: Voice; /** Nobody changed it. */ original: boolean; rules: NpcRule[] }

type Ctx = { supabase: { rpc: (name: any, args: any) => PromiseLike<unknown> } };
const log = (ctx: Ctx, action: string, npc: z.infer<typeof key>, details: Record<string, unknown> = {}) =>
  ctx.supabase.rpc("log_admin_action", { _action: action, _target_type: "npc", _target_id: npcOf(npc).id, _details: details });
const table = async (name: "npc_voices" | "npc_rules") => (await import("@/lib/npcs.server")).npcDb.from(name);
const failed = (e: { message: string; code?: string }) => new Error(
  e.message.includes("npc_rules_full") ? `${RULES_MOST} rules are on already. Switch one off first.` : e.code === "23505" ? "That rule is there already." : "Couldn't save that. Try again.");

/** How it talks and its rules, for its page. */
export const readNpcBook = createServerFn({ method: "GET" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key }).parse(i))
  .handler(async ({ data }): Promise<NpcBook> => {
    const [v, r] = await Promise.all([
      (await table("npc_voices")).select("how, likes, cold, lines").eq("npc_key", data.key).maybeSingle(),
      (await table("npc_rules")).select("id, body, active").eq("npc_key", data.key).order("created_at").limit(200),
    ]);
    if (v.error || r.error) throw new Error("Couldn't read what's saved. Try again.");
    return { voice: (v.data as Voice | null) ?? VOICES[data.key], original: !v.data, rules: (r.data ?? []) as NpcRule[] };
  });

/** From the next line on. */
export const saveNpcVoice = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key, voice }).parse(i))
  .handler(async ({ data, context }) => {
    const voices = await table("npc_voices"), original = sameVoice(data.voice, VOICES[data.key]);
    // Today's own text isn't kept, so it follows the game when that changes.
    const { error } = original ? await voices.delete().eq("npc_key", data.key) : await voices.upsert({ npc_key: data.key, ...data.voice, updated_at: new Date().toISOString() });
    if (error) throw failed(error);
    await log(context, original ? "npc.voice_reset" : "npc.voice", data.key, original ? {} : data.voice as never);
    return { original };
  });

export const addNpcRule = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key, body: rule }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (await table("npc_rules")).insert({ npc_key: data.key, body: data.body });
    if (error) throw failed(error);
    await log(context, "npc.rule_add", data.key, { rule: data.body });
    return { ok: true };
  });

export const changeNpcRule = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ id, body: rule.optional(), active: z.boolean().optional() }).refine((x) => x.body !== undefined || x.active !== undefined).parse(i))
  .handler(async ({ data: { id, ...change }, context }) => {
    const { data: done, error } = await (await table("npc_rules")).update(change).eq("id", id).select("npc_key, body, active").maybeSingle();
    if (error) throw failed(error);
    if (!done) throw new Error("That rule is gone.");
    await log(context, "npc.rule_change", done.npc_key, { rule: done.body, active: done.active });
    return { ok: true };
  });

export const deleteNpcRule = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ id }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: done, error } = await (await table("npc_rules")).delete().eq("id", data.id).select("npc_key, body").maybeSingle();
    if (error) throw failed(error);
    if (done) await log(context, "npc.rule_delete", done.npc_key, { rule: done.body });
    return { ok: true };
  });

/** It writes a waiting line again. It never posts it. */
export const tryNpcAgain = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ id, line: z.string().trim().min(1).max(1000), note: rule }).parse(i))
  .handler(async ({ data }) => (await import("@/lib/npc-teach.server")).tryAgain(data.id, data.line, data.note));

/** Three sample lines with what's in the fields now. */
export const tryNpcOut = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key, voice }).parse(i))
  .handler(async ({ data }): Promise<Sample[]> => (await import("@/lib/npc-teach.server")).tryOut(data.key, data.voice));
