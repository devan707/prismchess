import type { ForumAuthor } from "@/lib/forum.functions";
import type { Level } from "@/quests/quests";

// The leaderboards. Who is on them and in what order is decided in the database, in leaders() and quest_best().

export const BOARDS = ["points", "makers", "quests"] as const;
export type BoardId = (typeof BOARDS)[number];
export const BOARD_NAMES: Record<BoardId, string> = { points: "Points", makers: "Makers", quests: "Dark Prism" };

/** A board shows itself once this many players are on it, and a number once it's this high. Until then nobody sees it. */
export const SHOWS_AT = { points: 10, makers: 5, quests: 5, players: 250, online: 5 } as const;
export const shown = (what: keyof typeof SHOWS_AT, n: number): number | undefined => (n >= SHOWS_AT[what] ? n : undefined);

/** Are staff ranked with everybody else? */
export const STAFF_TOO = false;

export interface Leader {
  place: number;
  /** Points, plays, levels won, turns or milliseconds. */
  score: number;
  /** What goes with it: likes, or prizes. */
  more: number | null;
  me: boolean;
  /** For a visitor only the name is filled in. */
  player: ForumAuthor;
}

export interface Leaders {
  /** Only the boards that show. */
  boards: Partial<Record<BoardId, Leader[]>>;
  players?: number;
  online?: number;
  /** The reader took themselves off with "Show my stats". */
  off: boolean;
}

export type Fastest = "turns" | "time";

const HEROES_ONLY = ["the-locked-hall", "the-courtyard", "the-doorkeepers"];
/** The player's turns in a won quest of this many moves. In most quests every other move is the enemies'. */
export const turnsIn = (quest: string, moves: number): number => (HEROES_ONLY.includes(quest) ? moves : Math.ceil(moves / 2));

/** The device counts the time, so the server only takes one that somebody could have played: half a second a turn at least. */
export const possible = (turns: number, ms?: number | null): number | null => (ms && Number.isInteger(ms) && ms >= turns * 500 ? ms : null);

export function clockOf(ms: number): string {
  const s = Math.round(ms / 1000), m = Math.floor(s / 60), two = (n: number) => String(n).padStart(2, "0");
  return m < 60 ? `${m}:${two(s % 60)}` : `${Math.floor(m / 60)}:${two(m % 60)}:${two(s % 60)}`;
}

/** Who holds one record. The name is missing when the reader blocked that player. */
export interface Holder { score: number; name: string | null; me: boolean }
/** The records of one level of a Dark Prism stage, as far as somebody set them. */
export interface StageTop { quest: string; level: Level; turns?: Holder; time?: Holder }
/** Where somebody stands on one level's two boards. */
export interface Places { turns: number | null; time: number | null }
/** Somebody's own fewest turns and best time, which may come from two different wins. */
export interface Best { turns: number | null; ms: number | null }

/** What a win says about somebody's own records: the first, a better one, or what it's still to beat. */
export function beaten(before: Best | undefined, now: Best): string {
  const was = before ?? { turns: null, ms: null };
  if (was.turns === null && was.ms === null) return "Your first record on this difficulty. Now there's something to beat.";
  const fewer = was.turns && now.turns && now.turns < was.turns ? was.turns - now.turns : 0;
  const quicker = was.ms && now.ms && clockOf(now.ms) !== clockOf(was.ms) && now.ms < was.ms ? was.ms - now.ms : 0;
  const better = [fewer && `${fewer} fewer ${fewer === 1 ? "turn" : "turns"}`, quicker && `${clockOf(quicker)} faster`].filter(Boolean);
  if (better.length) return `New personal best: ${better.join(" and ")}!`;
  return `Your best: ${bestLine(was)}.`;
}
export const bestLine = ({ turns, ms }: Best): string => [turns && `${turns} ${turns === 1 ? "turn" : "turns"}`, ms && clockOf(ms)].filter(Boolean).join(" · ");

const nth = (n: number) => `${n}${{ one: "st", two: "nd", few: "rd" }[new Intl.PluralRules("en", { type: "ordinal" }).select(n) as string] ?? "th"}`;
/** Goes by their checked best, not by the win they just had. */
export function placesLine({ turns, time }: Places): string | null {
  const at = [turns && `${nth(turns)} for fewest turns`, time && `${nth(time)} for best time`].filter(Boolean);
  return at.length ? `On the leaderboard you're ${at.join(" and ")}.` : null;
}

/** The record a feed card asks somebody to beat: on a level they can play now if there is one, another each day. */
export function toBeat<T extends { quest: string }>(all: readonly T[], open: (quest: string) => boolean, day: number): T | undefined {
  const can = all.filter((s) => open(s.quest)), from = can.length ? can : all;
  return from[day % from.length];
}

/** Previews aren't players. */
export const countsHere = (host: string): boolean => /^(www\.)?prismchess\.app$|^prismchess\.lovable\.app$/.test(host);

/** The realm the Dark Prism board is about. */
export const RANKED_REALM = "dark-prism";
