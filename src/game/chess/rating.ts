/**
 * Rates a move: best, good, mistake, brilliant and so on.
 *
 * Pure numbers in, a word out. It knows nothing about boards or engines, so
 * anything that can say how likely each side is to win can use it: the game
 * review today, and the 3D captures later.
 *
 * Every chance is a number from 0 (certain loss) to 1 (certain win), always from
 * the side of the player who made the move.
 */

export type Rating =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export const RATINGS: Rating[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

export interface MoveChances {
  /** Before the move, if the best move were played. */
  best: number;
  /** After the move that was really played. */
  played: number;
  /** With the second-best move. Leave out when it isn't known. */
  second?: number;
  /** The played move is the engine's first choice. */
  isBest: boolean;
  /** Only one move was allowed. */
  forced?: boolean;
  /** The move gives up a piece on purpose, for something other than a fair trade. */
  sacrifice?: boolean;
  /** The move only takes back on the square where the other side just took. */
  recapture?: boolean;
}

/** The most a move may lose, in winning chances, for each word. */
const UP_TO: [Rating, number][] = [
  ["excellent", 0.02],
  ["good", 0.05],
  ["inaccuracy", 0.1],
  ["mistake", 0.2],
];

type Standing = "losing" | "level" | "winning";
const standing = (chance: number): Standing =>
  chance < 0.35 ? "losing" : chance > 0.65 ? "winning" : "level";

export function rateMove(m: MoveChances): Rating {
  const lost = Math.max(0, m.best - m.played);
  if (m.forced) return "best";
  // A sacrifice that works, in a game that wasn't already won or lost.
  if (m.sacrifice && lost < 0.02 && m.played >= 0.45 && (m.second === undefined || m.second < 0.9)) {
    return "brilliant";
  }
  // The only move that keeps or changes the course of the game.
  if (
    m.isBest &&
    !m.recapture &&
    m.second !== undefined &&
    m.best - m.second >= 0.12 &&
    standing(m.best) !== standing(m.second)
  ) {
    return "great";
  }
  if (m.isBest) return "best";
  return UP_TO.find(([, most]) => lost < most)?.[0] ?? "blunder";
}

/** Winning chance from an engine score in hundredths of a pawn. The curve is Lichess's. */
export const chanceFromCentipawns = (cp: number): number => 1 / (1 + Math.exp(-0.00368208 * cp));

export function chanceFromScore(s: { cp?: number; mate?: number }): number {
  if (s.mate !== undefined) return s.mate > 0 ? 1 : 0;
  return chanceFromCentipawns(Math.max(-1000, Math.min(1000, s.cp ?? 0)));
}

/** How precise one move was, 0 to 100, from what it lost. The formula is Lichess's. */
export function moveAccuracy(best: number, played: number): number {
  const lost = Math.max(0, best - played) * 100;
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669 + 1));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
function spread(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
}

/**
 * One figure for a player's whole game. `chances` is White's winning chance at the
 * start and after every move. Moves in tense moments count for more, and one
 * terrible move can't hide among many easy ones.
 */
export function gameAccuracy(chances: number[], moves: { ply: number; accuracy: number }[]): number | null {
  if (moves.length === 0) return null;
  const size = Math.max(2, Math.min(8, Math.floor(chances.length / 10)));
  let weighted = 0;
  let weights = 0;
  let inverse = 0;
  for (const { ply, accuracy } of moves) {
    const end = Math.max(size, ply + 2);
    const w = Math.max(0.5, Math.min(12, spread(chances.slice(end - size, end)) * 100));
    weighted += accuracy * w;
    weights += w;
    inverse += 1 / Math.max(1, accuracy);
  }
  return Math.round((weighted / weights + moves.length / inverse) / 2);
}
