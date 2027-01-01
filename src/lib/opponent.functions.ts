import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanOfficial, type Official } from "@/game/ai/official";
import { readStyle, STYLE_WORDS_MOST, styleRules, type PlayStyle } from "@/game/ai/style";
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

/** Ships an opponent with a game. The database only lets the game's own maker do this. */
export const shipGameOpponent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ gameId: GameId, opponent: z.record(z.string(), z.unknown()) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const training = cleanOfficial(data.opponent);
    if (!training) throw new Error("There's nothing trained to add yet.");
    const { error } = await context.supabase
      .from("game_opponents")
      .upsert({ game_id: data.gameId, training: training as never }, { onConflict: "game_id" });
    if (error) throw new Error("Only the maker of this game can change its opponent.");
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

/** How it should play, in the player's own words. */
export const styleInWords = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({
    words: z.string().trim().min(3).max(STYLE_WORDS_MOST),
    pieces: z.array(z.object({ id: z.string().max(80), name: z.string().max(60), how: z.string().max(400) })).min(1).max(40),
  }).parse(i))
  .handler(async ({ data }) => {
    const { paidHelp } = await import("@/lib/paid-help.server");
    return paidHelp<{ style: PlayStyle }>(SHARDS.training, async () => {
      const { askAi, HE } = await import("@/lib/ask-ai.server");
      const style = readStyle(await askAi(HE, styleRules, JSON.stringify({ pieces: data.pieces, player_says: data.words }), 1500, AbortSignal.timeout(25_000)), data.words, data.pieces.map((p) => p.id));
      return typeof style === "string" ? style : { style };
    });
  });
