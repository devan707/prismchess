import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { COLORS_IDS, COVER_STYLE_IDS, drawnAs, FIRST_LOOK, sealOf, MOST_SAVED, STYLE_IDS, STYLE_WORDS, styleOf, type DrawAsk, type DrawingLook, type SavedStyle } from "@/lib/drawing-looks";
import { SHARDS, type Chest } from "@/lib/shards";

const NOT_NOW = "The Wizard can't draw right now. Your shards are back in your chest.";
const LOST_A_DAY = 2;
const RESTING = "The Wizard has drawn all he can today. Your shards are back in your chest. Try again tomorrow.";
const A_LOT = "The Wizard has drawn a lot for you today. Try again tomorrow.";
const NOT_HIS = "The Wizard only goes on with pictures he drew.";
const ACCOUNT = "Drawing needs a free account.";
const STILL_FREE = "The Wizard can't draw right now. Your free redraw is still there.";

/** Drawn once more for free: the number of the one that's paid for, and what was wrong with it. */
const Again = z.object({ id: z.string().uuid(), wrong: z.string().trim().min(2).max(200) }).optional();
type Again = z.infer<typeof Again>;

/** The player's own chest. When its week is over it's filled up, if the server's round didn't get to it yet. Null for a guest, who has none.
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
    if (chest.won.length || chest.filled) await shards("chest_told", { _user: context.userId });
    return chest;
  });

/** How full the community chest is. Everybody can see it. */
export const communityChest = createServerFn({ method: "GET" }).handler(async (): Promise<number> => {
  const { shards } = await import("@/lib/shards.server");
  return shards<number>("community_shards");
});

/** `redraw`: it can be drawn once more for free. */
type Drawn = { ok: true; pictures: string[]; half?: boolean; redraw?: boolean; chest: Chest | null } | { ok: false; error: string; /** Its free redraw is gone. */ used?: boolean; chest: Chest | null };

type Draw = (key: string) => Promise<string | null>[];

/** Has it drawn, unless everybody's limit is reached. */
async function drawAll(draw: Draw): Promise<{ pictures: string[]; asked: number; resting: boolean }> {
  const { takeMakerAi } = await import("@/lib/maker-ai.server");
  try {
    const key = process.env.LOVABLE_API_KEY;
    const may = key ? await takeMakerAi("drawing") : "unknown";
    if (!key || may !== "ok") return { pictures: [], asked: 0, resting: may === "day" };
    const all = await Promise.allSettled(draw(key));
    for (const r of all) if (r.status === "rejected") console.warn("[wizard] drawing failed:", (r.reason as Error).message);
    return { pictures: all.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : [])), asked: all.length, resting: false };
  } catch (e) {
    console.warn("[wizard] drawing failed:", (e as Error).message);
    return { pictures: [], asked: 0, resting: false };
  }
}

/** "Not what I meant": the same drawing once more, and nobody pays. It counts for the day's limits like any other. */
async function freeDrawing(user: string, id: string, draw: Draw): Promise<Drawn> {
  const { shards } = await import("@/lib/shards.server");
  const { playerMay } = await import("@/lib/maker-ai.server");
  if (!(await playerMay(user, "drawing"))) return { ok: false, error: A_LOT, chest: null };
  const may = await shards<"ok" | "used" | "day">("take_free_redraw", { _user: user, _id: id });
  if (may !== "ok") return may === "day" ? { ok: false, error: "That was the last free redraw for today.", chest: null } : { ok: false, error: "There's no free redraw left for this one.", used: true, chest: null };
  const { pictures, resting } = await drawAll(draw);
  if (pictures.length) return { ok: true, pictures, chest: null };
  await shards("return_free_redraw", { _user: user, _id: id }).catch((e) => console.warn("[wizard] free redraw not returned:", (e as Error).message));
  return { ok: false, error: resting ? "The Wizard has drawn all he can today. Try again tomorrow." : STILL_FREE, chest: null };
}

