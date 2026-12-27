import { expect, test } from "bun:test";
import { lastMoves, moveRows } from "../src/components/chess/moveText";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { ALL_BUILTIN_IDS, PIECE_LIBRARY, PIECE_LINES } from "../src/game/pieces";
import { applyMove, gameStatus, initialStateFromDesign, replayMoves } from "../src/game/rules";
import { refereeMove } from "../src/lib/match-rules";
import type { Color, Move } from "../src/game/types";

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
  const from: Record<string, [string, string, string]> = { R: ["d3", "b5", "d7"], Q: ["d3", "b5", "d7"], H: ["d4", "c5", "d6"], D: ["d3", "b5", "d7"], W: ["d3", "b5", "d7"], Z: ["d3", "b5", "d7"] };
  const takes = (id: string, sq: string) => !!to(sq, "d5", board("wKa1", `w${id}${sq}`, "bXd5", "bKh8"))?.captured;
  for (const [id, squares] of Object.entries(from)) expect([id, ...squares.map((s) => takes(id, s))]).toEqual([id, false, true, true]);
  expect(["c3", "b4", "c7"].map((s) => takes("N", s))).toEqual([true, true, true]);
  expect(["c4", "c6"].map((s) => takes("M", s))).toEqual([false, false]);
  // An Archer can't from any side, up close or with an arrow. It still takes other pieces there.
  for (const sq of ["d4", "c4", "c5", "c6", "d6", "e6", "b3", "f3", "b7", "f7", "a2", "g8"]) {
    expect([sq, takes("A", sq)]).toEqual([sq, false]);
    if (sq !== "g8") expect([sq, !!to(sq, "d5", board("wKa1", `wA${sq}`, "bNd5", "bKh8"))?.captured]).toEqual([sq, true]);
  }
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
test("a game where an Archer took a Barricade, before that was stopped, still opens and plays on", () => {
  const start = board("wKa1", "wAb3", "wAa8", "wPh2", "bXd5", "bXb8", "bKh8", "bPh7");
  const archer = { id: "A", color: "w" as const }, wall = { id: "X", color: "b" as const };
  // As such moves were saved: by arrow, then up close.
  const old: Move[] = [
    { from: at("b3"), to: at("d5"), piece: archer, captured: wall, kind: "archerShoot" },
    { from: at("h7"), to: at("h6"), piece: { id: "P", color: "b" }, captured: null },
    { from: at("a8"), to: at("b8"), piece: archer, captured: wall, kind: "normal" },
  ];
  const s = replayMoves(old, start);
  expect(s.captured.w.map((p) => p.id)).toEqual(["X", "X"]);
  expect([s.board[4][3], s.board[7][1]?.id, s.board[2][1]?.id]).toEqual([null, "A", "A"]);
  expect(gameStatus(s).kind).toBe("playing");
  expect(allLegalMoves(s).length).toBeGreaterThan(0);
  expect(lastMoves(s).map((l) => l.did)).toEqual(["go", "take"]);
  // The same goes for an online game, where the server plays the moves again to check the next one.
  const design = { rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [], placements: [["w", "K", "a1"], ["w", "A", "b3"], ["w", "A", "a8"], ["b", "X", "d5"], ["b", "X", "b8"], ["b", "K", "h8"], ["b", "P", "h7"]].map(([color, pieceId, n]) => ({ color: color as Color, pieceId, ...at(n) })) };
  const next: Move = { from: at("h6"), to: at("h5"), piece: { id: "P", color: "b" }, captured: null };
  expect(refereeMove(design, old, next, "b").ok).toBe(true);
  expect(refereeMove(design, [], old[0], "w").ok).toBe(false);
  expect(moveRows(s)[0].w[0].said).toBe("White Archer b3 shoots Barricade on d5");
});
