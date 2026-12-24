/**
 * The computer's six levels in normal chess.
 *
 * Stockfish can't play below a rating of about 1320, and even there it plays
 * sound chess with sudden blunders. So the three lower levels ask it to rank
 * every move after a short look, then misjudge them by a random amount, the way
 * a newer player does. How strong each level came out is in AI_ENGINE_NOTES.md.
 */
import type { Difficulty, VariantDifficulty } from "../types";
import type { EngineAnswer, EngineQuestion, Score } from "./stockfish";

export interface ChessLevel {
  id: Difficulty;
  name: string;
  /** One line for the player who is choosing. */
  hint: string;
  ask: Pick<EngineQuestion, "depth" | "nodes" | "elo" | "ms">;
  misjudge?: {
    /** Typical size of a misjudgement, in hundredths of a pawn. */
    blur: number;
    /** Chance of playing the first move that comes to mind. */
    whim: number;
  };
}

export const CHESS_LEVELS: ChessLevel[] = [
  {
    id: "beginner",
    name: "Beginner",
    hint: "Just learned the moves. Leaves pieces to take.",
    ask: { depth: 1 },
    misjudge: { blur: 300, whim: 0.18 },
  },
  {
    id: "easy",
    name: "Easy",
    hint: "Knows the basics and misses things.",
    ask: { depth: 2 },
    misjudge: { blur: 260, whim: 0.075 },
  },
  {
    id: "medium",
    name: "Medium",
    hint: "A steady casual player.",
    ask: { depth: 3 },
    misjudge: { blur: 210, whim: 0.02 },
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
    hint: "Everything Stockfish has. Stronger than any person.",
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

/** Pick a move the way this level would. */
export function pickMove(a: EngineAnswer, level: ChessLevel, random = Math.random): string | null {
  if (!level.misjudge || a.lines.length === 0) return a.best;
  if (random() < level.misjudge.whim) return a.lines[Math.floor(random() * a.lines.length)].move;
  let pick = a.lines[0].move;
  let top = -Infinity;
  for (const line of a.lines) {
    // Three dice: small errors are common and big ones are rare.
    const error = ((random() + random() + random()) / 1.5 - 1) * 2 * level.misjudge.blur;
    const seen = centipawns(line.score) + error;
    if (seen > top) {
      top = seen;
      pick = line.move;
    }
  }
  return pick;
}
