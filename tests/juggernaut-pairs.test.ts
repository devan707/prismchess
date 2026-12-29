import { expect, test } from "bun:test";
import { juggernautPairs } from "@/game/juggernautPairs";
import { otherHalf } from "@/game/juggernautPairs";
import { allLegalMoves, applyMoveToBoard } from "@/game/moves";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Board, Color, GameState, Move } from "@/game/types";

const from = (rows: string[]) => (r: number, c: number): Color | null => {
  const ch = rows[r]?.[c];
  return ch === "w" || ch === "b" ? ch : null;
};
const show = (m: Map<string, { r: number; c: number }>) =>
  Object.fromEntries([...m].map(([k, v]) => [k, `${v.r},${v.c}`]));

test("side by side halves pair in order, and never across colors", () => {
  const g = ["wwwwb.", "......", "......", "......", "......", "b.bb.."];
  expect(show(juggernautPairs(6, 6, from(g)))).toEqual({
    "0,0": "0,1", "0,1": "0,0", "0,2": "0,3", "0,3": "0,2", "5,2": "5,3", "5,3": "5,2",
  });
});

test("one above the other is no pair, on a wide board either", () => {
  expect(show(juggernautPairs(3, 6, from(["w.....", "w.....", "ww...."])))).toEqual({ "2,0": "2,1", "2,1": "2,0" });
});

test("the rules pair the halves the way the board draws them", () => {
  for (const row of ["wwwwb.", ".wwww.", "wwwwww", "bbwwbb", "w.ww..", "www..."]) {
    const pairs = juggernautPairs(1, 6, from([row]));
    for (let c = 0; c < 6; c++)
      if (row[c] !== ".") expect(otherHalf(c, 6, (i) => row[i] === row[c])).toBe(pairs.get(`0,${c}`)?.c ?? -1);
  }
});

/** White is at the bottom of the drawing. Capitals are White's pieces, j and J are halves of a Juggernaut. */
const game = (...drawn: string[]): GameState => {
  const board: Board = [...drawn].reverse().map((row) =>
    [...row].map((ch) => (ch === "." ? null : { id: ch.toUpperCase(), color: ch === ch.toUpperCase() ? "w" : "b" })),
  );
  return { board, turn: "w", history: [], registry: PIECE_LIBRARY, corpses: [], captured: { w: [], b: [] }, reserves: { w: {}, b: {} } } as unknown as GameState;
};
const draw = (b: Board) =>
  [...b].reverse().map((row) => row.map((p) => (p ? (p.color === "w" ? p.id : p.id.toLowerCase()) : ".")).join(""));
const after = (g: GameState, is: (m: Move) => boolean) => {
  const m = allLegalMoves(g, "w").find(is);
  if (!m) throw new Error("no such move");
  return draw(applyMoveToBoard(g.board, m));
};
const go = (r: number, c: number, r2: number, c2: number) => (m: Move) =>
  m.from?.r === r && m.from.c === c && m.to.r === r2 && m.to.c === c2;

test("of two Juggernauts side by side, only the one that moves goes", () => {
  const g = game("k.......", "........", "........", "........", "........", "........", "..JJJJ..", "K.......");
  const left = "..JJ....", right = "....JJ..";
  for (const [c, went, stayed] of [[2, left, right], [3, left, right], [4, right, left], [5, right, left]] as const) {
    const b = after(g, go(1, c, 3, c));
    expect([b[4], b[6]]).toEqual([went, stayed]);
  }
  expect(after(g, go(1, 5, 1, 6))[6]).toBe("..JJ.JJ.");
});

test("taking either half takes that Juggernaut and leaves the one beside it", () => {
  for (const [c, rest] of [[2, "....jj.."], [3, "....jj.."], [4, "..jj...."], [5, "..jj...."]] as const) {
    const under = [..."........"].map((_, i) => (i === c ? "R" : ".")).join("");
    // From behind, where a Juggernaut has no armor.
    const b = after(game("k.......", under, "..jjjj..", "........", "........", "........", "........", "K......."), go(6, c, 5, c));
    expect([...b[2]].map((x) => (x === "R" ? "." : x)).join("")).toBe(rest);
  }
});

test("a Dragon's breath and a Shadow Knight take the whole Juggernaut too", () => {
  // Both from behind, where it has no armor.
  for (const c of [3, 4]) {
    const row = [..."........"].map((_, i) => (i === c ? "D" : ".")).join("");
    const g = game("k.......", row, "........", "...jj...", "........", "........", "........", "K.......");
    expect(after(g, go(6, c, 4, c))).toEqual(["k.......", row, "........", "........", "........", "........", "........", "K......."]);
  }
  const e = game("k.......", "........", "E......E", "..jj....", "........", "........", "........", "K.......");
  const hit = allLegalMoves(e, "w").filter((m) => m.kind === "shadowLink" && (m.captured?.id === "J" || m.partnerCaptured?.id === "J"));
  expect(hit.length).toBeGreaterThan(0);
  for (const m of hit) expect(draw(applyMoveToBoard(e.board, m)).join("")).not.toContain("j");
});
