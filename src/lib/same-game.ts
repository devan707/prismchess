/** Is this text about that game? Used so AI notes only cover finished games. */

import { FILES } from "@/game/board";

type Square = { r: number; c: number };
export type PlayedMove = { from?: Square | null; to?: Square | null };

const square = (s: Square) => `${FILES[s.c] ?? "?"}${s.r + 1}`;

/** Too short to say anything about: most games start alike. */
const MIN_MOVES = 8;
/** Longest text looked at, in squares: a game of 400 moves. */
const MAX_SQUARES = 800;

export function sameGame(text: string, played: PlayedMove[]): boolean {
  const game = played.flatMap((m) => (m.to ? [square(m.to)] : []));
  if (game.length < MIN_MOVES) return false;
  // Every square named, in order. "e2→e4", "e2-e4", "e2e4" and "Bb5" all count.
  const named = (text.toLowerCase().match(/[a-p](?:1[0-6]|[1-9])(?!\d)/g) ?? []).slice(-MAX_SQUARES);
  // How many of the game's moves turn up in the same order.
  let row = new Array<number>(named.length + 1).fill(0);
  for (const to of game) {
    const next = [0];
    for (let i = 1; i <= named.length; i++) {
      next[i] = named[i - 1] === to ? row[i - 1] + 1 : Math.max(row[i], next[i - 1]);
    }
    row = next;
  }
  const found = row[named.length];
  // Nearly all of the game is in the text, and the text isn't mostly another, longer game.
  return found >= game.length * 0.8 && named.length <= game.length * 4 + 8;
}
