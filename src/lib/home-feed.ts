import type { FeedPiece, TopicItem } from "@/lib/feed.functions";
import { isFresh } from "@/lib/home";
import type { Counts, Post } from "@/lib/post";
import type { PublicProfile } from "@/lib/public-profiles.server";

/** The feed on Home: what goes in it, in which order, and what each filter keeps. */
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
  | { kind: OursKind; id: string };
/** Cards of our own, and the one with the people a player knows. */
export type OursKind = "dark-prism" | "chest" | "wizard" | "people" | "soon-3d";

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

/** What this device saw in the feed before: how often, and when last. */
export type Seen = Record<string, [times: number, last: number]>;
/** One place in the feed. Once everything had its turn, the same thing can come `again`. */
export interface Slot { key: string; id: string; again: boolean }

const DAY = 86_400_000;
/** 1 for something from right now, half of it after six days. */
const fresh = (at: string | null, now: number) => (at ? 0.5 ** (Math.max(0, now - Date.parse(at)) / (6 * DAY)) : 0);
/** What people did with it, up to 1. It grows slowly, so a big one doesn't push out the rest. */
const liked = (did: number) => Math.min(1, Math.log10(1 + did) * 0.4);
const OURS: Record<OursKind, number> = { "dark-prism": 1.5, people: 1, chest: 0.8, wizard: 0.7, "soon-3d": 0.6 };

/** How much the feed wants to show something: new things most, then what's popular, then games from
 *  elsewhere that we featured, then our signature games. Everything else has 1, so it gets its turn too. */
export function pull(e: Entry, now: number): number {
  switch (e.kind) {
    case "game": {
      const c = e.game.counts, has = (t: Tag) => e.game.tags.includes(t);
      return 1 + 3 * fresh(e.game.created_at, now) + (has("Popular") ? 2 : 0) + (has("Signature") ? 0.5 : 0) + liked(c ? c.plays + 3 * (c.likes + c.comments) : 0);
    }
    case "pieces": return 1 + 3 * fresh(e.at, now) + liked(e.pieces.reduce((n, p) => n + p.play_count + 3 * (p.like_count + p.comment_count), 0));
    case "topic": return 1 + 1.5 * fresh(e.topic.at, now) + (e.topic.featured ? 1.5 : 0) + liked(3 * (e.topic.replies + e.topic.like_count));
    default: return OURS[e.kind];
  }
}

const groupOf = (e: Entry) => (e.kind === "game" || e.kind === "topic" || e.kind === "pieces" ? e.kind : "ours");
const makerOf = (e: Entry) =>
  e.kind === "game" ? e.game.author?.username : e.kind === "pieces" ? e.pieces[0]?.author?.username : e.kind === "topic" ? e.topic.author?.username : null;

/** Between 0.85 and 1.15, another one each visit, so the feed doesn't open the same way every time. */
function luck(id: string, seed: number): number {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return 0.85 + 0.3 * (((h ^ (h >>> 13)) >>> 0) / 2 ** 32);
}

/** At least this many others before something comes again, when there are that many. */
const GAP = 12;

/** Adds up to `n` places under the ones there are, which never move. Everything in `pool` comes once
 *  before anything comes again, and only with `repeat`. From then on it goes on forever, and what
 *  pulls more comes more often. */
export function grow(slots: Slot[], pool: Entry[], n: number, o: { seen?: Seen; seed?: number; now?: number; lead?: string | null; repeat?: boolean } = {}): Slot[] {
  const { seen = {}, seed = 0, now = Date.now(), lead, repeat = false } = o;
  const out = [...slots], byId = new Map(pool.map((e) => [e.id, e]));
  const shown = new Map<string, number>();
  for (const s of out) shown.set(s.id, (shown.get(s.id) ?? 0) + 1);
  const worth = new Map(pool.map((e) => [e.id, pull(e, now)]));
  const gap = Math.min(GAP, Math.floor(pool.length / 2));
  const add = (id: string) => {
    const times = shown.get(id) ?? 0;
    out.push({ key: times ? `${id}#${times}` : id, id, again: times > 0 });
    shown.set(id, times + 1);
  };
  if (!out.length && n > 0 && lead && byId.has(lead)) { add(lead); n--; }
  for (; n > 0; n--) {
    const left = pool.filter((e) => !shown.has(e.id));
    if (!left.length && !repeat) break;
    const near = new Set(gap ? out.slice(-gap).map((s) => s.id) : []);
    const last = out.slice(-3).flatMap((s) => byId.get(s.id) ?? []).reverse();
    const makers = new Set(last.map(makerOf).filter(Boolean));
    const score = (e: Entry) => {
      const [times, when] = seen[e.id] ?? [0, 0];
      // Another luck each time it comes, so the second round isn't the first one over again.
      let w = worth.get(e.id)! * luck(`${e.id}${shown.get(e.id) ?? ""}`, seed);
      // First what they haven't seen this week. When it all comes again, whose turn it is counts.
      w *= left.length ? (now - when < 7 * DAY ? 0.6 ** Math.min(times, 4) : 1) : 1 / (shown.get(e.id) ?? 1);
      // Two games in a row are fine. Two of anything else are not, and least of all two of a kind.
      const game = e.kind === "game", other = last.findIndex((x) => (x.kind === "game") !== game);
      if ((other < 0 ? last.length : other) >= (game ? 2 : 1)) w *= last[0] && groupOf(last[0]) === groupOf(e) ? 0.1 : 0.2;
      if (makers.has(makerOf(e) ?? "")) w *= 0.4;
      return w;
    };
    const [best] = (left.length ? left : pool.filter((e) => !near.has(e.id))).map((e) => ({ id: e.id, w: score(e) })).sort((a, b) => b.w - a.w);
    if (!best) break;
    add(best.id);
  }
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
    case "dark-prism": return "Dark Prism story";
    case "chest": return "Community chest shards";
    case "wizard": return "Wizard idea create";
    case "people": return "Players you know friends";
    case "soon-3d": return "3D chess";
  }
}

/** What one filter and the search leave, newest first under New. */
export function pick(entries: Entry[], show: Show | undefined, q: string): Entry[] {
  const want = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const left = entries.filter((e) => (!show || keeps(e, show)) && want.every((w) => words(e).toLowerCase().includes(w)));
  return show === "new" ? left.sort((a, b) => madeAt(b).localeCompare(madeAt(a))) : left;
}
