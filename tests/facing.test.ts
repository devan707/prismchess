import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { isChoice, moveFor } from "../src/game/choose";
import { legalMovesFrom, moveTargetsFrom, powerMovesFrom, rotationsFrom, TURN } from "../src/game/moves";
import { abilitiesOf, knownPower } from "../src/game/powers";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Design, GameState, PieceDef } from "../src/game/types";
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

// ── Pieces that turn ───────────────────────────────────────────────────────

const game = (def: Partial<PieceDef>, put: [string, "w" | "b", number, number][]) => initialStateFromDesign({
  rows: 7, cols: 7, reserves: { w: {}, b: {} }, customPieces: [{ id: "u:t", name: "Tank", glyph: "T", facesForward: true, options: [step("N")].map((o) => ({ ...o, kind: "move-or-capture" as const })), ...def }],
  placements: [["K", "w", 0, 0], ["K", "b", 6, 6], ...put].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number]),
});
const play = (s: GameState, from: [number, number], to: [number, number], power?: number) => {
  const m = moveFor(s, { r: from[0], c: from[1] }, { r: to[0], c: to[1] }, power);
  if (!m || isChoice(m)) throw new Error("no such move");
  return applyMove(s, m);
};
const goes = (s: GameState, r: number, c: number) => moveTargetsFrom(s, { r, c }).map((t) => [t.square.r, t.square.c]);

test("turning is a move, and forward is the way it faces from then on", () => {
  let s = play(game({ faces: { how: "turn" } }, [["u:t", "w", 3, 3]]), [3, 3], [3, 4], TURN);
  expect(s.turn).toBe("b");
  expect(moveLine(s, s.history[0]).said).toBe("White Tank d4 turns to face right");
  s = play(s, [6, 6], [6, 5]);
  expect(goes(s, 3, 3)).toEqual([[3, 4]]);
});
test("a quarter at a time is to the left or the right of where it faces now", () => {
  const s = game({ faces: { how: "turn", by: 2 } }, [["u:t", "w", 3, 3]]);
  expect(rotationsFrom(s, { r: 3, c: 3 }).map((m) => m.face)).toEqual([2, 6]);
});
test("after it moves, it can turn in the same turn, or not", () => {
  const s = play(game({ faces: { how: "turn", after: true } }, [["u:t", "w", 3, 3]]), [3, 3], [4, 3]);
  expect([s.turn, s.pendingUse]).toEqual(["w", TURN]);
  expect(play(s, [4, 3], [4, 3]).turn).toBe("b");
  const turned = play(s, [4, 3], [3, 3], TURN);
  expect([turned.turn, turned.board[4][3]?.face]).toEqual(["b", 4]);
});
test("it faces the way it last moved, and what it turns into faces the other side", () => {
  const def: Partial<PieceDef> = { faces: { how: "moved" }, options: [{ steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: 1, jumps: false, captures: true }], kind: "move-or-capture", condition: "none" }] };
  expect(play(game(def, [["u:t", "w", 3, 3]]), [3, 3], [3, 2]).board[3][2]?.face).toBe(6);
  expect(play(game(def, [["u:t", "w", 3, 3]]), [3, 3], [4, 3]).board[4][3]).toEqual({ id: "u:t", color: "w" });
});
test("armor in front turns along with the piece", () => {
  const front = { does: "boost" as const, reach: "next" as const, every: 1, whose: "self" as const, gain: "front" as const };
  const s = game({ faces: { how: "turn" }, abilities: [front] }, [["u:t", "w", 3, 3], ["R", "b", 3, 6], ["R", "b", 5, 3]]);
  const taken = (x: GameState) => [[3, 6], [5, 3]].map(([r, c]) => goes({ ...x, turn: "b" }, r, c).some(([a, b]) => a === 3 && b === 3));
  expect(taken(s)).toEqual([true, false]);
  expect(taken(play(s, [3, 3], [3, 4], TURN))).toEqual([false, true]);
});
test("a Black piece has its left and right where Black sees them", () => {
  const dash = (dir: "E"): Partial<PieceDef> => ({ abilities: [{ does: "fire", reach: "line", every: 3, dir, hits: "one", min: 1, max: 1 }] });
  const s = { ...game(dash("E"), [["u:t", "b", 3, 3], ["R", "w", 3, 2], ["R", "w", 3, 4]]), turn: "b" as const };
  const at = (x: GameState) => powerMovesFrom({ ...x, board: x.board.map((row) => row.map((p) => (p?.id === "u:t" ? { id: p.id, color: p.color } : p))) }, { r: 3, c: 3 }).map((m) => [m.to.r, m.to.c]);
  expect(at(s)).toEqual([[3, 2]]);
});
test("armor on some sides leaves the others open, and one side always is", () => {
  const armor = (sides: string) => ({ does: "boost" as const, reach: "next" as const, every: 1, whose: "self" as const, gain: "front" as const, sides });
  const s = game({ abilities: [armor("R,B,L")] }, [["u:t", "w", 3, 3], ["R", "b", 3, 6], ["R", "b", 3, 1], ["R", "b", 5, 3], ["R", "b", 1, 3]]);
  const by = (x: GameState) => [[3, 6], [3, 1], [5, 3], [1, 3]].map(([r, c]) => goes({ ...x, turn: "b" }, r, c).some(([a, b]) => a === 3 && b === 3));
  expect(by(s)).toEqual([false, false, true, false]);
  expect(abilitiesOf(s.registry["u:t"])[0].sides).toBe("R,B,L");
  expect(knownPower(armor("F,R,B,L"))).toBeUndefined();
});
