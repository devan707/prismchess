import { broad, cellsOf, partsOf, shapeOf, sizeOf, tall } from "@/game/big";
import { juggPartnerCandidates } from "@/game/design";
import { buildRegistry } from "@/game/pieces";
import { getPiecePoints } from "@/game/pieceValue";
import { goneAt } from "@/game/squares";
import type { Color, Design, PieceDef, PieceId, Placement, Square } from "@/game/types";

/** What mirroring did to one square: what was there before, and what is there now. */
interface MirroredCell { r: number; c: number; had: Placement | null; got: Placement | null }
/** One tap or drop, as it came out on the other side. */
export type MirroredStep = MirroredCell[];

const at = (list: Placement[], s: Square) => list.find((p) => p.r === s.r && p.c === s.c) ?? null;
const same = (a: Placement | null, b: Placement | null) => a?.pieceId === b?.pieceId && a?.color === b?.color;

/** The square across the middle of the board. */
export const mirrorSquare = (s: Square, rows: number, _cols?: number): Square => ({ r: rows - 1 - s.r, c: s.c });

/** Every way a big piece can cover this square: growing to the right and up the board from it first. */
function around(def: PieceDef, sq: Square): Square[][] {
  const shape = shapeOf(sizeOf(def)!, 0), h = tall(shape), w = broad(shape);
  return Array.from({ length: h * w }, (_, i) => cellsOf({ r: sq.r - Math.floor(i / w), c: sq.c - (i % w) }, shape));
}
/** Without that piece, on all of its squares. */
function clear(list: Placement[], sq: Square, rows: number, cols: number, registry: Record<PieceId, PieceDef>): Placement[] {
  const part = partsOf({ rows, cols, placements: list }, registry).get(`${sq.r},${sq.c}`), its = part ? cellsOf({ r: sq.r - Math.floor((part & 3) / broad(part >> 2)), c: sq.c - ((part & 3) % broad(part >> 2)) }, part >> 2) : [sq];
  return list.filter((p) => !its.some((q) => q.r === p.r && q.c === p.c));
}

/** Puts a piece on a square, or empties it with null. With `mirror`, the other side gets the same in
 *  the other color. A Juggernaut takes the next square too, and so does any piece on more than one square.
 *  Null when it has no room for that.
 *  A square on the middle line is its own mirror, so there is nothing to copy there. */
export function writeSquare(
  placements: Placement[], rows: number, cols: number,
  sq: Square, pieceId: PieceId | null, color: Color, mirror: boolean,
  /** Squares that were cut out of the board. Nothing goes there. */
  gone: (r: number, c: number) => boolean = () => false,
  registry: Record<PieceId, PieceDef> = {},
): { placements: Placement[]; mirrored: MirroredStep | null } | null {
  const over = mirrorSquare(sq, rows, cols);
  const isAt = (p: Placement, s: Square) => p.r === s.r && p.c === s.c;
  const cleared = [sq, ...(mirror ? [over] : [])].reduce((all, q) => clear(all, q, rows, cols, registry), placements);

  let cells: Square[] = [sq];
  if (pieceId === "J") {
    const partner = juggPartnerCandidates(rows, cols)
      .map((o) => ({ r: sq.r + o.dr, c: sq.c + o.dc }))
      .find((s) => s.r >= 0 && s.r < rows && s.c >= 0 && s.c < cols && !gone(s.r, s.c) && !at(cleared, s));
    if (!partner) return null;
    cells = [sq, partner];
  }
  if (pieceId && sizeOf(registry[pieceId])) {
    const all = around(registry[pieceId], sq).find((its) => its.every((s) => s.r >= 0 && s.r < rows && s.c >= 0 && s.c < cols && !gone(s.r, s.c) && !at(cleared, s)));
    if (!all) return null;
    cells = all;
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

/** The same game with every big piece whole: after a piece has become bigger or smaller, was swapped for
 *  another one, or lost some of its board. `had` are the pieces as they were. Each stays on a square it had.
 *  What stands where the rest of it goes makes room, but never a king: what's worth least, if there's a
 *  choice. One without room for it is left out. */
export function refit(d: Design, had: PieceDef[] = d.customPieces): Design {
  const now = buildRegistry(d.customPieces), was = buildRegistry(had), whole = partsOf(d, now), before = partsOf(d, was);
  const big = (id: PieceId) => sizeOf(now[id]) || sizeOf(was[id]);
  const key = (q: Square) => `${q.r},${q.c}`;
  if (!d.placements.some((p) => big(p.pieceId) && (sizeOf(was[p.pieceId]) !== sizeOf(now[p.pieceId]) || !whole.has(key(p))))) return d;
  const gone = goneAt(d), on = new Map(d.placements.map((p) => [key(p), p])), again: Placement[] = [];
  for (const p of [...d.placements].sort((a, b) => a.r - b.r || a.c - b.c)) {
    if (!big(p.pieceId) || (sizeOf(was[p.pieceId]) === sizeOf(now[p.pieceId]) && whole.has(key(p)))) continue;
    on.delete(key(p));
    // One for each that there was.
    if (!((before.get(key(p)) ?? 0) & 3)) again.push(p);
  }
  // Black's grow the way White's do, toward the middle of the board.
  const worth = (q: Placement | undefined): number => (!q ? 0 : now[q.pieceId]?.royal || big(q.pieceId) ? Infinity : 1 + getPiecePoints(q.pieceId, now[q.pieceId]));
  for (const p of again) {
    const def = now[p.pieceId];
    if (!sizeOf(def)) { on.set(key(p), p); continue; }
    const best = around(def, p).filter((its) => its.every((s) => s.r >= 0 && s.r < d.rows && s.c >= 0 && s.c < d.cols && !gone(s.r, s.c)))
      .map((its) => ({ its, cost: its.reduce((n, s) => n + worth(on.get(key(s))), 0) })).filter((x) => x.cost < Infinity)
      .sort((a, b) => a.cost - b.cost)[0];
    for (const s of best?.its ?? []) on.set(key(s), { ...s, pieceId: p.pieceId, color: p.color });
  }
  return { ...d, placements: [...on.values()] };
}
/** How many pieces are on the board: one on several squares is one. */
export const pieceCount = (d: Design): number => { const parts = partsOf(d, buildRegistry(d.customPieces)); return d.placements.filter((p) => !((parts.get(`${p.r},${p.c}`) ?? 0) & 3)).length; };
