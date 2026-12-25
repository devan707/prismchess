import { expect, test } from "bun:test";
import { legalMovesFrom } from "../src/game/moves";
import { ALL_BUILTIN_IDS, PIECE_LIBRARY } from "../src/game/pieces";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Color } from "../src/game/types";

function board(...pieces: string[]) {
  const placements = pieces.map((p) => ({ color: p[0] as Color, pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 }));
  return initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] });
}
const at = (name: string) => ({ c: name.charCodeAt(0) - 97, r: Number(name[1]) - 1 });
const to = (from: string, dest: string, s: ReturnType<typeof board>) =>
  legalMovesFrom(s, at(from)).find((m) => m.to.r === at(dest).r && m.to.c === at(dest).c);

test("guides are in plain words", () => {
  for (const id of ALL_BUILTIN_IDS) expect(PIECE_LIBRARY[id].description ?? "").not.toMatch(/[≤≥°—↑↗]|\b[A-Z]{3,}\b/);
});

// What the old guides had wrong.
test("a Necromancer takes a piece diagonally next to it", () => {
  expect(to("d4", "e5", board("wKa1", "wMd4", "bPe5", "bKh8"))?.captured?.id).toBe("P");
});
test("twins move as in a mirror, and are gone together", () => {
  const s = board("wKa1", "wVb4", "wVg4", "bRb7", "bKh8");
  const slide = to("b4", "c4", s)!;
  expect(slide.partnerTo).toEqual(at("f4"));
  const after = applyMove(applyMove(s, to("a1", "a2", s)!), to("b7", "b4", applyMove(s, to("a1", "a2", s)!))!);
  expect(after.board[3].filter((p) => p?.id === "V")).toEqual([]);
});
test("a Prism leaves a Wizard's side alone, and changes a Knight's", () => {
  for (const [id, side] of [["W", "w"], ["N", "b"]]) {
    const s = board("wKa1", `w${id}d4`, "wYd5", "bKh8");
    expect(applyMove(s, to("a1", "a2", s)!).board[3][3]?.color).toBe(side as Color);
  }
});
