import type { NewsItem } from "@/lib/announcements.functions";
import type { FeedPiece, TopicItem } from "@/lib/feed.functions";
import { isFresh } from "@/lib/home";
import type { Counts, Post } from "@/lib/post";
import type { PublicProfile } from "@/lib/public-profiles.server";

/** The feed on Home: what goes in it, in which order, and what each filter keeps. */
export const SHOWS = ["new", "popular", "signature", "pieces", "showcase", "forum"] as const;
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
  | { kind: "news"; id: string; news: NewsItem }
  | { kind: OursKind; id: string };
/** Feature invitations remain useful after a first try, and can be put away. */
export const INVITES = ["make-piece", "make-game", "talk", "show"] as const;
export type Invite = (typeof INVITES)[number];
/** Cards of our own. */
export type OursKind = Invite | "dark-prism" | "chest" | "people" | "soon-3d" | "leaders" | "records";

/** What a player did before, as far as Home knows. */
export interface Did { pieces: number; games: number; lastPost: string | null; showed: boolean }
const DAY = 86_400_000;
/** Untried features first; returning makers can still discover another way to create. */
export function invitesFor(did: Did, off: readonly string[] = [], now = Date.now()): Invite[] {
  const fits: Record<Invite, boolean> = {
    "make-piece": did.pieces === 0, "make-game": did.pieces > 0 && did.games === 0,
    talk: !did.lastPost || now - Date.parse(did.lastPost) > 7 * DAY, show: !did.showed,
  };
  return INVITES.filter((i) => !off.includes(i)).sort((a, b) => Number(fits[b]) - Number(fits[a]));
}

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

/** What this device saw in the feed before: how often, when last, and whether they did something with it. */
export type Seen = Record<string, [times: number, last: number, did?: number]>;
/** What somebody tends to stop for, by trait. Above 0 is more than most. Only on their own device. */
export type Taste = Record<string, number>;
/** One place in the feed. Once everything had its turn, the same thing can come `again`. An `extra`
 *  one stands outside the rhythm. */
export interface Slot { key: string; id: string; again: boolean; extra?: true }

/** 1 for something from right now, half of it after six days. */
const fresh = (at: string | null, now: number) => (at ? 0.5 ** (Math.max(0, now - Date.parse(at)) / (6 * DAY)) : 0);
/** What people did with it, up to 1. It grows slowly, so a big one doesn't push out the rest. */
const liked = (did: number) => Math.min(1, Math.log10(1 + did) * 0.4);

/** How much the feed wants to show something: new things most, then what's popular and what we picked.
 *  Everything else has 1, so it gets its turn too. */
export function pull(e: Entry, now: number): number {
  switch (e.kind) {
    case "game": {
      const c = e.game.counts, has = (t: Tag) => e.game.tags.includes(t);
      return 1 + 3 * fresh(e.game.created_at, now) + (has("Popular") ? 2 : 0) + (has("Signature") ? 0.5 : 0) + liked(c ? c.plays + 3 * (c.likes + c.comments) : 0);
    }
    case "pieces": return 1 + 3 * fresh(e.at, now) + liked(e.pieces.reduce((n, p) => n + p.play_count + 3 * (p.like_count + p.comment_count), 0));
    case "topic": return 1 + 1.5 * fresh(e.topic.at, now) + (e.topic.featured ? 1.5 : 0) + liked(3 * (e.topic.replies + e.topic.like_count));
    // News they missed comes before the rest of ours while it's fresh.
    case "news": return 0.7 + 1.3 * fresh(e.news.published_at, now);
    default: return e.kind === "dark-prism" ? 1.2 : e.kind === "records" ? 1.4 : 1;
  }
}

/** How a card does with everyone: from -0.5, when people pass it by, to 2, when they stop, stay and do
 *  something. A few views say little, so it starts near 0 and takes its time. */
export function keenness([views, seconds, acts]: readonly [number, number, number]): number {
  const stay = (seconds + 20 * 5) / (views + 20) / 5, act = (acts + 20 * 0.15) / (views + 20) / 0.15;
  return Math.max(-0.5, Math.min(2, 0.5 * (stay - 1) + 0.5 * (act - 1)));
}

type Lane = "game" | "piece" | "forum" | "outside" | "ours";
/** Every ten cards: something to play always stands between two things to read. */
export const RHYTHM: readonly Lane[] = ["game", "piece", "forum", "game", "outside", "game", "ours", "piece", "forum", "game"];
/** In the last place of every ten, chance alone picks the game, so a quiet one is found too. */
const CHANCE = RHYTHM.length - 1;
const fromElsewhere = (e: Entry) => e.kind === "topic" && (e.topic.showcase?.stage === "elsewhere" || e.topic.showcase?.stage === "idea");
export const laneOf = (e: Entry): Lane =>
  e.kind === "game" ? "game" : e.kind === "pieces" ? "piece" : e.kind === "topic" ? (fromElsewhere(e) ? "outside" : "forum") : "ours";
