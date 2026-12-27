import { expect, test } from "bun:test";
import { moveTargetsFrom } from "../src/game/moves";
import { initialStateFromDesign } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";
import type { Color, Design, PieceId } from "../src/game/types";

type Put = [id: PieceId, color: Color, r: number, c: number];
const position = (design: Design, put: Put[]) =>
  initialStateFromDesign({
    ...design,
    placements: put.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })),
  });
const dots = (put: Put[], king: { r: number; c: number }) =>
  moveTargetsFrom(position(standardDesign(), put), king)
    .filter((t) => t.kind === "castle")
    .map((t) => [t.square.r, t.square.c])
    .sort();
const BLACK: Put = ["K", "b", 7, 4];

test("a king that can castle shows it two squares over, on both sides", () => {
  const put: Put[] = [["K", "w", 0, 4], ["R", "w", 0, 0], ["R", "w", 0, 7], BLACK];
  expect(dots(put, { r: 0, c: 4 })).toEqual([
    [0, 2],
    [0, 6],
  ]);
});

test("not with a piece in the way, and not through an attacked square", () => {
  const king: Put = ["K", "w", 0, 4];
  expect(dots([king, ["R", "w", 0, 7], ["B", "w", 0, 5], BLACK], { r: 0, c: 4 })).toEqual([]);
  expect(dots([king, ["R", "w", 0, 7], ["R", "b", 5, 5], BLACK], { r: 0, c: 4 })).toEqual([]);
});

test("the king's jump past a Juggernaut shows too, three squares over", () => {
  const put: Put[] = [["K", "w", 0, 4], ["J", "w", 0, 6], ["J", "w", 0, 7], BLACK];
  expect(dots(put, { r: 0, c: 4 })).toEqual([[0, 7]]);
});
