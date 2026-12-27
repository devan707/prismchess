import { juggPartnerCandidates } from "@/game/design";
import type { Color, PieceId, Placement, Square } from "@/game/types";

/** What mirroring did to one square: what was there before, and what is there now. */
interface MirroredCell { r: number; c: number; had: Placement | null; got: Placement | null }
/** One tap or drop, as it came out on the other side. */
export type MirroredStep = MirroredCell[];

const at = (list: Placement[], s: Square) => list.find((p) => p.r === s.r && p.c === s.c) ?? null;
const same = (a: Placement | null, b: Placement | null) => a?.pieceId === b?.pieceId && a?.color === b?.color;

/** The square across the middle of the board. Boards that are wider than tall are played sideways. */
export const mirrorSquare = (s: Square, rows: number, cols: number): Square =>
  cols > rows ? { r: s.r, c: cols - 1 - s.c } : { r: rows - 1 - s.r, c: s.c };

/** Puts a piece on a square, or empties it with null. With `mirror`, the other side gets the same in
 *  the other color. A Juggernaut takes the next square too. Null when it has no room for that.
 *  A square on the middle line is its own mirror, so there is nothing to copy there. */
export function writeSquare(
  placements: Placement[], rows: number, cols: number,
  sq: Square, pieceId: PieceId | null, color: Color, mirror: boolean,
  /** Squares that were cut out of the board. Nothing goes there. */
  gone: (r: number, c: number) => boolean = () => false,
): { placements: Placement[]; mirrored: MirroredStep | null } | null {
  const over = mirrorSquare(sq, rows, cols);
  const isAt = (p: Placement, s: Square) => p.r === s.r && p.c === s.c;
  const cleared = placements.filter((p) => !isAt(p, sq) && !(mirror && isAt(p, over)));

  let cells: Square[] = [sq];
  if (pieceId === "J") {
    const partner = juggPartnerCandidates(rows, cols)
      .map((o) => ({ r: sq.r + o.dr, c: sq.c + o.dc }))
      .find((s) => s.r >= 0 && s.r < rows && s.c >= 0 && s.c < cols && !gone(s.r, s.c) && !at(cleared, s));
    if (!partner) return null;
    cells = [sq, partner];
  }
  const across = cells.map((s) => mirrorSquare(s, rows, cols)).filter((s) => !gone(s.r, s.c));
  const copies = mirror && across.length === cells.length && !across.some((a) => cells.some((s) => s.r === a.r && s.c === a.c));

  let next = cleared.filter((p) => !(copies && across.some((s) => isAt(p, s))));
  if (pieceId) {
    next = [...next, ...cells.map((s) => ({ ...s, pieceId, color }))];
    if (copies) next = [...next, ...across.map((s) => ({ ...s, pieceId, color: color === "w" ? "b" as const : "w" as const }))];
  }
  if (!copies) return { placements: next, mirrored: null };
  const mirrored = across.map((s) => ({ ...s, had: at(placements, s), got: at(next, s) })).filter((m) => !same(m.had, m.got));
  return { placements: next, mirrored: mirrored.length ? mirrored : null };
}

/** Takes back what mirroring did, last step first. A square the player changed since stays as it is. */
export function undoMirrored(placements: Placement[], steps: MirroredStep[]): Placement[] {
  let next = placements;
  for (const cell of steps.flat().reverse()) {
    if (!same(at(next, cell), cell.got)) continue;
    next = next.filter((p) => !(p.r === cell.r && p.c === cell.c));
    if (cell.had) next = [...next, cell.had];
  }
  return next;
}
