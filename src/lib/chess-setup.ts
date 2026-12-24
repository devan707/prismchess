/** What a player picks on the Chess screen, and how it reaches the game. */
import type { Color, Difficulty } from "@/game/types";

export type Opponent = "computer" | "friend" | "online";

export interface ChessSetup {
  opponent: Opponent;
  /** Only used against the computer. */
  level: Difficulty;
  /** "random" is drawn again for every new game. */
  color: Color | "random";
  /** Minutes for each player. null means no clock against the computer, and
   *  3 days for each move against a person. */
  minutes: number | null;
  /** Seconds added to a player's clock after each of their moves. */
  increment: number;
}

export const MAX_MINUTES = 180;
export const MAX_INCREMENT = 60;

export const DEFAULT_SETUP: ChessSetup = {
  opponent: "computer",
  level: "medium",
  color: "random",
  minutes: 10,
  increment: 0,
};

const KEY = "chess:setup";

const whole = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;

export function cleanSetup(v: unknown): ChessSetup {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Record<keyof ChessSetup, unknown>>;
  const oneOf = <T extends string>(x: unknown, all: readonly T[], or: T) => (all.includes(x as T) ? (x as T) : or);
  const minutes = o.minutes === null ? null : (whole(o.minutes, 1, MAX_MINUTES) ?? DEFAULT_SETUP.minutes);
  return {
    opponent: oneOf(o.opponent, ["computer", "friend", "online"], DEFAULT_SETUP.opponent),
    level: oneOf(o.level, ["beginner", "easy", "medium", "hard", "expert", "master"], DEFAULT_SETUP.level),
    color: oneOf(o.color, ["w", "b", "random"], DEFAULT_SETUP.color),
    minutes,
    increment: minutes === null ? 0 : (whole(o.increment, 0, MAX_INCREMENT) ?? 0),
  };
}

/** The player's last choices on this device. */
export function loadSetup(): ChessSetup {
  try {
    return cleanSetup(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    return DEFAULT_SETUP;
  }
}

export function saveSetup(s: ChessSetup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cleanSetup(s)));
  } catch {
    /* private mode: it lasts for this visit */
  }
}

export function drawColor(c: ChessSetup["color"]): Color {
  return c === "random" ? (Math.random() < 0.5 ? "w" : "b") : c;
}

/** The time control of an online game: "10min", "10min+5s" or "3day". */
export function timeControlOf(s: Pick<ChessSetup, "minutes" | "increment">): string {
  if (s.minutes === null) return "3day";
  return s.increment > 0 ? `${s.minutes}min+${s.increment}s` : `${s.minutes}min`;
}

/** The other way round. null when it isn't a time control. */
export function parseTimeControl(tc: string): Pick<ChessSetup, "minutes" | "increment"> | null {
  if (tc === "3day") return { minutes: null, increment: 0 };
  const m = /^(\d{1,3})min(?:\+(\d{1,2})s)?$/.exec(tc);
  if (!m) return null;
  const minutes = Number(m[1]);
  const increment = Number(m[2] ?? 0);
  if (minutes < 1 || minutes > MAX_MINUTES || increment > MAX_INCREMENT) return null;
  return { minutes, increment };
}