/** Pays for one drawing and has it made. What didn't come out goes back. When all of it did, it can be drawn once more for free. */
async function paidDrawing(user: string, id: string, draw: Draw): Promise<Drawn> {
  const { giveOneBack, shards, spendOnOne } = await import("@/lib/shards.server");
  const { playerMay } = await import("@/lib/maker-ai.server");
  if (!(await playerMay(user, "drawing"))) return { ok: false, error: A_LOT, chest: null };
  const { paid, ...chest } = await spendOnOne(user, id, SHARDS.drawing);
  if (!paid) return { ok: false, error: `A drawing takes ${SHARDS.drawing} shards.`, chest };
  const { pictures, asked, resting } = await drawAll(draw);
  // They may have asked him something else in the meantime, so the count is a new one.
  if (pictures.length && pictures.length === asked) {
    const more = await shards<boolean>("offer_redraw", { _user: user, _id: id }).catch(() => false);
    return { ok: true, pictures, ...(more ? { redraw: true } : {}), chest: await shards<Chest>("open_chest", { _user: user }).catch(() => chest) };
  }
  try {
    // Only one of two came out, so half of it goes back.
    if (pictures.length) return { ok: true, pictures, half: true, chest: await giveOneBack(user, id, Math.ceil(SHARDS.drawing / 2)) };
    return { ok: false, error: resting ? RESTING : NOT_NOW, chest: await giveOneBack(user, id) };
  } catch (e) {
    console.warn("[wizard] shards not returned:", (e as Error).message);
    return pictures.length ? { ok: true, pictures, chest } : { ok: false, error: "The Wizard can't draw right now. Try again in a moment.", chest };
  }
}

/** A picture the player shows him. The page makes it small first. */
const Like = z.string().max(700_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/).optional();
const LOOKS_A_DAY = 40;
/** The same check as for a picture of their own, before anybody pays. What's wrong with it, or null. */
async function wrongWith(user: string, like: string | undefined): Promise<string | null> {
  if (!like) return null;
  const { withinLimit } = await import("@/lib/rate-limit.server");
  if (!(await withinLimit(`maker:like:${user}`, LOOKS_A_DAY, 86_400))) return A_LOT;
  const { checkPicture } = await import("@/lib/picture-check.server");
  const { answer } = await checkPicture(Uint8Array.from(atob(like.slice(like.indexOf(",") + 1)), (c) => c.charCodeAt(0)), "image/jpeg");
  return answer === "fine" ? null : answer === "failed" ? "The Wizard can't look at pictures right now. Say it in words, or try again in a moment. Nothing was paid."
    : "The Wizard can't use that picture. Try a different one. Nothing was paid.";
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

const drawing = (user: string, id: string, again: Again, draw: Draw) => again ? freeDrawing(user, again.id, draw) : paidDrawing(user, id, draw);

const service = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("drawing_styles");

/** The styles this player saved, newest first. */
export const savedStyles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SavedStyle[]> => {
    if (context.claims.is_anonymous) return [];
    const { data, error } = await (await service()).select("id, name, thumb, look").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(MOST_SAVED);
    if (error) throw new Error(error.message);
    return (data ?? []).map((s) => ({ id: s.id, name: s.name, thumb: s.thumb, look: { ...FIRST_LOOK, ...(s.look as Partial<DrawingLook>), saved: s.id } }));
  });
