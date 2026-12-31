// Server-only. Which game everybody is playing this week.
import type { SupabaseClient } from "@supabase/supabase-js";
import { pickOfTheWeek, weekOf, type Candidate } from "@/lib/weekly-game";

/** The generated types don't have to know this table. */
const table = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin as unknown as SupabaseClient;
/** A game comes back after this many weeks at the soonest. */
const REST = 12;

export async function gameOfTheWeek(): Promise<string | null> {
  const db = await table(), week = weekOf();
  const { data: rows, error } = await db.from("weekly_games").select("week, game_id, game:published_games(is_hidden, author_id)").lte("week", week).order("week", { ascending: false }).limit(REST);
  if (error) return null;
  const had = (rows ?? []) as unknown as { week: string; game_id: string; game: { is_hidden: boolean; author_id: string } | null }[];
  const now = had.find((h) => h.week === week);
  if (now && now.game && !now.game.is_hidden) return now.game_id;
  // The first visitor of the week finds none, or this week's was taken down.
  const { data: games } = await db.from("published_games").select("id, author_id, play_count, like_count, rating_count, rating_sum, created_at").eq("is_hidden", false).limit(500);
  const id = pickOfTheWeek((games ?? []) as Candidate[], had.map((h) => ({ game_id: h.game_id, author_id: h.game?.author_id ?? null })));
  if (!id) return null;
  if (now) { await db.from("weekly_games").update({ game_id: id, picked_by: null }).eq("week", week); return id; }
  // Two visitors at once: the first one's pick stands for both.
  await db.from("weekly_games").upsert({ week, game_id: id }, { onConflict: "week", ignoreDuplicates: true });
  const { data: set } = await db.from("weekly_games").select("game_id").eq("week", week).maybeSingle();
  return (set as { game_id: string } | null)?.game_id ?? id;
}

export async function setGameOfTheWeek(gameId: string, adminId: string): Promise<void> {
  const { error } = await (await table()).from("weekly_games").upsert({ week: weekOf(), game_id: gameId, picked_by: adminId }, { onConflict: "week" });
  if (error) throw new Error(error.message);
}
