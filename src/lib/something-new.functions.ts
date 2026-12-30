import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { checkSpell } from "@/game/wish";
import type { Line } from "@/game/sentences";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SHARDS, type Chest } from "@/lib/shards";
import { NEW_A_DAY, onlyLooks, whatsNew, type NewAnswer, type Offer } from "@/lib/something-new";
import { makePiece, sayable, type PieceMade, type PieceNow } from "@/lib/wizard-make";

const LineIn = z.object({ k: z.string().max(12), v: z.record(z.string().max(12), z.string().max(400)) }).passthrough();
const PieceIn = z.object({ structure: z.boolean(), lines: z.array(LineIn).max(16), name: z.string().max(60).optional(), fx: z.record(z.string().max(20), z.string().max(30)).optional() });
const Text = z.string().trim().min(3, "Say a little more.").max(400);

type Row = { text: string; was: z.infer<typeof PieceIn>; pieceId?: string };
const details = ({ text, was }: Row, more: { missing?: string; offered?: string } = {}) => ({ wish: text, ...more, made: { name: was.name, structure: was.structure, lines: was.lines } });
const tell = async (id: string, text: string, name?: string) => {
  // The request is saved. A failed notice must never look like a lost one.
  try {
    await (await import("@/lib/notify-admins.server")).notifyAdmins({ kind: "ability_request", title: name ? `New request for "${name}"` : "New request for a piece", body: text, link: "/admin/reports?tab=abilities", about: id });
  } catch (e) { console.warn("[new] admin notice failed:", (e as Error).message); }
};

/** An idea in the player's own words. Asking is free: the Wizard looks at it on us, and nothing changes
 *  until they say yes to what he'd make. What the game can't do is a request, with nothing else to tap. */
export const askForNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: Text, was: PieceIn, pieceId: z.string().uuid().optional() }).parse(i))
  .handler(async ({ data, context }): Promise<NewAnswer> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (data.pieceId) {
      const { data: piece } = await db.from("custom_pieces").select("author_id").eq("id", data.pieceId).maybeSingle();
      if (piece?.author_id !== context.userId) throw new Error("That piece isn't yours.");
    }
    if (!(await withinLimit(`ability-request:${context.userId}`, NEW_A_DAY, 86_400))) return { is: "limit" };

    // It's a request from the start, so it isn't lost when they close the page. It goes when it isn't one after all.
    const { data: row, error } = await db.from("piece_ability_requests").insert({
      piece_id: data.pieceId ?? null, author_id: context.userId, request_text: data.text, kind: "wish", details: details(data),
    } as never).select("id").single();
    if (error || !row) throw new Error("That didn't send. Please try again.");
    const id = (row as { id: string }).id;
    const keep = async (missing?: string) => {
      if (missing) await db.from("piece_ability_requests").update({ details: details(data, { missing }) } as never).eq("id", id);
      await tell(id, data.text, data.was.name);
    };
    const drop = () => db.from("piece_ability_requests").delete().eq("id", id).then(() => {});

    const was = data.was as unknown as PieceNow;
    // An older ability isn't one of the Wizard's sentences, so a person looks at it.
    if (!sayable(was.lines)) { await keep(); return { is: "sent", cant: false }; }
    try {
      const { pictures } = await import("@/lib/pictures.server");
      const { pieceRules } = await import("@/lib/wizard-rules");
      const { askWizard } = await import("@/lib/wizard-ask.server");
      const res = await askWizard<PieceMade>(pieceRules(pictures()), (ask, look) => makePiece({ text: data.text, was }, ask, look), { onUs: true });
      if (!res.ok) { await keep(); return { is: "sent", cant: false }; }
      const { spell, say } = res.made;
      if (!spell) { await drop(); return say ? { is: "says", say } : { is: "same" }; }
      const changes = whatsNew(spell, was.lines, was.fx).length > 0 || onlyLooks(spell, was.lines, was.fx);
      if (spell.missing) {
        await keep(spell.missing);
        return changes ? { is: "can", spell, missing: spell.missing } : { is: "sent", cant: true };
      }
      await drop();
      return changes ? { is: "can", spell } : { is: "same" };
    } catch (e) {
      console.warn("[new] not looked at:", (e as Error).message);
      await keep();
      return { is: "sent", cant: false };
    }
  });

/** They want it. Only now does it take shards. */
export const payForNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ id: string | null; chest: Chest }> => {
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { spendOnOne } = await import("@/lib/shards.server");
    const id = crypto.randomUUID(), { paid, ...chest } = await spendOnOne(context.userId, id, SHARDS.ask);
    return { id: paid ? id : null, chest };
  });

/** Undone right after. The shards go back, once. */
export const undoNew = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; chest: Chest }> => {
    const { giveOneBack } = await import("@/lib/shards.server");
    const { back, ...chest } = await giveOneBack(context.userId, data.id);
    return { back, chest };
  });

/** What was offered isn't what they meant, so people look at it. */
export const notWhatIMeant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: Text, was: PieceIn, offered: z.string().max(600) }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (context.claims.is_anonymous) return { ok: false };
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`not-meant:${context.userId}`, NEW_A_DAY, 86_400))) return { ok: false };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await db.from("piece_ability_requests").insert({
      piece_id: null, author_id: context.userId, request_text: data.text, kind: "wish", details: details(data, { offered: data.offered }),
    } as never).select("id").single();
    if (error || !row) return { ok: false };
    await tell((row as { id: string }).id, data.text, data.was.name);
    return { ok: true };
  });

/** They had saved the piece and gone on. The offer waits under their bell, and opens with the piece. */
export const keepOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    pieceId: z.string().uuid(), text: Text, missing: z.string().max(400).optional(), base: z.array(LineIn).max(16),
    spell: z.object({ structure: z.boolean(), lines: z.array(LineIn).max(16) }).passthrough(),
  }).refine((d) => JSON.stringify(d).length < 40_000).parse(i))
  .handler(async ({ data, context }): Promise<{ link: string } | null> => {
    const base = data.base as unknown as Line[], spell = checkSpell(data.spell, base);
    if (!spell || context.claims.is_anonymous) return null;
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`keep-offer:${context.userId}`, NEW_A_DAY, 86_400))) return null;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: piece } = await db.from("custom_pieces").select("author_id, slug, name").eq("id", data.pieceId).maybeSingle();
    if (piece?.author_id !== context.userId) return null;
    const id = crypto.randomUUID(), link = `/pieces/${piece.slug}/edit?offer=${id}`;
    const offer: Offer = { text: data.text, spell, base, ...(data.missing ? { missing: data.missing } : {}) };
    const { error } = await db.from("notifications").insert({ id, user_id: context.userId, kind: "ability_reply", title: "We can make that!", body: `"${data.text}", for your ${piece.name}. Tap to see it.`, link, metadata: { offer } } as never);
    return error ? null : { link };
  });