/** Keeps the style of one of his drawings. The drawing itself is kept with it, because he goes by that. */
export const saveStyle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    name: z.string().trim().min(1).max(30), picture: z.string().max(4_000_000), thumb: z.string().max(60_000).regex(/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/),
    colors: z.enum(COLORS_IDS),
  }).parse(i))
  .handler(async ({ data, context }): Promise<{ id: string } | { error: string }> => {
    if (context.claims.is_anonymous) return { error: ACCOUNT };
    const { isSealed } = await import("@/lib/drawing.server");
    if (!(await isSealed(data.picture))) return { error: NOT_HIS };
    const { count } = await (await service()).select("id", { count: "exact", head: true }).eq("user_id", context.userId);
    if ((count ?? 0) >= MOST_SAVED) return { error: `You can keep ${MOST_SAVED} styles. Delete one first.` };
    const style = styleOf(data.picture);
    const { data: row, error } = await (await service()).insert({ user_id: context.userId, name: data.name, sample: data.picture, thumb: data.thumb, look: { colors: data.colors, ...(style ? { style } : {}) } }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });
export const deleteStyle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (await service()).delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Two pictures to pick from. Nothing is kept here: the one they pick goes through the same editor
 *  and the same check as a picture of their own. `id` is the page's own number for this drawing. */
export const drawPiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    text: z.string().trim().min(2).max(200), id: z.string().uuid(),
    // A page opened before there was something to choose doesn't send these.
    colors: z.enum(COLORS_IDS).default(FIRST_LOOK.colors), style: z.enum(STYLE_IDS).default(FIRST_LOOK.style),
    words: z.string().trim().min(2).max(STYLE_WORDS).optional(), saved: z.string().uuid().optional(),
    piece: PieceIn.optional(), again: Again, like: Like,
  }).parse(i))
  .handler(async ({ data: { text, id, piece, again, like, ...look }, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    let sample: string | undefined;
    if (look.saved) {
      const { data: kept } = await (await service()).select("sample").eq("id", look.saved).eq("user_id", context.userId).maybeSingle();
      if (!kept) return { ok: false, error: "That style is gone. Pick another one.", chest: null };
      sample = kept.sample;
    }
    const not = await wrongWith(context.userId, like);
    if (not) return { ok: false, error: not, chest: null };
    const { drawOne, sealed } = await import("@/lib/drawing.server");
    const one = async (key: string, take: number) => {
      const url = await drawOne(key, text, take, look, piece, again?.wrong, like, sample);
      return url && sealed(url, look.colors === "sides" ? { is: "white", ...(look.style === "library" && !look.words ? { style: "library" } : {}) } : {});
    };
    return drawing(context.userId, id, again, (key) => [one(key, 0), one(key, 1)]);
  });

/** The White one they picked, once more in Black. It takes as much as two new pictures, because he has to
 *  look at the White one for it. */
export const drawBlack = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ white: z.string().max(4_000_000), id: z.string().uuid(), again: Again }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawBlackOf, isSealed, sealed } = await import("@/lib/drawing.server");
    if (!(await isSealed(data.white))) return { ok: false, error: NOT_HIS, chest: null };
    const seal = sealOf(data.white)!;
    return drawing(context.userId, data.id, data.again, (key) => [drawBlackOf(key, data.white, data.again?.wrong).then((url) => url && sealed(url, { is: "black", of: seal }))]);
  });

/** One of his pictures with something different about it, in the player's words. The one before stays too. */
export const changeDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ picture: z.string().max(4_000_000), text: z.string().trim().min(2).max(200), id: z.string().uuid(), again: Again, like: Like }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawChanged, isSealed, sealed } = await import("@/lib/drawing.server");
    if (!(await isSealed(data.picture))) return { ok: false, error: NOT_HIS, chest: null };
    const not = await wrongWith(context.userId, data.like);
    if (not) return { ok: false, error: not, chest: null };
    const style = styleOf(data.picture), marks = drawnAs(data.picture) === "white" ? { is: "white", ...(style ? { style } : {}) } : undefined;
    return drawing(context.userId, data.id, data.again, (key) => [drawChanged(key, data.picture, data.text, data.again?.wrong, data.like).then((url) => url && sealed(url, marks))]);
  });

/** A cover for the player's own shared game, with the game's own pieces on it. Saving it goes the same
 *  way as a picture of their own, check included. */
