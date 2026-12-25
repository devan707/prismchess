import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanOfficial, type Official } from "@/game/ai/official";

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