const isRead = (e: Entry | undefined) => e?.kind === "topic" || e?.kind === "news";
const makerOf = (e: Entry) =>
  e.kind === "game" ? e.game.author?.username : e.kind === "pieces" ? e.pieces[0]?.author?.username : e.kind === "topic" ? e.topic.author?.username ?? e.topic.author?.name : null;

/** What a card has in common with others, to learn what somebody likes. */
export function traitsOf(e: Entry): string[] {
  const maker = makerOf(e), by = maker ? [`by:${maker}`] : [];
  switch (e.kind) {
    case "game": return [...by, ...e.game.tags.map((t) => `tag:${t}`), e.game.author ? "game:players" : "game:ours", `size:${e.game.rows * e.game.cols > 64 ? "big" : e.game.rows * e.game.cols < 64 ? "small" : "usual"}`];
    case "topic": return [...by, `stage:${e.topic.showcase?.stage ?? "talk"}`, ...(e.topic.pictures?.length ? ["pictures"] : [])];
    case "pieces": return by;
    default: return [e.kind];
  }
}
/** From 0.7 for what they always pass by to 1.7 for what they keep stopping for. */
const suits = (e: Entry, taste: Taste) => Math.max(0.7, Math.min(1.7, 1 + 0.15 * traitsOf(e).reduce((n, t) => n + (taste[t] ?? 0), 0)));
/** What one look at a card says about their taste. What they learned before fades a little each time. */
export function learn(taste: Taste, e: Entry, seconds: number, acted: boolean): Taste {
  const by = acted ? 1 : seconds >= 10 ? 0.5 : seconds < 1.5 ? -0.1 : 0;
  if (!by) return taste;
  const next: Taste = Object.fromEntries(Object.entries(taste).map(([k, n]): [string, number] => [k, n * 0.99]).filter(([, n]) => Math.abs(n) > 0.02));
  for (const t of traitsOf(e)) next[t] = Math.max(-3, Math.min(5, (next[t] ?? 0) + by));
  return Object.fromEntries(Object.entries(next).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 80));
}

/** Another number for each thing each visit, so the feed doesn't open the same way every time. */
function luck(id: string, seed: number): number {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (((h ^ (h >>> 13)) >>> 0) / 2 ** 32);
}

/** At least this many others before something comes again, when there are that many. */
const GAP = 12, OURS_GAP = 30;

interface Grow {
  seen?: Seen; taste?: Taste; seed?: number; now?: number;
  /** What everyone did with each card, see keenness. */
  worth?: Record<string, number>;
  lead?: string | null;
  /** Comes right after the lead, outside the rhythm: news they haven't opened. */
  second?: string | null;
  repeat?: boolean;
}

/** Adds up to `n` places under the ones there are, which never move. RHYTHM says what kind comes next, and
 *  the score which one. When a kind runs out, a game takes its place. Everything new comes before anything
 *  comes again, and only with `repeat`. From then on it goes on forever. */
