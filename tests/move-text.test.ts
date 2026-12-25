import { expect, test } from "bun:test";
import { moveRows } from "../src/components/chess/moveText";
import { PIECE_LIBRARY } from "../src/game/pieces";
import type { GameState, Move, Piece } from "../src/game/types";

const w = (id: string): Piece => ({ id, color: "w" }) as Piece;
const b = (id: string): Piece => ({ id, color: "b" }) as Piece;
const step = (piece: Piece, from: [number, number], to: [number, number], more: Partial<Move> = {}): Move => ({
  piece, from: { c: from[0], r: from[1] }, to: { c: to[0], r: to[1] }, ...more,
});
const game = (history: Move[]) =>
  ({ history, registry: { ...PIECE_LIBRARY, "u:abc123": { ...PIECE_LIBRARY.N, id: "u:abc123", name: "Alien" } } }) as unknown as GameState;

test("a piece with two steps has both in its own turn", () => {
  const rows = moveRows(game([
    step(w("G"), [4, 0], [4, 1]), step(w("G"), [4, 1], [4, 2]),
    step(b("P"), [0, 6], [0, 5]),
    step(w("G"), [4, 2], [4, 3]), step(w("G"), [4, 3], [4, 3], { kind: "handPass" }),
    step(b("N"), [1, 7], [2, 5]),
  ]));
  expect(rows).toEqual([
    { n: 1, w: "Ge1-e2, Ge2-e3", b: "a7-a6" },
    { n: 2, w: "Ge3-e4", b: "Nb8-c6" },
  ]);
});

test("a player's own piece is called by its name, never by its inner id", () => {
  expect(moveRows(game([step(w("P"), [4, 1], [4, 3]), step(b("u:abc123"), [1, 6], [1, 5])]))).toEqual([
    { n: 1, w: "e2-e4", b: "Alien b7-b6" },
  ]);
});

test("a game that starts with Black leaves White's side empty", () => {
  expect(moveRows(game([step(b("N"), [1, 7], [2, 5]), step(w("N"), [1, 0], [2, 2])]))).toEqual([
    { n: 1, w: "", b: "Nb8-c6" },
    { n: 2, w: "Nb1-c3", b: "" },
  ]);
});
