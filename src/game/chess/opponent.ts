/** The computer in normal chess: how long to think, which move, and draw offers. */
import type { Color, Difficulty, GameState, Move } from "../types";
import type { EngineAnswer, EngineQuestion, Stockfish } from "./stockfish";
import { chooseLikeAPerson, newTaste, type Taste } from "./human";
import { centipawns, chessLevel, type ChessLevel } from "./levels";
import { fromUci, toUci } from "./notation";

const historyOf = (s: GameState) => s.history.map(toUci);

/** With a clock, never spend more than a small share of what's left. */
export function thinkingMs(most: number, clock?: { left: number; increment: number }): number {
  if (!clock) return most;
  const share = clock.left / 40 + clock.increment * 1000 * 0.6;
  return Math.max(30, Math.min(most, share, clock.left / 4));
}

/** What to ask Stockfish for this level's move. */
export function questionFor(
  state: GameState,
  level: ChessLevel,
  clock?: { left: number; increment: number },
): EngineQuestion {
  const opening = !level.habits && !level.ask.elo && state.history.length < 8;
  return {
    ...level.ask,
    moves: historyOf(state),
    // A safety limit for slow phones. The level sets how hard it looks.
    ms: thinkingMs(level.ask.ms ?? 2500, clock),
    lines: level.habits ? 60 : opening ? 4 : 1,
    looks: !!level.habits,
  };
}

/** Full strength would open every game the same way, so it varies among equally good moves. */
function varied(a: EngineAnswer, random: () => number): string | null {
  if (a.lines.length < 2) return a.best;
  const top = centipawns(a.lines[0].score);
  const good = a.lines.filter((l) => centipawns(l.score) >= top - 20);
  return good[Math.floor(random() * good.length)].move;
}

let taste: Taste = newTaste();
/** Every game gets an opponent with a taste of its own. */
export const newOpponent = () => {
  taste = newTaste();
};

export async function chooseChessMove(
  engine: Stockfish,
  state: GameState,
  difficulty: Difficulty,
  clock?: { left: number; increment: number },
  signal?: AbortSignal,
): Promise<Move | null> {
  const level = chessLevel(difficulty);
  const q = questionFor(state, level, clock);
  const answer = await engine.ask(q, signal);
  const uci = level.habits
    ? (chooseLikeAPerson(state, answer, level.habits, taste)?.move ?? answer.best)
    : q.lines! > 1
      ? varied(answer, Math.random)
      : answer.best;
  return uci ? fromUci(state, uci) : null;
}

export type DrawAnswer = "accept" | "too-early" | "decline";

/** How the computer says it. */
export const DRAW_WORDS: Record<DrawAnswer, string> = {
  accept: "The computer takes the draw.",
  "too-early": "The computer says it's too early for a draw.",
  decline: "The computer wants to play on.",
};

/**
 * Would the computer take a draw? `score` is how it sees its own side, in
 * hundredths of a pawn. It takes one gladly when it's losing, and when things are
 * level once the opening is over. It never says what it thinks of the position.
 */
export function answerDraw(score: number, plies: number): DrawAnswer {
  if (score <= -150) return "accept";
  if (plies < 40) return "too-early";
  return score <= 30 ? "accept" : "decline";
}

/** Ask Stockfish how the computer stands, whoever is to move. */
export async function considerDraw(
  engine: Stockfish,
  state: GameState,
  computer: Color,
  signal?: AbortSignal,
): Promise<DrawAnswer> {
  const a = await engine.ask({ moves: historyOf(state), depth: 14, ms: 1000 }, signal);
  if (!a.lines[0]) return "decline";
  const forMover = centipawns(a.lines[0].score);
  return answerDraw(state.turn === computer ? forMover : -forMover, state.history.length);
}
