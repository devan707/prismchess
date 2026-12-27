import { expect, test } from "bun:test";
import { allLegalMoves, inCheck, legalMovesFrom, prismForbids } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import type { Color } from "../src/game/types";

function board(...pieces: string[]) {
  const placements = pieces.map((p) => ({ color: p[0] as Color, pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 }));
  return initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] });
}
const at = (name: string) => ({ c: name.charCodeAt(0) - 97, r: Number(name[1]) - 1 });
const goes = (s: ReturnType<typeof board>, from: string, to: string) =>
  legalMovesFrom(s, at(from)).some((m) => m.to.r === at(to).r && m.to.c === at(to).c);

test("a piece can't step where the Prism would turn it on its own king", () => {
  // On e4 the Queen would change sides and look straight down at e1.
  const s = board("wKe1", "wQh4", "wYe5", "bKa8");
  expect(goes(s, "h4", "e4")).toBe(false);
  expect(prismForbids(s, at("h4"), at("e4"))).toBe(true);
  // It may still go near the Prism where that does no harm.
  expect(goes(s, "h4", "f4")).toBe(true);
  expect(prismForbids(s, at("h4"), at("f4"))).toBe(false);
});

test("a king can't step into the line of a piece the Prism is about to change", () => {
  const s = board("wKe1", "wRd4", "wYe5", "bKa8");
  expect(goes(s, "e1", "d1")).toBe(false);
  expect(goes(s, "e1", "f1")).toBe(true);
});

test("no way out of check but one the Prism spoils is checkmate", () => {
  // Only the Rook can block on a4 and a4 is next to the Prism, so it would turn on its king.
  const s = board("wKa1", "wPb1", "wPb2", "wRd4", "wYb5", "bRa5", "bKh8");
  expect(inCheck(s, "w")).toBe(true);
  expect(allLegalMoves(s)).toEqual([]);
  expect(gameStatus(s).kind).toBe("checkmate");
});

test("a two-step piece needs an end to its turn that keeps the king safe", () => {
  // From d3 the Hand could stay on d4 or go on; staying on d4 turns it.
  const s = board("wKc3", "wHe2", "wYe5", "bKa8");
  for (const m of legalMovesFrom(s, at("e2"))) {
    const half = applyMove(s, m);
    const ends = half.turn === "w" ? allLegalMoves(half).map((x) => applyMove(half, x)) : [half];
    expect(ends.length).toBeGreaterThan(0);
    for (const e of ends) expect(inCheck(e, "w")).toBe(false);
  }
});

test("a king the Prism shields can't be taken through it", () => {
  // The Queen's way to e1 crosses the rainbow, so it isn't check and she can't take him.
  const s = applyMove(board("wKe1", "wPa2", "wYd4", "bQe8", "bKa8"), legalMovesFrom(board("wKe1", "wPa2", "wYd4", "bQe8", "bKa8"), at("a2"))[0]);
  expect(inCheck(s, "w")).toBe(false);
  expect(goes(s, "e8", "e1")).toBe(false);
});