export const drawCover = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    gameId: z.string().uuid(), text: z.string().trim().max(300), id: z.string().uuid(),
    // A page opened before there were styles doesn't send one.
    style: z.enum(COVER_STYLE_IDS).default("storybook"), again: Again,
  }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { gameForCover } = await import("@/lib/cover-game.server");
    const game = await gameForCover(data.gameId, context.userId, `${data.text} ${data.again?.wrong ?? ""}`);
    if (!game) return { ok: false, error: "You can only change your own pictures.", chest: null };
    const { drawCoverOf } = await import("@/lib/drawing.server");
    if (!data.again) {
      const { playerMay } = await import("@/lib/maker-ai.server");
      if (!(await playerMay(context.userId, "drawing"))) return { ok: false, error: A_LOT, chest: null };
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: claimed, error } = await db.rpc("claim_first_cover", { _user: context.userId, _game: data.gameId, _drawing: data.id });
      if (error) throw new Error(error.message);
      if (claimed) {
        try {
          const { pictures, resting } = await drawAll((key) => [drawCoverOf(key, game, data.text, data.style)]);
          if (pictures.length) {
            // Keep the usual one free redraw, without taking any shards.
            const { error: redrawError } = await db.from("paid_drawings").insert({ id: data.id, user_id: context.userId, daily: 0, extra: 0, redraw: true });
            return { ok: true, pictures, ...(!redrawError ? { redraw: true } : {}), chest: null };
          }
          await db.from("first_cover_drawings").delete().eq("game_id", data.gameId).eq("drawing_id", data.id);
          return { ok: false, error: resting ? "The Wizard has drawn all he can today. Your free cover is still available." : "The Wizard can't draw right now. Your free cover is still available.", chest: null };
        } catch (e) {
          await db.from("first_cover_drawings").delete().eq("game_id", data.gameId).eq("drawing_id", data.id);
          throw e;
        }
      }
    }
    return drawing(context.userId, data.id, data.again, (key) => [drawCoverOf(key, game, data.text, data.style, data.again?.wrong)]);
  });

/** Two portraits for a player's computer opponent. It's checked again before anyone else sees it. */
export const drawFace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: z.string().trim().min(2).max(200), name: z.string().trim().max(24).optional(), id: z.string().uuid(), again: Again }).parse(i))
  .handler(async ({ data, context }): Promise<Drawn> => {
    if (context.claims.is_anonymous) return { ok: false, error: ACCOUNT, chest: null };
    const { drawFaceOf } = await import("@/lib/drawing.server");
    const one = (key: string, take: number) => drawFaceOf(key, data.text, take, data.name, data.again?.wrong);
    return drawing(context.userId, data.id, data.again, (key) => [one(key, 0), one(key, 1)]);
  });

/** The answer never came: the phone lost its connection, or the page was closed. What it cost goes back, or the free redraw does,
 *  a few times a day at most, because only the page knows that the pictures didn't arrive. */
export const lostDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), free: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; free?: boolean; freeCover?: boolean; chest: Chest | null }> => {
    if (context.claims.is_anonymous) return { back: 0, chest: null };
    const { giveOneBack, shards } = await import("@/lib/shards.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`maker:lost:${context.userId}`, LOST_A_DAY, 86_400))) return { back: 0, chest: await shards<Chest>("open_chest", { _user: context.userId }) };
    if (data.free) {
      await shards("return_free_redraw", { _user: context.userId, _id: data.id });
      return { back: 0, free: true, chest: null };
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: claimed } = await db.from("first_cover_drawings").select("game_id").eq("drawing_id", data.id).maybeSingle();
    if (claimed) {
      const { data: game } = await db.from("published_games").select("id").eq("id", claimed.game_id).eq("author_id", context.userId).is("first_cover_at", null).maybeSingle();
      if (game) {
        const { error } = await db.from("first_cover_drawings").delete().eq("game_id", game.id).eq("drawing_id", data.id);
        if (error) throw new Error(error.message);
        return { back: 0, freeCover: true, chest: null };
      }
    }
    const { back, ...chest } = await giveOneBack(context.userId, data.id);
    return { back, chest };
  });
