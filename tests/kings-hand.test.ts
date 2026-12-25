import { expect, test } from "bun:test";
import { allLegalMoves, inCheck, legalMovesFrom, moveTargetsFrom, secondStepLine } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import type { Color, GameState, PieceId } from "../src/game/types";

/** A board from pieces like "wKe1". */
function board(...pieces: string[]): GameState {
  const placements = pieces.map((p) => ({
    color: p[0] as Color,
    pieceId: p[1] as PieceId,
    c: p.charCodeAt(2) - 97,
    r: Number(p[3]) - 1,
  }));
  return initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] });
}
const at = (name: string) => ({ c: name.charCodeAt(0) - 97, r: Number(name[1]) - 1 });
const name = (s: { r: number; c: number }) => "abcdefgh"[s.c] + (s.r + 1);
const steps = (s: GameState, from: string) => [...new Set(legalMovesFrom(s, at(from)).map((m) => name(m.to)))].sort();

test("a King's Hand too far away can't move while its king is in check", () => {
  const s = board("wKe1", "wHa6", "bRe8", "bKh8");
  expect(inCheck(s, "w")).toBe(true);
  expect(steps(s, "a6")).toEqual([]);
});

test("it may start a turn that ends with the king safe, and then has to finish it", () => {
  // From c4 the file is two steps away: d3, d4 or d5 first, then onto e2 to e6.
  const s = board("wKe1", "wHc4", "bRe8", "bKh8");
  const quiet = legalMovesFrom(s, at("c4")).filter((m) => m.kind !== "handDouble");
  expect(quiet.map((m) => name(m.to)).sort()).toEqual(["d3", "d4", "d5"]);

  const half = applyMove(s, quiet.find((m) => name(m.to) === "d4")!);
  expect(half.pendingHand).toEqual(at("d4"));
  expect(steps(half, "d4")).toEqual(["e3", "e4", "e5"]); // and staying isn't among them
  // Every square that lights up can be tapped.
  const lit = moveTargetsFrom(half, at("d4")).map((t) => name(t.square)).sort();
  expect(lit).toEqual(["e3", "e4", "e5"]);

  const done = applyMove(half, legalMovesFrom(half, at("d4"))[0]);
  expect(done.turn).toBe("b");
  expect(inCheck(done, "w")).toBe(false);
});

test("a first step that already blocks the check may stay there", () => {
  const s = board("wKe1", "wHd4", "bRe8", "bKh8");
  const half = applyMove(s, legalMovesFrom(s, at("d4")).find((m) => name(m.to) === "e4")!);
  expect(legalMovesFrom(half, at("e4")).some((m) => m.kind === "handPass")).toBe(true);
  // Leaving the file again would open the check, so only squares on it are left.
  expect(steps(half, "e4")).toEqual(["e3", "e4", "e5"]);
});

test("with no check about, it moves as before", () => {
  const s = board("wKe1", "wHc4", "bRh7", "bKh8");
  const both = ["a2", "a4", "a6", "c2", "c6", "e2", "e4", "e6"]; // two steps in one tap
  expect(steps(s, "c4")).toEqual(["b3", "b4", "b5", "c3", "c5", "d3", "d4", "d5", ...both].sort());
  const half = applyMove(s, legalMovesFrom(s, at("c4")).find((m) => name(m.to) === "d4")!);
  expect(legalMovesFrom(half, at("d4"))).toHaveLength(9); // eight squares, or stay
});

test("checkmate counts when the King's Hand can't help", () => {
  const s = board("wKa1", "wHh8", "bRa8", "bRb7", "bKe8");
  expect(gameStatus(s)).toEqual({ kind: "checkmate", winner: "b" });
});

test("a game saved in the middle of a step that is no longer allowed can still go on", () => {
  const s = { ...board("wKe1", "wHa6", "bRe8", "bKh8"), pendingHand: at("a6") };
  const only = [{ from: at("a6"), to: at("a6"), piece: { id: "H", color: "w" }, kind: "handPass" }];
  expect(legalMovesFrom(s, at("a6"))).toMatchObject(only);
  expect(allLegalMoves(s)).toMatchObject(only);
});

test("after the first step, the page says what can come next", () => {
  const start = board("wKa1", "wHd4", "bKh8");
  expect(secondStepLine(start)).toBeNull();
  const half = applyMove(start, legalMovesFrom(start, at("d4")).find((m) => name(m.to) === "d5")!);
  expect(half.turn).toBe("w");
  expect(secondStepLine(half)).toBe("Step again, or tap the piece to stay");
  const stay = legalMovesFrom(half, at("d5")).find((m) => m.kind === "handPass")!;
  expect(secondStepLine(applyMove(half, stay))).toBeNull();
});
