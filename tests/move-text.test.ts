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

const said = (s: GameState) => moveRows(s).map(({ n, w, b }) => ({ n, w: w.map((m) => m.said), b: b.map((m) => m.said) }));

test("a piece with two steps has both in its own turn", () => {
  const rows = said(game([
    step(w("G"), [4, 0], [4, 1]), step(w("G"), [4, 1], [4, 2]),
    step(b("P"), [0, 6], [0, 5]),
    step(w("G"), [4, 2], [4, 3]), step(w("G"), [4, 3], [4, 3], { kind: "handPass" }),
    step(b("N"), [1, 7], [2, 5]),
  ]));
  expect(rows).toEqual([
    { n: 1, w: ["White Regent e1 to e2", "White Regent e2 to e3"], b: ["Black Pawn a7 to a6"] },
    { n: 2, w: ["White Regent e3 to e4"], b: ["Black Knight b8 to c6"] },
  ]);
});

test("a player's own piece is called by its name, never by its inner id", () => {
  expect(said(game([step(w("P"), [4, 1], [4, 3]), step(b("u:abc123"), [1, 6], [1, 5])]))).toEqual([
    { n: 1, w: ["White Pawn e2 to e4"], b: ["Black Alien b7 to b6"] },
  ]);
});

test("a game that starts with Black leaves White's side empty", () => {
  expect(said(game([step(b("N"), [1, 7], [2, 5]), step(w("N"), [1, 0], [2, 2])]))).toEqual([
    { n: 1, w: [], b: ["Black Knight b8 to c6"] },
    { n: 2, w: ["White Knight b1 to c3"], b: [] },
  ]);
});
