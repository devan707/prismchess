// Server-only. A game against the computer is written down by the player's own device. It counts for points and
// badges once every move in it was played again here.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { wentLikeThat } from "@/game/replay";
import type { Color, Design, Move } from "@/game/types";

/** At one go. What's left waits for the next time. */
const MOST = 10, LONG_MS = 2_000;

export async function checkSoloGames(userId: string): Promise<void> {
  const { data, error } = await db.from("solo_games").select("id").eq("user_id", userId).is("checked", null)
    .order("created_at", { ascending: false }).limit(MOST);
  if (error) throw new Error(error.message);
  const start = Date.now();
  for (const { id } of data ?? []) {
    if (Date.now() - start > LONG_MS) return;
    const { data: g } = await db.from("solo_games").select("design, moves, human_color, result, result_reason, ply_count, ended_at, created_at").eq("id", id).maybeSingle();
    if (!g) continue;
    const today = Math.abs(Date.parse(g.ended_at) - Date.parse(g.created_at)) < 86_400_000;
    const checked = today && wentLikeThat({
      design: g.design as unknown as Design, moves: g.moves as unknown as Move[], human: g.human_color as Color,
      result: g.result as Color | "draw", reason: g.result_reason, plies: g.ply_count,
    });
    if (!checked) console.warn("[solo] doesn't play again the same:", id);
    const { error: failed } = await db.from("solo_games").update({ checked }).eq("id", id);
    if (failed) throw new Error(failed.message);
  }
}
