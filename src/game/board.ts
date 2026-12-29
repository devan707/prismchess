import type { Board, Color, GameState, Piece, Square } from "./types";

export function emptyBoard(rows: number, cols: number, gone: Square[] = []): Board {
  const board = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null as Piece | null),
  );
  for (const { r, c } of gone) if (board[r]?.[c] === null) board[r][c] = undefined as unknown as null;
  return board;
}

export function cloneBoard(b: Board): Board {
  return b.map((row) => row.slice());
}

/** For the page around a board: how wide it is for its height. */
/** What the bars around the board take of the height, in pixels. styles.css has it too. */
export const BAR_ROOM = 248;
/** How wide a board of this shape (cols / rows) is in a window this tall, if the width allows. */
export const boardWidth = (height: number, shape: number) =>
  Math.min(704, Math.max(320, height - BAR_ROOM) * Math.max(1, shape));

export const boardShape = ({ rows, cols }: { rows: number; cols: number }) => ({
  ["--shape" as string]: cols / rows,
});

export function inBounds(rows: number, cols: number, s: Square): boolean {
  return s.r >= 0 && s.r < rows && s.c >= 0 && s.c < cols;
}

export function inBoardBounds(board: Board, s: Square): boolean {
  return board[s.r]?.[s.c] !== undefined;
}

/** White starts at the bottom of every board. Boards that were wider than tall used to be played from
 *  left to right, so no board could have a front wider than it is deep, as in Capablanca chess.
 *  The rules and the computer still know how; nothing asks for it any more. */
export const SIDEWAYS: boolean = false;

/** The last square ahead of it, where a pawn turns into another piece. On a full board that's the
 *  far row. */
export function onFarSide(board: Board, sq: Square, color: Color): boolean {
  const d = color === "w" ? 1 : -1;
  for (let r = sq.r + d; r >= 0 && r < board.length; r += d) if (board[r][sq.c] !== undefined) return false;
  return true;
}

/** Where a pawn may take two squares: the second row from its own side. Where the shape of the board
 *  has no such square, it's the one after the first that is left. */
export function onPawnStart(board: Board, sq: Square, color: Color): boolean {
  const len = board.length,
    own = (i: number) => (color === "w" ? i : len - 1 - i),
    there = (i: number) => board[own(i)]?.[sq.c] !== undefined;
  const x = own(sq.r);
  if (x < 1 || x === 1 || there(1)) return x === 1;
  let first = 2;
  while (first < len && !there(first)) first++;
  return x === first + 1;
}

export function squareEq(a: Square, b: Square): boolean {
  return a.r === b.r && a.c === b.c;
}

export const FILES = "abcdefghijklmnop";
export function squareName(s: Square): string {
  return `${FILES[s.c] ?? "?"}${s.r + 1}`;
}

export function findRoyals(state: GameState, color: Color): Square[] {
  const out: Square[] = [];
  for (let r = 0; r < state.board.length; r++) {
    for (let c = 0; c < state.board[0].length; c++) {
      const p = state.board[r][c];
      if (p && p.color === color && state.registry[p.id]?.royal) out.push({ r, c });
    }
  }
  return out;
}
