/** What a list shows of a game, before anyone opens it. */
export interface GamePick {
  /** builtin:…, saved:… or published:…, as findPlayable takes it. */
  id: string;
  name: string;
  line?: string | null;
  cover?: string | null;
  rows?: number | null;
  cols?: number | null;
  by?: string | null;
}

interface Shared {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cover_url: string | null;
  created_at: string;
  rows: number | null;
  cols: number | null;
  author: { username: string; display_name: string | null } | null;
}

/** Every game players shared, once each, newest first. */
export function sharedPicks(d: Record<"newest" | "popular" | "archive" | "featured", Shared[]>): GamePick[] {
  const all = new Map([...d.newest, ...d.popular, ...d.archive, ...d.featured].map((g) => [g.id, g]));
  return [...all.values()]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((g) => ({
      id: `published:${g.slug}`, name: g.name, line: g.description, cover: g.cover_url, rows: g.rows, cols: g.cols,
      by: g.author ? (g.author.display_name ?? g.author.username) : null,
    }));
}
