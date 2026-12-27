/** Does a move give up a piece on purpose? Used for the "brilliant" and "great" ratings. */
import { allLegalMoves, applyMoveToState } from "../moves";
import { applyMove } from "../rules";
import type { Color, GameState, Move } from "../types";
import { worth } from "./notation";

/**
 * What the side to move wins on one square if both sides keep taking there,
 * cheapest piece first, and either may stop. In pawns.
 */
export function winsOn(s: GameState, r: number, c: number): number {
  const takers = allLegalMoves(s).filter((m) => m.captured && m.to.r === r && m.to.c === c);
  if (takers.length === 0) return 0;
  const m = takers.reduce((a, b) => (worth(b.piece) < worth(a.piece) ? b : a));
  const gain = worth(m.captured);
  const next = { ...applyMoveToState(s, m), history: [...s.history, m] };
  return Math.max(0, gain - winsOn(next, r, c));
}

/** The most `color` stands to lose on any one square, not counting pawns, if the other side moves now. */
function hanging(s: GameState, color: Color): number {
  let most = 0;
  s.board.forEach((row, r) =>
    row.forEach((p, c) => {
      if (p && p.color === color && p.id !== "P" && p.id !== "K") most = Math.max(most, winsOn(s, r, c));
    }),
  );
  return most;
}

/** Two pawns' worth or more, after counting what the move itself took. */
const REAL = 2;

/** Just picks up something left hanging, which anyone would do. */
export function isPlainGain(before: GameState, m: Move): boolean {
  if (!m.captured) return false;
  const after = applyMove(before, m);
  return worth(m.captured) - winsOn(after, m.to.r, m.to.c) >= REAL;
}

export function isSacrifice(before: GameState, m: Move): boolean {
  const mover = m.piece.color;
  const after = applyMove(before, m);
  const offered = hanging(after, mover) - worth(m.captured) - (m.promotion ? 8 : 0);
  if (offered < REAL) return false;
  // If something was going to be lost whatever happened, leaving it is no sacrifice.
  return allLegalMoves(before).some((o) => {
    if (o === m) return false;
    const other = applyMove(before, o);
    return hanging(other, mover) - worth(o.captured) < REAL;
  });
}

