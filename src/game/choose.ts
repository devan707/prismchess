import { wayTo } from "./facing";
import { legalMovesFrom, TURN, turnsInto } from "./moves";
import { abilitiesOf, isAction, isPowerMove, POWERS } from "./powers";
import type { GameState, Move, PieceId, Square } from "./types";

/** A tap that still needs an answer: which piece to turn into, or which one to bring in. */
export interface Choice {
  from: Square;
  to: Square;
  /** Which of the piece's abilities it's for, by its place in `abilitiesOf`. Left out for a move. */
  power?: number;
  options: PieceId[];
}

/** The heading over what to choose from. */
export const choiceTitle = (state: GameState, c: Pick<Choice, "from" | "power"> | null) => {
  const piece = c && state.board[c.from.r]?.[c.from.c];
  if (!piece || !c) return undefined;
  const def = state.registry[piece.id];
  const p = c.power === undefined ? undefined : abilitiesOf(def)[c.power];
  if (p && isAction(p) && p.does !== "become") return `Which piece to ${POWERS[p.does].verb}?`;
  return def?.special ? undefined : "What does it turn into?";
};

const madeOf = (m: Move) => m.promotion ?? (isPowerMove(m) ? m.resurrectPieceId : m.shapeshiftTo);

/** The move that goes from one square to the other, or what to ask first. Null when there is none.
 *  With `power`, it's what that ability of the piece does there instead of where the piece can go, and
 *  with TURN the piece turns to face that way. That square doesn't have to be on the board. */
export function moveFor(state: GameState, from: Square, to: Square, power?: number, pick?: PieceId): Move | Choice | null {
  if (power === TURN) return legalMovesFrom(state, from).find((m) => m.kind === "rotate" && m.face === wayTo(from, to)) ?? null;
  const there = legalMovesFrom(state, from).filter(
    // One that puts down several at once is any of their squares.
    (m) => [m.to, ...(m.more ?? []), ...(m.also ?? []).map((x) => x.square)].some((s) => s.r === to.r && s.c === to.c) && m.kind !== "resurrect" && m.kind !== "rotate" && (isPowerMove(m) ? (m.ability ?? 0) === power : power === undefined),
  );
  // A piece that can both go there and shoot there goes, and a way that then rests is kept for when no other gets there.
  const same = there.filter((m) => m.kind === there[0].kind), free = same.filter((m) => m.rest === undefined);
  const can = free.length ? free : same;
  if (pick) return can.find((m) => madeOf(m) === pick) ?? null;
  const options = can.flatMap((m) => madeOf(m) ?? []);
  // A pawn always asks. Anything else doesn't when there's nothing to choose.
  const asks = options.length > 1 || (can[0]?.promotion !== undefined && power === undefined && !turnsInto(state.registry[can[0].piece.id], state.registry).length);
  return asks ? { from, to, ...(power === undefined ? {} : { power }), options } : (can[0] ?? null);
}

export const isChoice = (x: Move | Choice): x is Choice => "options" in x;
