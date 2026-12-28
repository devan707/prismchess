import type { Design } from "./types";
import { goneAt } from "./squares";

const at = (r: number, c: number) => `${r},${c}`;

/** Whether either side could ever castle: a normal king with a normal rook on its line. */
export function canCastle(d: Design): boolean {
  const on = new Map(d.placements.map((p) => [at(p.r, p.c), p.pieceId]));
  const wide = d.cols > d.rows, gone = goneAt(d);
  return d.placements.some((k) => k.pieceId === "K" && [1, -1].some((dir) => {
    for (let i = 1; i < Math.max(d.rows, d.cols); i++) {
      const r = k.r + (wide ? i * dir : 0), c = k.c + (wide ? 0 : i * dir);
      if (r < 0 || c < 0 || r >= d.rows || c >= d.cols || gone(r, c)) return false;
      if (on.get(at(r, c)) === "R") return i > 1;
    }
    return false;
  }));
}

/** The King's other castle: a Juggernaut lying on his own row takes the Rook's part. */
export function canCastleJuggernaut(d: Design): boolean {
  const wide = d.cols > d.rows;
  const js = d.placements.filter((p) => p.pieceId === "J");
  const line = (p: { r: number; c: number }) => (wide ? p.c : p.r);
  const along = (p: { r: number; c: number }) => (wide ? p.r : p.c);
  return d.placements.some((k) => k.pieceId === "K" && js.some((j) =>
    j.color === k.color && line(j) === line(k) &&
    js.some((q) => q.color === k.color && line(q) === line(k) && Math.abs(along(q) - along(j)) === 1)));
}
