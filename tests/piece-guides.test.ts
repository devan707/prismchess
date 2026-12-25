import { expect, test } from "bun:test";
import { legalMovesFrom } from "../src/game/moves";
import { ALL_BUILTIN_IDS, PIECE_LIBRARY, PIECE_LINES } from "../src/game/pieces";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Color } from "../src/game/types";

function board(...pieces: string[]) {
  const placements = pieces.map((p) => ({ color: p[0] as Color, pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 }));
  return initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] });
}
const at = (name: string) => ({ c: name.charCodeAt(0) - 97, r: Number(name[1]) - 1 });
const to = (from: string, dest: string, s: ReturnType<typeof board>) =>
  legalMovesFrom(s, at(from)).find((m) => m.to.r === at(dest).r && m.to.c === at(dest).c);

test("our own pieces say one short idea on a line, like players' pieces do", () => {
  for (const id of ALL_BUILTIN_IDS) {
    const lines = PIECE_LINES[id];
    expect(PIECE_LIBRARY[id].description).toBe(lines.join(" "));
    for (const l of lines) {
      expect([id, l.length <= 140, /[.]$/.test(l)]).toEqual([id, true, true]);
      expect(l).not.toMatch(/—|undefined/);
    }
    expect(new Set(lines).size).toBe(lines.length);
  }
});
test("a Barricade: who can take it, and from where", () => {
  // Black's Barricade on d5 faces down the board, so d3 is its front, d7 its back and b5 its side.
  const from: Record<string, [string, string, string]> = { R: ["d3", "b5", "d7"], Q: ["d3", "b5", "d7"], H: ["d4", "c5", "d6"], A: ["d4", "c5", "d6"], D: ["d3", "b5", "d7"], W: ["d3", "b5", "d7"], Z: ["d3", "b5", "d7"] };
  const takes = (id: string, sq: string) => !!to(sq, "d5", board("wKa1", `w${id}${sq}`, "bXd5", "bKh8"))?.captured;
  for (const [id, squares] of Object.entries(from)) expect([id, ...squares.map((s) => takes(id, s))]).toEqual([id, false, true, true]);
  expect(["c3", "b4", "c7"].map((s) => takes("N", s))).toEqual([true, true, true]);
  expect(["c4", "c6"].map((s) => takes("M", s))).toEqual([false, false]);
  for (const id of ["P", "S"]) expect(!!to("d4", "e5", board("wKa1", `w${id}d4`, "bXe5", "bKh8"))).toBe(false);
});
test("a Juggernaut: a Knight takes it from the front, a Rook doesn't, and what stops its charge", () => {
  const jugg = ["bJd5", "bJe5"];
  expect(!!to("c3", "d5", board("wKa1", "wNc3", ...jugg, "bKh8"))).toBe(true);
  expect(!!to("d3", "d5", board("wKa1", "wRd3", ...jugg, "bKh8"))).toBe(false);
  for (const [stop, open] of [["bPd4", true], ["bXd4", false], ["wNd4", false], ["bYd4", false]] as const)
    expect([stop, !!to("d2", "d4", board("wKa1", "wJd2", "wJe2", stop, "bKh8"))]).toEqual([stop, open]);
  expect(!!to("d2", "d5", board("wKa1", "wJd2", "wJe2", ...jugg, "bKh8"))).toBe(false);
});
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
