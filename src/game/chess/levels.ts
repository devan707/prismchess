/**
 * The computer's six levels in normal chess.
 *
 * Stockfish can't play below a rating of about 1320, and even there it plays
 * sound chess with sudden blunders. So on the three lower levels it looks at the
 * position properly and then chooses like a person of that strength, see human.ts.
 * How strong each level came out is in AI_ENGINE_NOTES.md.
 */
import type { Difficulty, VariantDifficulty } from "../types";
import type { EngineQuestion, Score } from "./stockfish";
import type { Habits } from "./human";

export interface ChessLevel {
  id: Difficulty;
  name: string;
  /** One line for the player who is choosing. */
  hint: string;
  ask: Pick<EngineQuestion, "depth" | "nodes" | "elo" | "ms">;
  /** How it falls short of what Stockfish sees. Leave out to play what Stockfish says. */
  habits?: Habits;
}

/** Enough to know who's ahead and what each move does to that. */
const PROPER_LOOK = { depth: 8, nodes: 150_000, ms: 1200 };

export const CHESS_LEVELS: ChessLevel[] = [
  {
    id: "beginner",
    name: "Beginner",
    hint: "Just learned the moves. Leaves pieces to take.",
    ask: PROPER_LOOK,
    habits: {
      sight: [
        [1, 3],
        [2, 1],
      ],
      taste: 0.45,
      worst: 1,
      book: 3,
      overlooks: 0.35,
      careless: 0.08,
      misses: 0.15,
    },
  },
  {
    id: "easy",
    name: "Easy",
    hint: "Knows the basics and misses things.",
    ask: PROPER_LOOK,
    habits: {
      sight: [
        [1, 3],
        [2, 4],
        [3, 3],
      ],
      taste: 0.45,
      worst: 0.5,
      book: 5,
      alert: { depth: 2, most: 0.14 },
      overlooks: 0.06,
      careless: 0.02,
      misses: 0.04,
    },
  },
  {
    id: "medium",
    name: "Medium",
    hint: "A steady casual player.",
    ask: PROPER_LOOK,
    habits: {
      sight: [
        [1, 3],
        [2, 5],
        [3, 4],
      ],
      taste: 0.45,
      worst: 0.4,
      book: 8,
      alert: { depth: 2, most: 0.1 },
    },
  },
  {
    id: "hard",
    name: "Hard",
    hint: "A good club player.",
    ask: { elo: 1700, nodes: 60_000 },
  },
  {
    id: "expert",
    name: "Expert",
    hint: "Tournament strength.",
    ask: { elo: 2300, nodes: 200_000 },
  },
  {
    id: "master",
    name: "Master",
    hint: "Stronger than any person.",
    ask: { ms: 1500 },
  },
];

export const chessLevel = (d: string): ChessLevel =>
  CHESS_LEVELS.find((l) => l.id === d) ?? CHESS_LEVELS[2];

/** The name to show for a saved game's level. */
export const levelName = (d: string): string => CHESS_LEVELS.find((l) => l.id === d)?.name ?? d;

/** The nearest level that the game's own engine has. */
export function variantLevel(d: Difficulty): VariantDifficulty {
  if (d === "beginner") return "easy";
  return d === "expert" || d === "master" ? "hard" : d;
}

const MATE = 3000;

/** One number for any score. Nearer mates count for more. */
export function centipawns(s: Score): number {
  if (s.mate !== undefined) {
    // "mate 0" is the side to move being checkmated already.
    return s.mate > 0 ? MATE - s.mate * 10 : -MATE - s.mate * 10;
  }
  return Math.max(-2000, Math.min(2000, s.cp ?? 0));
}
