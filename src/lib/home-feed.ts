import type { FeedPiece, TopicItem } from "@/lib/feed.functions";
import { isFresh } from "@/lib/home";
import type { Counts, Post } from "@/lib/post";
import type { PublicProfile } from "@/lib/public-profiles.server";

/** The Home feed mock-up (/home-feed): what goes in it, in which order, and what each filter keeps. */
export const SHOWS = ["new", "popular", "signature", "pieces", "forum"] as const;
export type Show = (typeof SHOWS)[number];

export type Tag = "Game of the week" | "New" | "Popular" | "Signature";

/** A game on its card, a player's or one of ours. */
export interface FeedGameCard {
  /** The id it starts with, "published:…" or "builtin:…". */
  id: string;
  post: Post;
  description: string;
  cover?: string;
  rows: number;
  cols: number;
  author: PublicProfile | null;
  counts?: Counts;
  off?: boolean;
  created_at: string | null;
  tags: Tag[];
}

export type Entry =
  | { kind: "game"; id: string; game: FeedGameCard }
  | { kind: "topic"; id: string; topic: TopicItem }
  | { kind: "pieces"; id: string; at: string; pieces: FeedPiece[] }
  | { kind: "news"; id: string; title: string; body: string }
  | { kind: "dark-prism" | "chest" | "wizard"; id: string };

/** Only what's true of it: fresh for two weeks, on the real Popular list, picked by us. */
export function tagsOf(g: { id: string; created_at: string }, lists: { week: string | null; popular: string[]; featured: string[] }, now = Date.now()): Tag[] {
  return [
    ...(g.id === lists.week ? ["Game of the week" as const] : []),
    ...(isFresh(g.created_at, now) ? ["New" as const] : []),
    ...(lists.popular.includes(g.id) ? ["Popular" as const] : []),
    ...(lists.featured.includes(g.id) ? ["Signature" as const] : []),
  ];
}

/** One from each list in turn, and nothing twice. */
export function takeTurns<T extends { id: string }>(...lists: T[][]): T[] {
  const seen = new Set<string>(), out: T[] = [];
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) {
    for (const l of lists) {
      const x = l[i];
      if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); }
    }
  }
  return out;
}

/** Two games, then something else, until both run out. */
export function mix(games: Entry[], others: Entry[]): Entry[] {
  const out: Entry[] = [];
  const g = [...games], o = [...others];
  while (g.length || o.length) out.push(...g.splice(0, 2), ...o.splice(0, 1));
  return out;
}

const madeAt = (e: Entry) => (e.kind === "game" ? e.game.created_at ?? "" : e.kind === "pieces" ? e.at : "");

function keeps(e: Entry, show: Show): boolean {
  switch (show) {
    case "new": return (e.kind === "game" && e.game.tags.includes("New")) || (e.kind === "pieces" && isFresh(e.at));
    case "popular": return e.kind === "game" && e.game.tags.includes("Popular");
    case "signature": return e.kind === "game" && e.game.tags.includes("Signature");
    case "pieces": return e.kind === "pieces";
    case "forum": return e.kind === "topic";
  }
}

function words(e: Entry): string {
  const who = (p: { username: string | null; display_name?: string | null } | null) => `${p?.display_name ?? ""} ${p?.username ?? ""}`;
  switch (e.kind) {
    case "game": return `${e.game.post.name} ${e.game.description} ${who(e.game.author)}`;
    case "topic": return `${e.topic.title} ${e.topic.body} ${e.topic.author?.name ?? ""}`;
    case "pieces": return e.pieces.map((p) => `${p.name} ${p.description} ${who(p.author)}`).join(" ");
    case "news": return `${e.title} ${e.body}`;
    case "dark-prism": return "Dark Prism story";
    case "chest": return "Community chest shards";
    case "wizard": return "Wizard idea create";
  }
}

/** What one filter and the search leave, newest first under New. */
export function pick(entries: Entry[], show: Show | undefined, q: string): Entry[] {
  const want = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const left = entries.filter((e) => (!show || keeps(e, show)) && want.every((w) => words(e).toLowerCase().includes(w)));
  return show === "new" ? left.sort((a, b) => madeAt(b).localeCompare(madeAt(a))) : left;
}
