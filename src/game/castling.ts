import type { Design } from "./types";
import { goneAt } from "./squares";

const at = (r: number, c: number) => `${r},${c}`;

/** Whether either side could ever castle: a normal king with a normal rook on its line. */
export function canCastle(d: Design): boolean {
  const on = new Map(d.placements.map((p) => [at(p.r, p.c), p.pieceId]));
  const gone = goneAt(d);
  return d.placements.some((k) => k.pieceId === "K" && [1, -1].some((dir) => {
    for (let i = 1; i < d.cols; i++) {
      const r = k.r, c = k.c + i * dir;
      if (c < 0 || c >= d.cols || gone(r, c)) return false;
      if (on.get(at(r, c)) === "R") return i > 1;
    }
    return false;
  }));
}

/** The King's other castle: a Juggernaut lying on his own row takes the Rook's part. */
export function canCastleJuggernaut(d: Design): boolean {
  const js = d.placements.filter((p) => p.pieceId === "J");
  const line = (p: { r: number; c: number }) => p.r;
  const along = (p: { r: number; c: number }) => p.c;
  return d.placements.some((k) => k.pieceId === "K" && js.some((j) =>
    j.color === k.color && line(j) === line(k) &&
    js.some((q) => q.color === k.color && line(q) === line(k) && Math.abs(along(q) - along(j)) === 1)));
}
