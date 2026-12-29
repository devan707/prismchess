import { expect, test } from "bun:test";
import { legalMovesFrom } from "../src/game/moves";
import { initialStateFromDesign } from "../src/game/rules";
import type { Design, PieceDef } from "../src/game/types";
import type { MoveOption } from "../src/game/customMovement";

const step = (dir: "N" | "NE"): MoveOption => ({
  steps: [{ direction: { kind: "absolute", dir }, distance: 1, jumps: false, captures: true }],
  kind: "move-only", condition: "none",
});
const moves = (dir: "N" | "NE", color: "w" | "b", facesForward?: true, cols = 6) => {
  const piece: PieceDef = { id: "u:f", name: "F", glyph: "F", options: [step(dir)], facesForward };
  const design: Design = {
    rows: 6, cols, reserves: { w: {}, b: {} }, customPieces: [piece],
    placements: [
      { r: 0, c: 0, pieceId: "K", color: "w" }, { r: 5, c: cols - 1, pieceId: "K", color: "b" },
      { r: 2, c: 2, pieceId: "u:f", color },
    ],
  };
  return legalMovesFrom({ ...initialStateFromDesign(design), turn: color }, { r: 2, c: 2 }).map((m) => [m.to.r, m.to.c]);
};

test("up in the piece builder means toward the opponent, for both sides", () => {
  expect(moves("N", "w", true)).toEqual([[3, 2]]);
  expect(moves("N", "b", true)).toEqual([[1, 2]]);
});
test("right in the piece builder is the player's own right", () => {
  expect(moves("NE", "w", true)).toEqual([[3, 3]]);
  expect(moves("NE", "b", true)).toEqual([[1, 1]]);
});
test("on a board wider than it is deep, forward is still up the board", () => {
  expect(moves("N", "w", true, 9)).toEqual([[3, 2]]);
  expect(moves("N", "b", true, 9)).toEqual([[1, 2]]);
});
test("pieces saved before 1.2 keep moving the way they did", () => {
  expect(moves("N", "w")).toEqual([[1, 2]]);
  expect(moves("N", "b")).toEqual([[1, 2]]);
});
