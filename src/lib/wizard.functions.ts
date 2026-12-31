import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOST_TURNS } from "@/game/wizard-talk";
import { FIXES, pieceBase, type Chest } from "@/lib/shards";
import { makePiece, sayable, type PieceMade, type PieceWish } from "@/lib/wizard-make";

const LineIn = z.object({ k: z.string().max(12), v: z.record(z.string().max(12), z.string().max(400)) }).passthrough();
const PieceIn = z.object({ structure: z.boolean(), lines: z.array(LineIn).max(16), name: z.string().max(60).optional(), fx: z.record(z.string().max(20), z.string().max(30)).optional() });
/** What an earlier answer was for, when it isn't what they meant. */
export const FixIn = z.object({ id: z.string().uuid(), wish: z.string().min(1).max(500) });
const WishIn = z.object({
  text: z.string().trim().min(2).max(400),
  /** What was said before, and the piece as it was then. */
  past: z.array(z.object({
    you: z.string().max(400), he: z.string().max(400),
    made: z.object({ name: z.string().max(60).optional(), look: z.string().max(60).optional(), structure: z.boolean(), lines: z.array(LineIn).max(16) }).optional(),
  })).max(MOST_TURNS).optional(),
  was: PieceIn.optional(),
  fix: FixIn.extend({ before: PieceIn.optional() }).optional(),
});

/** Why he didn't: he's resting for everybody, there aren't enough shards for it, or no free try is left. */
export type NotCast = "resting" | "empty" | "fixes";
type Cast = { ok: true; chest?: Chest; ask?: string } & PieceMade | { ok: false; why?: NotCast; chest?: Chest };

/** The Wizard: a wish in the player's own words becomes a piece, or a change to the one that's there.
 *  The plain reader answers whenever he doesn't, so an ask that can't be paid or counted isn't made. */
export const castSpell = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => WishIn.parse(i))
  .handler(async ({ data }): Promise<Cast> => {
    const wish = data as unknown as PieceWish & { fix?: { id: string } }, { was, fix } = wish;
    // An older ability isn't one of his sentences. That stays with the plain reader, and costs nothing.
    if (was && !sayable(was.lines)) return { ok: false };
    const { pictures } = await import("@/lib/pictures.server");
    const { pieceRules: rules } = await import("@/lib/wizard-rules");
    const { askWizard, keepMistake } = await import("@/lib/wizard-ask.server");
    const res = await askWizard<PieceMade>(rules(pictures()), async (ask, look) => {
      if (fix) await keepMistake("piece", fix.wish, { before: fix.before, made: was }, data.text);
      return makePiece(wish, ask, look);
    }, { fix: fix?.id, pays: { base: pieceBase(!!was), each: 0, most: 0, used: () => 0 } });
    return res.ok ? { ok: true, ...res.made, chest: res.chest, ask: res.ask } : res;
  });

/** They say he got it right. Kept without their name, once for each ask. */
export const rightAsk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => FixIn.extend({ makes: z.enum(["piece", "game"]), made: z.unknown() }).refine((d) => JSON.stringify(d).length < 60_000).parse(i))
  .handler(async ({ data, context }): Promise<void> => {
    const { shards } = await import("@/lib/shards.server");
    await shards("right_ask", { _user: context.userId, _id: data.id, _makes: data.makes, _wish: data.wish, _made: { made: data.made } });
  });

/** Still wrong after both free tries: the shards go back, a few times a day. */
export const giveUpAsk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => FixIn.extend({ makes: z.enum(["piece", "game"]), made: z.unknown() }).refine((d) => JSON.stringify(d).length < 60_000).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; chest: Chest } | null> => {
    if (context.claims.is_anonymous) return null;
    const { shards } = await import("@/lib/shards.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`maker:wrong:${context.userId}`, FIXES.day / FIXES.each, 86_400))) return null;
    const { back, ...chest } = await shards<Chest & { back: number }>("return_wrong_ask", { _user: context.userId, _id: data.id });
    if (back) await (await import("@/lib/wizard-ask.server")).keepMistake(data.makes, data.wish, { made: data.made }, null);
    return { back, chest };
  });
