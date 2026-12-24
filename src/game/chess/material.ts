/** Normal chess: who still has enough pieces to checkmate. */
import type { Board, Color, PieceId } from "../types";

interface Man {
  id: PieceId;
  color: Color;
  /** Color of the square it stands on, which a bishop never leaves. */
  light: boolean;
}

function men(board: Board): Man[] {
  const out: Man[] = [];
  board.forEach((row, r) =>
    row.forEach((p, c) => {
      if (p && p.id !== "K") out.push({ id: p.id, color: p.color, light: (r + c) % 2 === 1 });
    }),
  );
  return out;
}

/** True when no series of moves, however bad, ends in checkmate for either side. */
export function nobodyCanMate(board: Board): boolean {
  const all = men(board);
  if (all.length <= 1) return all.every((m) => m.id === "B" || m.id === "N");
  // Any number of bishops, as long as they all stand on one color of square.
  return all.every((m) => m.id === "B" && m.light === all[0].light);
}

/**
 * Could `color` still checkmate if the other side played along? When a clock
 * runs out and the answer is no, the game is a draw and not a loss.
 */
export function canStillMate(board: Board, color: Color): boolean {
  const all = men(board);
  const mine = all.filter((m) => m.color === color);
  const theirs = all.filter((m) => m.color !== color);
  if (mine.length === 0) return false;
  if (mine.some((m) => m.id === "P" || m.id === "R" || m.id === "Q")) return true;
  const knights = mine.filter((m) => m.id === "N").length;
  if (knights === 1 && mine.length === 1) return theirs.some((m) => m.id !== "Q");
  if (knights > 0) return true;
  // Only bishops. On one color they need a piece of the other side to block a square.
  if (mine.some((m) => m.light !== mine[0].light)) return true;
  return theirs.some((m) => m.id === "P" || m.id === "N" || (m.id === "B" && m.light !== mine[0].light));
}
