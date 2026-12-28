/**
 * Boards that aren't a full rectangle. A design lists only the squares that aren't plain ones, so
 * every board made before this has no list at all and plays as it always did.
 */
import type { Design, Square, SquareRule } from "./types";
import { emptyBoard } from "./board";

/** The most squares a board can have each way. Online games and the computer player go this far too. */
export const MIN_SIDE = 3;
export const MAX_SIDE = 16;
/** Up to this wide, a square on a small phone is about as big as a fingertip can hit. */
export const EASY_WIDTH = 12;

type Shaped = Pick<Design, "rows" | "cols" | "squares">;
const at = (r: number, c: number) => `${r},${c}`;

export const goneSquares = (d: Pick<Design, "squares">): Square[] => (d.squares ?? []).filter((s) => s.is === "gone");

/** Answers whether a square was cut out of the board. */
export function goneAt(d: Pick<Design, "squares">): (r: number, c: number) => boolean {
  if (!d.squares?.length) return () => false;
  const gone = new Set(goneSquares(d).map((s) => at(s.r, s.c)));
  return (r, c) => gone.has(at(r, c));
}

/** The board of a design without its pieces, to ask it where squares are. */
export const bareBoard = (d: Shaped) => emptyBoard(d.rows, d.cols, goneSquares(d));

/** The list as it's saved: in order, once each, on the board, and left out when it's empty. */
export function withSquares<T extends Shaped>(d: T, squares: SquareRule[]): T {
  const kept = new Map<string, SquareRule>();
  for (const s of squares) if (s.r >= 0 && s.r < d.rows && s.c >= 0 && s.c < d.cols) kept.set(at(s.r, s.c), s);
  const { squares: _, ...rest } = d;
  const list = [...kept.values()].sort((a, b) => a.r - b.r || a.c - b.c);
  return (list.length ? { ...rest, squares: list } : rest) as T;
}

/** Cuts squares out of the board, with whatever stands there, or puts them back. */
export function cutSquares(d: Design, cells: Square[], gone: boolean): Design {
  const hit = (s: Square) => cells.some((x) => x.r === s.r && x.c === s.c);
  const rest = (d.squares ?? []).filter((s) => !hit(s));
  if (!gone) return withSquares(d, rest);
  return withSquares(
    { ...d, placements: d.placements.filter((p) => !hit(p)) },
    [...rest, ...cells.map(({ r, c }) => ({ r, c, is: "gone" as const }))],
  );
}

/** Why a list of squares sent by someone else can't be used, or null. */
export function squaresProblem(d: Partial<Design>): string | null {
  const { squares } = d;
  if (squares === undefined || squares === null) return null;
  const fine = Array.isArray(squares) && squares.length < d.rows! * d.cols! && squares.every((s) =>
    s && s.is === "gone" && Number.isInteger(s.r) && Number.isInteger(s.c) && s.r >= 0 && s.r < d.rows! && s.c >= 0 && s.c < d.cols!);
  return fine ? null : "This board's shape can't be read.";
}

/** "8×8", or with squares cut out "8×8, 12 squares cut out". */
export function sizeInWords(d: Shaped): string {
  const n = goneSquares(d).length;
  return `${d.rows}×${d.cols}${n ? `, ${n} ${n === 1 ? "square" : "squares"} cut out` : ""}`;
}
