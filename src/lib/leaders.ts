import type { ForumAuthor } from "@/lib/forum.functions";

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

/** Previews aren't players. */
export const countsHere = (host: string): boolean => /^(www\.)?prismchess\.app$|^prismchess\.lovable\.app$/.test(host);

/** The realm the Dark Prism board is about. */
export const RANKED_REALM = "dark-prism";
