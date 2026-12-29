import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { COLORS_IDS, COVER_STYLE_IDS, drawnAs, FIRST_LOOK, sealOf, STYLE_IDS, type DrawAsk } from "@/lib/drawing-looks";
import { SHARDS, type Chest } from "@/lib/shards";

const NOT_NOW = "The Wizard can't draw right now. Your shards are back in your chest.";
const LOST_A_DAY = 2;
const RESTING = "The Wizard has drawn all he can today. Your shards are back in your chest. Try again tomorrow.";
const NOT_HIS = "The Wizard only goes on with pictures he drew.";
const ACCOUNT = "Drawing needs a free account.";

/** The player's own chest. The first look each day fills it up. Null for a guest, who has none.
 *  `known` is only for one that has been opened before, or that has something coming, as every badge
 *  does: nobody else needs one before they use it. */
export const openChest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ known: z.boolean().optional() }).parse(i ?? {}))
  .handler(async ({ data, context }): Promise<Chest | null> => {
    if (context.claims.is_anonymous) return null;
    // A friend who joined from a link, or who brought one, has something coming once the friend has played.
    const { friendPresents } = await import("@/lib/friends-brought.server");
    const friends = await friendPresents(context.userId).catch(() => false);
    if (data.known && !friends) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: has }, { data: gift }] = await Promise.all([
        supabaseAdmin.from("chests" as never).select("user_id").eq("user_id", context.userId).maybeSingle(),
        supabaseAdmin.from("player_badges").select("badge").eq("user_id", context.userId).limit(1),
      ]);
      if (!has && !gift?.length) return null;
    }
    const { checkPlayed, shards } = await import("@/lib/shards.server");
    await checkPlayed(context.userId).catch(() => {});
    const chest = await shards<Chest>("open_chest", { _user: context.userId });
    if (chest.won.length) await shards("chest_told", { _user: context.userId });
    return chest;
  });

/** How full the community chest is. Everybody can see it. */
export const communityChest = createServerFn({ method: "GET" }).handler(async (): Promise<number> => {
  const { shards } = await import("@/lib/shards.server");
  return shards<number>("community_shards");
});

type Drawn = { ok: true; pictures: string[]; half?: boolean; chest: Chest } | { ok: false; error: string; chest: Chest | null };

/** Pays for one drawing and has it made. What didn't come out goes back. */
async function paidDrawing(user: string, id: string, draw: (key: string) => Promise<string | null>[]): Promise<Drawn> {
  const { giveOneBack, shards, spendOnOne } = await import("@/lib/shards.server");
  const { playerMay, takeMakerAi } = await import("@/lib/maker-ai.server");
  if (!(await playerMay(user, "drawing"))) return { ok: false, error: "The Wizard has drawn a lot for you today. Try again tomorrow.", chest: null };
  const { paid, ...chest } = await spendOnOne(user, id, SHARDS.drawing);
  if (!paid) return { ok: false, error: `A drawing takes ${SHARDS.drawing} shards.`, chest };
  let pictures: string[] = [], asked = 0, why = NOT_NOW;
  try {
    const key = process.env.LOVABLE_API_KEY;
    const may = key ? await takeMakerAi("drawing") : "unknown";
    if (may === "day") why = RESTING;
    if (key && may === "ok") {
      const all = await Promise.allSettled(draw(key));
      asked = all.length;
      pictures = all.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
      for (const r of all) if (r.status === "rejected") console.warn("[wizard] drawing failed:", (r.reason as Error).message);
    }
  } catch (e) {
    console.warn("[wizard] drawing failed:", (e as Error).message);
  }
  // They may have asked him something else in the meantime, so the count is a new one.
  if (pictures.length && pictures.length === asked) return { ok: true, pictures, chest: await shards<Chest>("open_chest", { _user: user }).catch(() => chest) };
  try {
    // Only one of two came out, so half of it goes back.
    if (pictures.length) return { ok: true, pictures, half: true, chest: await giveOneBack(user, id, Math.ceil(SHARDS.drawing / 2)) };
    return { ok: false, error: why, chest: await giveOneBack(user, id) };
  } catch (e) {
    console.warn("[wizard] shards not returned:", (e as Error).message);
    return pictures.length ? { ok: true, pictures, chest } : { ok: false, error: "The Wizard can't draw right now. Try again in a moment.", chest };
  }
}

const PieceIn = z.object({ name: z.string().trim().max(60).optional(), wish: z.string().trim().max(400).optional() });
const ASKS_A_DAY = 60;

/** Before he draws: a question when he can't tell what the piece looks like. It costs next to nothing, so
 *  the player pays nothing, and whenever it doesn't work out he just draws. */
