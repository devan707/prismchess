/** Normal chess: the usual 8x8 board and the usual pieces, nothing added. */
import { BUILTIN_GAMES } from "./library";
import type { Design, Placement, Reserves } from "./types";

export const STANDARD_ID = "classic-8";
export const STANDARD_NAME = "Classic Chess";

/** A fresh board. The player's own pieces stay out of it. */
export function standardDesign(): Design {
  const g = BUILTIN_GAMES.find((x) => x.id === STANDARD_ID) ?? BUILTIN_GAMES[0];
  return { ...g.build(), customPieces: [] };
}

const spots = (ps: Placement[]) => ps.map((p) => `${p.r},${p.c},${p.color},${p.pieceId}`).sort().join(" ");
const START = spots(standardDesign().placements);
const none = (r?: Reserves) => !r || Object.values(r).every((n) => !n);

/** Goes by the board itself. A name proves nothing, since players name their own games. */
export function isStandardChess(d: Design | null | undefined): boolean {
  if (!d || d.rows !== 8 || d.cols !== 8 || !Array.isArray(d.placements)) return false;
  if (!none(d.reserves?.w) || !none(d.reserves?.b)) return false;
  // Someone's own version of a normal piece would play by other rules.
  if (d.customPieces?.some((p) => /^[KQRBNP]$/.test(p.id))) return false;
  // Test copy only: positions of normal pieces count too, to see one capture or ending at once.
  if (d.placements.length < 32 && d.placements.every((p) => /^[KQRBNP]$/.test(p.pieceId))) return true;
  return spots(d.placements) === START;
}
