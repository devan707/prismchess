import { expect, test } from "bun:test";
import { lastMoves } from "../src/components/chess/moveText";
import { initialStateFromDesign, applyMove } from "../src/game/rules";
import { allLegalMoves } from "../src/game/moves";
import { standardDesign } from "../src/game/standard";
import { squareName } from "../src/game/board";

test("the line on the game screen has the last two moves, newest last", () => {
  let s = initialStateFromDesign(standardDesign());
  expect(lastMoves(s)).toEqual([]);
  for (const [from, to] of [["e2", "e4"], ["d7", "d5"], ["e4", "d5"]]) {
    s = applyMove(s, allLegalMoves(s).find((m) => m.from && squareName(m.from) === from && squareName(m.to) === to)!);
  }
  expect(lastMoves(s).map((m) => [m.did, m.from, m.to, ...m.others.map((p) => p.color + p.id)])).toEqual([["go", "d7", "d5"], ["take", "e4", "d5", "bP"]]);
  expect(lastMoves(s).map((m) => m.said)).toEqual(["Black Pawn d7 to d5", "White Pawn e4 takes Pawn on d5"]);
});
