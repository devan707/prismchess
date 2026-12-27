/** The browser side of a normal chess game against the computer. */
import type { Difficulty, GameState, Move } from "../types";
import { requestMove } from "../ai/engine";
import { chessLevel, variantLevel } from "./levels";
import {
  chooseChessMove,
  considerDraw,
  newOpponent,
  thinkingMs,
  type DrawAnswer,
} from "./opponent";
import { dropStockfish, loadStockfish } from "./stockfish";
import type { Color } from "../types";

export interface TurnClock {
  left: number;
  increment: number;
}

/** Set once the download was too slow for a move. Later moves don't wait for it. */
let slow = false;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("too slow")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** A new game: a new opponent, and the download starts while the player looks at the board. */
export function warmUp() {
  newOpponent();
  loadStockfish()
    .then((e) => e.newGame())
    .catch(() => {});
}

/** The longest a move should take at this level, used to be fair with the clock. */
export const fairThinkingMs = (d: Difficulty, clock?: TurnClock) =>
  thinkingMs(chessLevel(d).ask.ms ?? 1000, clock) + 700;

/**
 * The computer's move. Stockfish when it's there, and the game's own engine when
 * the download failed or is still on its way, so a game never stops.
 */
export async function computerMove(
  state: GameState,
  difficulty: Difficulty,
  clock: TurnClock | undefined,
  signal: AbortSignal,
): Promise<Move | null> {
  const started = Date.now();
  let move: Move | null = null;
  try {
    const engine = await within(loadStockfish(), slow ? 200 : 8000);
    slow = false;
    try {
      move = await within(chooseChessMove(engine, state, difficulty, clock, signal), 15_000);
    } catch (e) {
      // It went quiet or crashed. Start a new one for the next move.
      if (!signal.aborted) dropStockfish();
      throw e;
    }
  } catch (e) {
    if (signal.aborted) throw e;
    if (e instanceof Error && e.message === "too slow") slow = true;
    move = await requestMove(state, variantLevel(difficulty), { hardTimeoutMs: 20_000 });
  }
  // An answer in no time at all feels like a machine, unless time is short.
  const pause = Math.min(450 + Math.random() * 400, clock ? clock.left / 60 : Infinity);
  await sleep(Math.max(0, pause - (Date.now() - started)));
  if (signal.aborted) throw new Error("cancelled");
  return move;
}

export async function askForDraw(state: GameState, computer: Color): Promise<DrawAnswer> {
  try {
    const engine = await within(loadStockfish(), 4000);
    return await within(considerDraw(engine, state, computer), 6000);
  } catch {
    return "decline";
  }
}
