/** The Monday this week began, as YYYY-MM-DD. The week turns over at the same moment for everyone. */
export function weekOf(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export interface Candidate { id: string; author_id: string; play_count: number | null; like_count: number | null; rating_count: number | null; rating_sum: number | null; created_at: string }

/** The most played and best liked game that hasn't had its week lately. Two weeks in a row aren't for
 *  the same maker when there's another game. */
export function pickOfTheWeek(games: Candidate[], had: { game_id: string; author_id: string | null }[]): string | null {
  const score = (g: Candidate) => (g.play_count ?? 0) + 4 * (g.like_count ?? 0) + 2 * Math.max(0, (g.rating_sum ?? 0) - 2 * (g.rating_count ?? 0));
  const best = (list: Candidate[]) => [...list].sort((a, b) => score(b) - score(a) || b.created_at.localeCompare(a.created_at))[0]?.id ?? null;
  const fresh = games.filter((g) => !had.some((h) => h.game_id === g.id)), last = had[0]?.author_id;
  // Everything had a week: the one that had it longest ago goes again.
  return best(fresh.filter((g) => g.author_id !== last)) ?? best(fresh) ?? [...had].reverse().find((h) => games.some((g) => g.id === h.game_id))?.game_id ?? null;
}
