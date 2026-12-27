import { legalMovesFrom, turnsInto } from "./moves";
import { isPowerMove, POWERS } from "./powers";
import type { GameState, Move, PieceId, Square } from "./types";

/** A tap that still needs an answer: which piece to turn into, or which one to bring in. */
export interface Choice {
  from: Square;
  to: Square;
  power: boolean;
  options: PieceId[];
}

/** The heading over what to choose from. */
export const choiceTitle = (state: GameState, c: Pick<Choice, "from" | "power"> | null) => {
  const piece = c && state.board[c.from.r]?.[c.from.c];
  if (!piece || !c) return undefined;
  const def = state.registry[piece.id];
  if (c.power) return `Which piece to ${POWERS[def.power!.does].verb}?`;
  return def?.special ? undefined : "What does it turn into?";
};

const madeOf = (m: Move) => m.promotion ?? (isPowerMove(m) ? m.resurrectPieceId : undefined);

/** The move that goes from one square to the other, or what to ask first. Null when there is none.
 *  With `power`, it's what the piece's power does there instead of where the piece can go. */
export function moveFor(state: GameState, from: Square, to: Square, power = false, pick?: PieceId): Move | Choice | null {
  const can = legalMovesFrom(state, from).filter(
    (m) => m.to.r === to.r && m.to.c === to.c && m.kind !== "resurrect" && isPowerMove(m) === power,
  );
  if (pick) return can.find((m) => madeOf(m) === pick) ?? null;
  const options = can.flatMap((m) => madeOf(m) ?? []);
  // A pawn always asks. Anything else doesn't when there's nothing to choose.
  const asks = options.length > 1 || (options.length === 1 && !power && !turnsInto(state.registry[can[0].piece.id], state.registry).length);
  return asks ? { from, to, power, options } : (can[0] ?? null);
}

export const isChoice = (x: Move | Choice): x is Choice => "options" in x;
