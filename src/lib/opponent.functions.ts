import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanOfficial, type Official } from "@/game/ai/official";
import { cleanStyle, NAME_MOST, readStyle, STYLE_WORDS_MOST, styleRules, type PlayStyle } from "@/game/ai/style";
import { cleanTraining, forAccount, type Training } from "@/game/ai/training";
import { helpNotNow, SHARDS, type Chest } from "@/lib/shards";

const GameId = z.string().uuid();

/** The trained opponent that ships with a shared game, or null. */
export const getGameOpponent = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ gameId: GameId }).parse(i))
  .handler(async ({ data }): Promise<Official | null> => {
    const { createClient } = await import("@supabase/supabase-js");
    const supa = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const { data: row, error } = await supa
      .from("game_opponents")
      .select("training")
      .eq("game_id", data.gameId)
      .maybeSingle();
    if (error) throw new Error("Couldn't load this game's opponent.");
    return cleanOfficial(row?.training);
  });

const PICTURES_A_DAY = 40;
async function pictureIsFine(user: string, face: string): Promise<void> {
  const { withinLimit } = await import("@/lib/rate-limit.server");
  if (!(await withinLimit(`opponent:face:${user}`, PICTURES_A_DAY, 86_400))) throw new Error("That's a lot of pictures for today. Try again tomorrow.");
  const { checkPicture } = await import("@/lib/picture-check.server");
  const { answer } = await checkPicture(Uint8Array.from(atob(face.slice(face.indexOf(",") + 1)), (c) => c.charCodeAt(0)), "image/jpeg");
  if (answer === "failed") throw new Error("We couldn't check its picture just now. Try again in a moment.");
  if (answer !== "fine") throw new Error("That picture can't go in a game for everyone. Pick another one.");
}

/** Ships an opponent with a game. Only the game's own maker can. */
export const shipGameOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ gameId: GameId, opponent: z.record(z.string(), z.unknown()) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const training = cleanOfficial(data.opponent);
    if (!training) throw new Error("There's nothing trained to add yet.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: made } = await db.from("published_games").select("id").eq("id", data.gameId).eq("author_id", context.userId).maybeSingle();
    if (!made || context.claims.is_anonymous) throw new Error("Only the maker of this game can change its opponent.");
    if (training.face?.startsWith("data:")) {
      const { data: had } = await db.from("game_opponents").select("training").eq("game_id", data.gameId).maybeSingle();
      // Everyone who plays it will see the picture, so it's looked at first, like any other.
      if (cleanOfficial(had?.training)?.face !== training.face) await pictureIsFine(context.userId, training.face);
    }
    const { error } = await db
      .from("game_opponents")
      .upsert({ game_id: data.gameId, training: training as never }, { onConflict: "game_id" });
    if (error) throw new Error("Couldn't add it. Try again.");
    return { ok: true as const };
  });

// ── A player's own opponents ───────────────────────────────────────────────

const Game = z.string().regex(/^(builtin|published|saved):/).max(200);
/** More than anyone trains, so nobody can fill the database. */
const MOST_KEPT = 300;
const mine = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("my_opponents");

/** What the computer learned for this player about a game, and whether a training is paid for and waits. */
export const getMyOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: Game.nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<{ training: Training | null; paid: boolean }> => {
    if (context.claims.is_anonymous) return { training: null, paid: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [kept, paid] = await Promise.all([
      data.game ? supabaseAdmin.from("my_opponents").select("training").eq("user_id", context.userId).eq("game", data.game).maybeSingle() : null,
      supabaseAdmin.from("paid_training").select("user_id").eq("user_id", context.userId).maybeSingle(),
    ]);
    if (kept?.error || paid.error) throw new Error("Couldn't load your opponent.");
    return { training: cleanTraining(kept?.data?.training), paid: !!paid.data };
  });

export const keepMyOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: Game, training: z.record(z.string(), z.unknown()) }).parse(i))
  .handler(async ({ data, context }) => {
    const training = cleanTraining(data.training);
    if (!training || context.claims.is_anonymous) return { ok: false };
    const { count } = await (await mine()).select("game", { count: "exact", head: true }).eq("user_id", context.userId).neq("game", data.game);
    if ((count ?? 0) >= MOST_KEPT) return { ok: false };
    const { error } = await (await mine()).upsert({ user_id: context.userId, game: data.game, training: forAccount(training) as never, updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't save your opponent.");
    return { ok: true };
  });

export const forgetMyOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: z.string().max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await (await mine()).delete().eq("user_id", context.userId).eq("game", data.game);
    if (error) throw new Error("Couldn't forget it.");
    return { ok: true };
  });

/** Pays for one level. A training that was paid for and stopped goes on without paying again. */
export const payForTraining = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: true; chest: Chest } | { ok: false; error: string; chest?: Chest }> => {
    if (context.claims.is_anonymous) return { ok: false, error: "This needs a free account." };
    const { shards } = await import("@/lib/shards.server");
    const { may, ...chest } = await shards<Chest & { may: boolean }>("pay_training", { _user: context.userId, _shards: SHARDS.training });
    return may ? { ok: true, chest } : { ok: false, error: helpNotNow(SHARDS.training, chest), chest };
  });

/** It's over. Without a new level the shards go back. The games are played on the player's device, so this goes by what it says:
 *  they cost us nothing, and nobody gets back more than they paid. */
export const endTraining = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ better: z.boolean() }).parse(i))
  .handler(async ({ data, context }): Promise<Chest & { back: number }> => {
    const { shards } = await import("@/lib/shards.server");
    return shards<Chest & { back: number }>("end_training", { _user: context.userId, _back: !data.better });
  });

/** How it should play, in the player's own words. It builds on how it plays now and what was said before. */
export const styleInWords = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    words: z.string().trim().min(3).max(STYLE_WORDS_MOST),
    pieces: z.array(z.object({ id: z.string().max(80), name: z.string().max(60), how: z.string().max(400) })).min(1).max(40),
    name: z.string().max(NAME_MOST).optional(),
    now: z.record(z.string(), z.unknown()).nullish(),
    before: z.array(z.object({ you: z.string().max(STYLE_WORDS_MOST), it: z.string().max(300) })).max(6).default([]),
  }).parse(i))
  .handler(async ({ data }) => {
    const { paidHelp } = await import("@/lib/paid-help.server");
    return paidHelp<{ style: PlayStyle }>(SHARDS.training, async () => {
      const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
      const stream = await streamChatCompletion({
        model: "google/gemini-3-flash-preview", max_tokens: 1500, temperature: 0.3,
        messages: [{ role: "system", content: styleRules }, { role: "user", content: JSON.stringify({ pieces: data.pieces, its_name: data.name, now: cleanStyle(data.now)?.learned, before: data.before, player_says: data.words }) }],
      });
      let text = "";
      for await (const event of stream) for (const choice of event.choices ?? []) text += choice.delta.content ?? "";
      const style = readStyle(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)), data.words, data.pieces.map((p) => p.id));
      return typeof style === "string" ? style : { style };
    });
  });
