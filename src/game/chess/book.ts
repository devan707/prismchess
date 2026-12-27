/**
 * The opening book: which first moves have a name. The computer's lower levels
 * open from it, and the review calls these moves "Book".
 *
 * It knows positions and not just move orders, so 1.Nf3 d5 2.d4 is found under
 * the Queen's Pawn as well.
 */
import { OPENINGS } from "./openings";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const START = "RNBQKBNR" + "P".repeat(8) + ".".repeat(32) + "p".repeat(8) + "rnbqkbnr";

export interface BookMove {
  move: string;
  /** How many named openings lie beyond it. Main roads have many. */
  weight: number;
}

const name = (i: number) => "abcdefgh"[i & 7] + ((i >> 3) + 1);
const index = (s: string) => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8;

/** Only good for real chess moves without a promotion, which is all the book has. */
function step(board: string, from: number, to: number): string {
  const b = board.split("");
  const piece = b[from].toUpperCase();
  if (piece === "P" && (from & 7) !== (to & 7) && b[to] === ".") b[(from & 56) | (to & 7)] = ".";
  if (piece === "K" && Math.abs(from - to) === 2) {
    const short = to > from;
    b[(from + to) / 2] = b[short ? from + 3 : from - 4];
    b[short ? from + 3 : from - 4] = ".";
  }
  b[to] = b[from];
  b[from] = ".";
  return b.join("");
}

let known: Map<string, Map<string, number>> | null = null;

/** Every position in the book, with the moves that lead on from it. Unpacked once, when first needed. */
function pages(): Map<string, Map<string, number>> {
  if (known) return known;
  const out = new Map<string, Map<string, number>>();
  let i = 0;
  /** Returns how many lines end below this position. */
  const read = (board: string, turn: number): number => {
    const key = board + turn;
    const here = out.get(key) ?? new Map<string, number>();
    out.set(key, here);
    let below = 0;
    while (i < OPENINGS.length && OPENINGS[i] !== ".") {
      const from = LETTERS.indexOf(OPENINGS[i++]);
      const to = LETTERS.indexOf(OPENINGS[i++]);
      const lines = read(step(board, from, to), 1 - turn);
      i++;
      const move = name(from) + name(to);
      here.set(move, (here.get(move) ?? 0) + lines);
      below += lines;
    }
    return Math.max(1, below);
  };
  read(START, 0);
  return (known = out);
}

const LONGEST = 40;

function page(moves: string[]): Map<string, number> | undefined {
  if (moves.length > LONGEST || moves.some((m) => m.length !== 4)) return undefined;
  const board = moves.reduce((b, m) => step(b, index(m), index(m.slice(2))), START);
  return pages().get(board + (moves.length % 2));
}

/** Is the position after these moves a named one, or on the way to one? */
export const inBook = (moves: string[]): boolean => page(moves) !== undefined;

/** The known moves from here, most travelled first. */
export function bookMoves(moves: string[]): BookMove[] {
  return [...(page(moves) ?? [])]
    .map(([move, weight]) => ({ move, weight }))
    .sort((a, b) => b.weight - a.weight);
}
