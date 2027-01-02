import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminOnly } from "@/lib/admin-only";
import { AWAY_DAYS } from "@/lib/desk";

const One = z.object({ kind: z.enum(["request", "support"]), id: z.string().uuid() });
type Ctx = { supabase: any };
const log = (ctx: Ctx, action: string, kind: string, id: string | null) =>
  ctx.supabase.rpc("log_admin_action", { _action: action, _target_type: kind === "support" ? "support_message" : kind === "request" ? "ability_request" : kind, _target_id: id, _details: {} as never });

/** What players asked for, and how the owner's desk stands. Admins only, like everything here. */
export const readDesk = createServerFn({ method: "GET" })
  .middleware([adminOnly])
  .handler(async ({ context }) => (await import("@/lib/desk.server")).readDeskAsks(context.userId));

export const deskCount = createServerFn({ method: "GET" })
  .middleware([adminOnly])
  .handler(async ({ context }) => {
    const [count, news] = await Promise.all([
      (await import("@/lib/desk.server")).countWaiting(),
      context.supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", context.userId).is("read_at", null).like("link", "/admin%"),
    ]);
    return { count, news: news.count ?? 0 };
  });

/** Puts one ask in plain words. It costs the player nothing. */
export const sumUpAsk = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => One.parse(i))
  .handler(async ({ data }) => ({ note: await (await import("@/lib/desk.server")).sumUp(data.kind, data.id) }));

export const approveForBuild = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => One.extend({ on: z.boolean(), note: z.string().trim().max(600).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await (await import("@/lib/desk.server")).approveAsk(data.kind, data.id, data.on, data.note);
    await log(context, data.on ? "desk.approve" : "desk.unapprove", data.kind, data.id);
    return { ok: true };
  });

/** A request is built, or won't be. Whoever asked hears it from the Blacksmith at once. */
export const finishRequest = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), built: z.boolean(), message: z.string().trim().min(1, "Write a line for the player.").max(1000) }).parse(i))
  .handler(async ({ data, context }) => {
    await (await import("@/lib/desk.server")).closeAsk(data.id, data.built, data.message, context.userId);
    await log(context, data.built ? "desk.built" : "desk.no_fit", "request", data.id);
    return { ok: true };
  });

/** Ignored, or done already. The player isn't told. With `was` it comes back the way it stood. */
export const setRequestAside = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.union([
    z.object({ id: z.string().uuid(), how: z.enum(["ignore", "done"]) }),
    z.object({ id: z.string().uuid(), was: z.object({ status: z.enum(["pending", "answered", "approved", "declined"]), list_state: z.enum(["asked", "building"]).nullable() }) }),
  ]).parse(i))
  .handler(async ({ data, context }) => {
    const desk = await import("@/lib/desk.server");
    if ("was" in data) await desk.bringBack(data.id, data.was);
    const was = "how" in data ? await desk.setAside(data.id, data.how, context.userId) : null;
    await log(context, "how" in data ? `desk.${data.how}` : "desk.bring_back", "request", data.id);
    return { was };
  });

/** What came in through support is built. The answer itself goes out through the support message. */
export const finishSupport = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await (await import("@/lib/desk.server")).supportBuilt(data.id);
    await log(context, "desk.built", "support", data.id);
    return { ok: true };
  });

/** While the owner is away, drafts that waited a few hours go out by themselves. */
export const setAway = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ on: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { npcDb: db } = await import("@/lib/npcs.server");
    const until = data.on ? new Date(Date.now() + AWAY_DAYS * 86_400_000).toISOString() : null;
    const { error } = await db.from("npcs").update({ alone_until: until }).not("id", "is", null);
    if (error) throw new Error("Couldn't change that. Try again.");
    await log(context, data.on ? "npc.away_on" : "npc.away_off", "npc", null);
    return { until };
  });
