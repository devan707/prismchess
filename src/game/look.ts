import { marksFrom, moveTargetsFrom } from "./moves";
import { gameStatus, isOver } from "./rules";
import type { GameState, MoveTarget, Square } from "./types";

/** Where a piece can go, for someone who only looks at it. Once the game is over nobody has a
 *  legal move left, so then it's how the piece moves. */
export const lookAt = (state: GameState, sq: Square): MoveTarget[] => {
  const legal = !isOver(gameStatus(state));
  return marksFrom(state, sq, (q) => moveTargetsFrom(state, q, legal));
};
