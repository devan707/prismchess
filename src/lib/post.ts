import { STANDARD_ID } from "@/game/standard";
import type { Score } from "@/lib/rating";
import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";

/** A game or piece as a post: something players like, talk about, play and share. */
export interface Post {
  /** A game or piece a player shared, or one of ours: a built-in game, a quest or a realm. */
  kind: "game" | "piece" | "builtin";
  id: string;
  /** Its name in an address. For one of ours that's its id. */
  slug: string;
  name: string;
}

export interface Counts {
  likes: number;
  comments: number;
  plays: number;
  /** What players gave it. Pieces don't have one. */
  score?: Score;
}

export const postKey = (p: Pick<Post, "kind" | "id">) => `${p.kind}:${p.id}`;

/** Its own page, with the comments. */
export const pageOf = (p: Pick<Post, "kind" | "slug">) =>
  p.kind === "game" ? `/g/${p.slug}` : p.kind === "piece" ? `/pieces/${p.slug}` : p.slug === STANDARD_ID ? "/chess" : `/${questOf(p.slug) ? "quests" : realmOf(p.slug) ? "realms" : "v"}/${p.slug}`;

export const gamePost = (g: { id: string; slug: string; name: string }): Post => ({ kind: "game", id: g.id, slug: g.slug, name: g.name });
export const piecePost = (p: { id: string; slug: string; name: string }): Post => ({ kind: "piece", id: p.id, slug: p.slug, name: p.name });
export const builtinPost = (g: { id: string; name: string }): Post => ({ kind: "builtin", id: g.id, slug: g.id, name: g.name });

/** The game on the board, from the id it was started with. Null for one that isn't shared, such as a draft. */
export function postOfGame(meta: { id: string; name: string } | null | undefined): Post | null {
  const [, kind, id] = /^(builtin|published):(.+)$/.exec(meta?.id ?? "") ?? [];
  if (!id || !meta) return null;
  return { kind: kind === "builtin" ? "builtin" : "game", id, slug: id, name: meta.name };
}

/** 7, 1.2K, 34K, 1.5M: short enough for the narrowest card. */
export function short(n: number): string {
  if (n < 1000) return String(n);
  const [by, unit] = n < 1_000_000 ? [1000, "K"] : [1_000_000, "M"];
  const x = n / by;
  // Rounded down, so a card never claims more than there is.
  return `${x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x)}${unit}`;
}

interface Said { id: string; parent_id: string | null; created_at: string; like_count: number }
export type Order = "new" | "top";

/** Comments as people read them: each one with its replies right under it, the first reply first.
 *  An answer whose comment is gone goes with it. */
export function threads<C extends Said>(comments: C[], order: Order = "new"): { top: C; replies: C[] }[] {
  const under = new Map<string, C[]>();
  for (const c of comments) if (c.parent_id) under.set(c.parent_id, [...(under.get(c.parent_id) ?? []), c]);
  const newest = (a: C, b: C) => b.created_at.localeCompare(a.created_at);
  return comments
    .filter((c) => !c.parent_id)
    .sort((a, b) => (order === "top" && b.like_count - a.like_count) || newest(a, b))
    .map((top) => ({ top, replies: (under.get(top.id) ?? []).sort((a, b) => newest(b, a)) }));
}
