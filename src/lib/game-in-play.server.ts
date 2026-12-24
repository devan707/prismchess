// Server-only. AI notes cover finished games, so they check here first.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sameGame, type PlayedMove } from "@/lib/same-game";
import { signedInUserId } from "@/lib/signed-in-user.server";

/** Games in play that are compared, the latest first. */
const COMPARED = 200;

interface LiveGame {
  time_control: string;
  turn: string;
  white_time_ms: number;
  black_time_ms: number;
  last_clock_update_at: string | null;
  match_moves: { ply: number; from: PlayedMove["from"]; to: PlayedMove["to"] }[];
}

/** Still being played, and not just left behind with the clock run out. */
function onTheClock(m: LiveGame, now: number): boolean {
  if (m.time_control === "3day" || !m.last_clock_update_at) return false;
  const left = m.turn === "w" ? m.white_time_ms : m.black_time_ms;
  return now - Date.parse(m.last_clock_update_at) < left;
}

/** True when the asking player has a game on the clock, or the texts retell
 *  any online game that isn't over, one of them alone or all together. */
export async function gameInPlay(texts: string[]): Promise<boolean> {
  const userId = await signedInUserId();
  if (userId) {
    const { data, error } = await supabaseAdmin
      .from("matches")
      .select("time_control, turn, white_time_ms, black_time_ms, last_clock_update_at")
      .eq("status", "active").or(`host_id.eq.${userId},guest_id.eq.${userId}`);
    if (error) return true;
    if ((data as unknown as LiveGame[]).some((m) => onTheClock(m, Date.now()))) return true;
  }
  const { data, error } = await supabaseAdmin
    .from("matches")
    .select("match_moves(ply, from:move->from, to:move->to)")
    .eq("status", "active").order("updated_at", { ascending: false }).limit(COMPARED);
  if (error) return true;
  const parts = [...texts, texts.join("\n")].filter(Boolean);
  return (data as unknown as LiveGame[]).some((m) => {
    const played = [...m.match_moves].sort((a, b) => a.ply - b.ply);
    return parts.some((text) => sameGame(text, played));
  });
}