export const beforeDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: z.string().trim().min(2).max(200), piece: PieceIn }).parse(i))
  .handler(async ({ data: { text, piece }, context }): Promise<DrawAsk | null> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key || context.claims.is_anonymous) return null;
    try {
      const { withinLimit } = await import("@/lib/rate-limit.server");
      if (!(await withinLimit(`maker:drawask:${context.userId}`, ASKS_A_DAY, 86_400))) return null;
      const [{ generateText }, { createLovableAiGatewayProvider }, { ASK_FIRST, askedFirst, askFirstAbout }] = await Promise.all([import("ai"), import("@/lib/ai-gateway.server"), import("@/lib/drawing.server")]);
      const { text: answer } = await generateText({
        model: createLovableAiGatewayProvider(key)("openai/gpt-6-luna"),
        system: ASK_FIRST, prompt: askFirstAbout(text, piece), maxOutputTokens: 1_000,
        providerOptions: { lovable: { reasoningEffort: "low" } },
        maxRetries: 0, abortSignal: AbortSignal.timeout(6_000),
      });
      return askedFirst(answer);
    } catch (e) {
      console.warn("[wizard] no question before drawing:", (e as Error).message);
      return null;
    }
  });

/** Two pictures to pick from. Nothing is kept here: the one they pick goes through the same editor
 *  and the same check as a picture of their own. `id` is the page's own number for this drawing. */
export const drawPiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    text: z.string().trim().min(2).max(200), id: z.string().uuid(),
    // A page opened before there was something to choose doesn't send these.
    colors: z.enum(COLORS_IDS).default(FIRST_LOOK.colors), style: z.enum(STYLE_IDS).default(FIRST_LOOK.style),
    piece: PieceIn.optional(),
  }).parse(i))
  .handler(async ({ data: { text, id, piece, ...look }, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawOne, sealed } = await import("@/lib/drawing.server");
    const one = async (key: string, take: number) => {
      const url = await drawOne(key, text, take, look, piece);
      return url && sealed(url, look.colors === "sides" ? { is: "white" } : {});
    };
    return paidDrawing(context.userId, id, (key) => [one(key, 0), one(key, 1)]);
  });

/** The White one they picked, once more in Black. It takes as much as two new pictures, because he has to
 *  look at the White one for it. */
export const drawBlack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ white: z.string().max(4_000_000), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawBlackOf, isSealed, sealed } = await import("@/lib/drawing.server");
    if (!(await isSealed(data.white))) return { ok: false, error: NOT_HIS, chest: null };
    const seal = sealOf(data.white)!;
    return paidDrawing(context.userId, data.id, (key) => [drawBlackOf(key, data.white).then((url) => url && sealed(url, { is: "black", of: seal }))]);
  });

/** One of his pictures with something different about it, in the player's words. The one before stays too. */
export const changeDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ picture: z.string().max(4_000_000), text: z.string().trim().min(2).max(200), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawChanged, isSealed, sealed } = await import("@/lib/drawing.server");
    if (!(await isSealed(data.picture))) return { ok: false, error: NOT_HIS, chest: null };
    const marks = drawnAs(data.picture) === "white" ? { is: "white" } : undefined;
    return paidDrawing(context.userId, data.id, (key) => [drawChanged(key, data.picture, data.text).then((url) => url && sealed(url, marks))]);
  });

/** A cover for the player's own shared game, with the game's own pieces on it. Saving it goes the same
 *  way as a picture of their own, check included. */
export const drawCover = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    gameId: z.string().uuid(), text: z.string().trim().max(200), id: z.string().uuid(),
    // A page opened before there were styles doesn't send one.
    style: z.enum(COVER_STYLE_IDS).default("storybook"),
  }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { gameForCover } = await import("@/lib/cover-game.server");
    const game = await gameForCover(data.gameId, context.userId, data.text);
    if (!game) return { ok: false, error: "You can only change your own pictures.", chest: null };
    const { drawCoverOf } = await import("@/lib/drawing.server");
    return paidDrawing(context.userId, data.id, (key) => [drawCoverOf(key, game, data.text, data.style)]);
  });

/** The answer never came: the phone lost its connection, or the page was closed. What it cost goes back,
 *  a few times a day at most, because only the page knows that the pictures didn't arrive. */
export const lostDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; chest: Chest | null }> => {
    if (context.claims.is_anonymous) return { back: 0, chest: null };
    const { giveOneBack, shards } = await import("@/lib/shards.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`maker:lost:${context.userId}`, LOST_A_DAY, 86_400))) return { back: 0, chest: await shards<Chest>("open_chest", { _user: context.userId }) };
    const { back, ...chest } = await giveOneBack(context.userId, data.id);
    return { back, chest };
  });
