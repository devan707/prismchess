// Run with: bun test tests
import { describe, expect, test } from "bun:test";
import { soundsFor } from "../src/fx/catalog";
import { planMove } from "../src/fx/plan";
import { inShort, movesInWords, rulesInWords } from "../src/game/explain";
import { inCheck, legalMovesFrom, moveTargetsFrom } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import type { Color, Design, GameState, PieceDef, Square } from "../src/game/types";
import { GAME } from "./fixtures/christmas";

const [SNOWMAN, HORSE] = GAME.customPieces;
type Put = [id: string, color: Color, r: number, c: number];
const board = (put: Put[], customPieces: PieceDef[] = GAME.customPieces): Design => ({
  rows: 8,
  cols: 8,
  placements: put.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })),
  reserves: { w: {}, b: {} },
  customPieces,
});
const KINGS: Put[] = [
  ["K", "w", 0, 0],
  ["K", "b", 7, 0],
];
const at = (r: number, c: number): Square => ({ r, c });
const black = (s: GameState): GameState => ({ ...s, turn: "b" });
const shots = (s: GameState, from: Square) =>
  legalMovesFrom(s, from).filter((m) => m.kind === "archerShoot").map((m) => [m.to.r, m.to.c]);

describe("the Snowman", () => {
  test("throws at an enemy exactly 2 squares straight ahead, for both sides, over anything", () => {
    const s = initialStateFromDesign(
      board([...KINGS, ["u:snowman", "w", 3, 4], ["N", "b", 4, 4], ["u:snowman", "b", 5, 4], ["R", "b", 3, 6], ["R", "b", 1, 4]]),
    );
    expect(shots(s, at(3, 4))).toEqual([[5, 4]]);
    expect(shots(black(s), at(5, 4))).toEqual([[3, 4]]);
  });
  test("stays where it is, and the target is gone", () => {
    const s = initialStateFromDesign(board([...KINGS, ["u:snowman", "w", 3, 4], ["Q", "b", 5, 4]]));
    const hit = legalMovesFrom(s, at(3, 4)).find((m) => m.kind === "archerShoot")!;
    const next = applyMove(s, hit);
    expect(next.board[3][4]?.id).toBe("u:snowman");
    expect(next.board[5][4]).toBeNull();
    const plan = planMove(s, next)!;
    expect(plan.cues.filter((c) => !("late" in c)).map((c) => ("sheet" in c ? c.sheet : c.t))).toEqual(["ghost", "exit", "snowball", "hit-snow"]);
    expect(plan.sounds.map((x) => x.name)).toEqual(["launch-snowball", "hit-snowball", "fall"]);
  });
  test("its aim is a check", () => {
    const s = initialStateFromDesign(board([["K", "w", 0, 0], ["K", "b", 5, 4], ["u:snowman", "w", 3, 4]]));
    expect(inCheck(s, "b")).toBe(true);
  });
  test("is still a pawn: two squares at first, en passant, and a new piece at the far end", () => {
    const s = initialStateFromDesign(
      board([...KINGS, ["u:snowman", "w", 1, 4], ["u:snowman", "b", 3, 3], ["u:snowman", "w", 6, 6], ["Q", "w", 0, 5]]),
    );
    const twice = legalMovesFrom(s, at(1, 4)).find((m) => m.kind === "double")!;
    const next = applyMove(s, twice);
    expect(legalMovesFrom(next, at(3, 3)).some((m) => m.kind === "ep")).toBe(true);
    expect(legalMovesFrom(s, at(6, 6)).map((m) => m.promotion)).toContain("Q");
  });
});

test("the board shows a first step of two where a snowball could land", () => {
  const s = initialStateFromDesign(GAME);
  const mark = (from: Square, to: Square) => moveTargetsFrom(s, from).find((t) => t.square.r === to.r && t.square.c === to.c);
  expect(mark(at(1, 4), at(3, 4))).toEqual({ square: at(3, 4), kind: "ranged", walks: "move" });
  expect(mark(at(1, 4), at(2, 4))?.kind).toBe("move");
  const later = initialStateFromDesign(board([...KINGS, ["u:snowman", "w", 3, 4]]));
  expect(moveTargetsFrom(later, at(3, 4)).find((t) => t.square.r === 5)).toEqual({ square: at(5, 4), kind: "ranged" });
});

describe("the Jingle Bell Horse", () => {
  test("jumps in an L or exactly 2 squares straight, over anything", () => {
    const s = initialStateFromDesign(board([...KINGS, ["u:bell-horse", "w", 4, 4], ["P", "w", 5, 4]]));
    expect(legalMovesFrom(s, at(4, 4)).length).toBe(12);
  });
  test("jingles as it moves", () => {
    const s = initialStateFromDesign(board([...KINGS, ["u:bell-horse", "w", 4, 4]]));
    const next = applyMove(s, legalMovesFrom(s, at(4, 4))[0]);
    expect(planMove(s, next)!.sounds.map((x) => x.name)).toEqual(["jingle"]);
    expect(soundsFor(HORSE)).toContain("jingle");
  });
});

describe("the whole game", () => {
  test("starts in peace, and nothing can be taken on the first move", () => {
    const s = initialStateFromDesign(GAME);
    expect(gameStatus(s).kind).toBe("playing");
    for (const c of ["w", "b"] as const)
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < 8; k++) {
          const turn = { ...s, turn: c };
          if (s.board[r][k]?.color === c) expect(legalMovesFrom(turn, at(r, k)).some((m) => m.captured)).toBe(false);
        }
  });
  test("explains itself", () => {
    expect(inShort(SNOWMAN)).toBe("A pawn that throws snowballs");
    expect(movesInWords(SNOWMAN)!.at(-1)).toBe(
      "Instead of moving, it can throw a snowball at an enemy 2 squares away straight forward. It stays where it is, and the snowball flies over other pieces.",
    );
    expect(movesInWords(HORSE)).toEqual([
      "It jumps in an L like a Knight: 2 squares straight, then 1 to the side.",
      "It jumps exactly 2 squares in a straight line, over anything in between.",
    ]);
    const rules = rulesInWords(GAME);
    expect(rules.some((x) => x.startsWith("Snowmen that reach the far end"))).toBe(true);
    expect(rules).toContain("You can castle, as in normal chess.");
  });
});
