import { replayMoves } from "./rules";
import type { Color, GameState } from "./types";

/** The game before the last turn, so it can be played again. Against the computer that's the
 *  player's own last turn. With both sides on one device it's whoever moved last, and both
 *  steps of a turn that had two. */
export function takeBack(state: GameState, start: GameState, turnOf: Color | "either"): GameState {
  for (let n = state.history.length - 1; n > 0; n--) {
    const then = replayMoves(state.history.slice(0, n), start);
    if (turnOf === "either" ? !then.pendingHand : then.turn === turnOf) return then;
  }
  return start;
}