export function grow(slots: Slot[], pool: Entry[], n: number, o: Grow = {}): Slot[] {
  const { seen = {}, taste = {}, worth = {}, seed = 0, now = Date.now(), lead, second, repeat = false } = o;
  const out = [...slots], byId = new Map(pool.map((e) => [e.id, e]));
  const shown = new Map<string, number>(), last = new Map<string, number>();
  out.forEach((s, i) => { shown.set(s.id, (shown.get(s.id) ?? 0) + 1); last.set(s.id, i); });
  const gap = Math.min(GAP, Math.floor(pool.length / 2));
  const want = new Map(pool.map((e) => [e.id, (pull(e, now) + (worth[e.id] ?? 0)) * suits(e, taste)]));
  const add = (id: string, extra?: true) => {
    const times = shown.get(id) ?? 0;
    // Ours come around by themselves, so they don't say that everything new is over.
    const again = times > 0 && laneOf(byId.get(id)!) !== "ours";
    last.set(id, out.length);
    out.push({ key: times ? `${id}#${times}` : id, id, again, ...(extra && { extra }) });
    shown.set(id, times + 1);
  };
  for (; n > 0; n--) {
    if (!out.length && lead && byId.has(lead)) { add(lead); continue; }
    if (out.length === 1 && second && byId.has(second) && !shown.has(second)) { add(second, true); continue; }
    const at = out.reduce((k, s) => k + (s.extra ? 0 : 1), 0) % RHYTHM.length;
    const lane = RHYTHM[at] ?? "game";
    const before = byId.get(out.at(-1)?.id ?? "");
    const makers = new Set(out.slice(-3).flatMap((s) => { const e = byId.get(s.id); return (e && makerOf(e)) || []; }));
    const score = (e: Entry) => {
      const [times, when, did] = seen[e.id] ?? [0, 0];
      const chance = luck(`${e.id}${shown.get(e.id) ?? ""}`, seed);
      let w = at === CHANCE ? 0.1 + chance : want.get(e.id)! * (0.7 + 0.6 * chance);
      // What they saw this week waits. Something they liked doesn't have to wait as long.
      if (now - when < (did ? 3 : 7) * DAY) w *= 0.05 * 0.6 ** Math.min(times, 4);
      else if (did) w *= 1.2;
      return w / (1 + (shown.get(e.id) ?? 0));
    };
    const games = out.flatMap((s) => { const e = byId.get(s.id); return e?.kind === "game" ? [e] : []; });
    const ownTurn = games.filter((g) => g.game.author).length * 2 < games.length + 1;
    const best = (from: Entry[], strict: boolean): Entry | undefined => {
      let c = from.filter((e) => !(isRead(before) && isRead(e)) && !(strict && makers.has(makerOf(e) ?? "")));
      // At least half of the games are by players, while there are enough.
      const theirs = ownTurn ? c.filter((e) => e.kind === "game" && e.game.author) : [];
      if (theirs.length && c.every((e) => e.kind === "game")) c = theirs;
      return c.map((e) => ({ e, w: score(e) })).sort((a, b) => b.w - a.w)[0]?.e;
    };
    // Every other community slot invites a feature: about once per twenty cards.
    // Keep this inside the existing rhythm, rather than adding more interruptions.
    const oursBefore = out.filter((s) => !s.extra && laneOf(byId.get(s.id)!) === "ours").length;
    const featureTurn = lane === "ours" && oursBefore % 2 === 0;
    const invitation = (e: Entry) => INVITES.some((kind) => kind === e.kind);
    const preferFeature = (all: Entry[]) => {
      const wanted = featureTurn ? all.filter(invitation) : [];
      return wanted.length ? wanted : all;
    };
    // News and our other cards take turns.
    const told = lane === "ours" && [...out].reverse().map((s) => byId.get(s.id)).find((e) => e && laneOf(e) === "ours")?.kind === "news";
    const unseen = (l: Lane) => {
      const all = pool.filter((e) => laneOf(e) === l && !shown.has(e.id));
      const others = l === "ours" && told ? all.filter((e) => e.kind !== "news") : [];
      return preferFeature(others.length ? others : all);
    };
    const back = (l: Lane) => preferFeature(pool.filter((e) => laneOf(e) === l && shown.has(e.id) && out.length - last.get(e.id)! > (l === "ours" ? OURS_GAP : gap)));
    const orders: Lane[] = [...new Set<Lane>([lane, "game", "piece", "forum"])];
    let next: Entry | undefined;
    for (const strict of [true, false]) for (const l of orders) next ??= best(unseen(l), strict) ?? (repeat && l === "ours" ? best(back(l), strict) : undefined);
    if (repeat) for (const strict of [true, false]) for (const l of orders) next ??= best(back(l), strict);
    // Without a single game there is no rhythm to keep.
    if (!next && !pool.some((e) => e.kind === "game")) next = pool.find((e) => !shown.has(e.id));
    if (!next) break;
    add(next.id);
  }
  return out;
}

/** A demo and the post it belongs to count as one thing, so All shows whichever of them came first. */
export function asOne(pool: Entry[], placed: ReadonlySet<string>): Entry[] {
  const gone = new Set<string>();
  for (const e of pool) {
    const twin = e.kind === "topic" ? e.topic.twin : null;
    if (twin) gone.add(placed.has(twin) && !placed.has(e.id) ? e.id : twin);
  }
  return !gone.size ? pool : pool.flatMap((e): Entry[] => {
    if (gone.has(e.id) && !placed.has(e.id)) return [];
    if (e.kind !== "pieces" || placed.has(e.id)) return [e];
    const pieces = e.pieces.filter((p) => !gone.has(`p:${p.id}`));
    return pieces.length ? [{ ...e, pieces }] : [];
  });
}

const madeAt = (e: Entry) => (e.kind === "game" ? e.game.created_at ?? "" : e.kind === "pieces" ? e.at : "");

function keeps(e: Entry, show: Show): boolean {
  switch (show) {
    case "new": return (e.kind === "game" && e.game.tags.includes("New")) || (e.kind === "pieces" && isFresh(e.at));
    case "popular": return e.kind === "game" && e.game.tags.includes("Popular");
    case "signature": return e.kind === "dark-prism" || (e.kind === "game" && e.game.tags.includes("Signature"));
    case "pieces": return e.kind === "pieces";
    case "showcase": return e.kind === "topic" && !!e.topic.showcase.stage;
    case "forum": return e.kind === "topic" && !e.topic.showcase.stage;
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
    case "news": return `${e.news.title} ${e.news.body}`;
    case "make-piece": return "Wizard idea create make a piece";
    case "make-game": return "Make a game create";
    case "talk": return "";
    case "show": return "Showcase your chess game";
    case "leaders": return "Leaderboard top makers";
    case "records": return "Dark Prism records leaderboard";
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
