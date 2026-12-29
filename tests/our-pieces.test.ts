/**
 * What only our own pieces could do before, now in a player's own piece: the same as ours on the same board.
 */
import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { planMove } from "../src/fx/plan";
import { isChoice, moveFor } from "../src/game/choose";
import { allLegalMoves, powerMovesFrom } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { build, line } from "../src/game/sentences";
import { pieceLines } from "../src/game/explain";
import type { Design, GameState, PieceDef } from "../src/game/types";
import type { Line } from "../src/game/sentences";

const made = (id: string, lines: Line[], structure = false): PieceDef => {
  const { __lines: _l, __rangedSource: _r, ...rules } = build(lines, structure) as ReturnType<typeof build> & { __lines?: unknown; __rangedSource?: unknown };
  return { id, name: id.slice(2), glyph: "o", description: "", ...rules } as PieceDef;
};
const game = (put: [string, "w" | "b", number, number][], defs: PieceDef[] = [], more: Partial<Design> = {}): GameState => initialStateFromDesign({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: defs, placements: put.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })), ...more,
} as Design);

test("a portal trades places with your own King, out of check too, and never with theirs", () => {
  const gate = (kings: boolean) => made("u:Gate", [line("carry", { who: "both", far: "anywhere", often: "1", ...(kings ? { kings: "yes" } : {}) }), line("stand", { from: "on" }), line("fall", { how: "any" })], true);
  for (const kings of [false, true]) {
    const s = game([["K", "w", 0, 0], ["u:Gate", "w", 5, 5], ["K", "b", 7, 7], ["R", "b", 0, 7], ["P", "w", 3, 3], ["N", "b", 6, 2]], [gate(kings)]);
    const to = powerMovesFrom(s, { r: 5, c: 5 }, 0).map((m) => `${m.to.r}${m.to.c}`).sort();
    // The rook gives check along the first row, so only what ends it is left: the rook going to the gate's square, or the King.
    expect(to).toEqual(kings ? ["00", "07"] : ["07"]);
    if (!kings) continue;
    const after = applyMove(s, powerMovesFrom(s, { r: 5, c: 5 }, 0).find((m) => m.to.c === 0)!);
    expect([after.board[5][5]?.id, after.board[0][0]?.id]).toEqual(["K", "u:Gate"]);
  }
  expect(pieceLines(gate(true))!.join(" ")).toContain("Its own King can trade places too.");
});
test("a wall that goes right in front of your own pieces goes where a Barricade does", () => {
  const wall = made("u:Wall", [line("block"), line("stand", { n: "2", spot: "front" }), line("fall")], true);
  expect(wall).toMatchObject({ defaultReserve: 2, inFront: true });
  const put: [string, "w" | "b", number, number][] = [["K", "w", 0, 4], ["K", "b", 7, 4], ["P", "w", 1, 0], ["N", "w", 3, 3], ["R", "b", 5, 5], ["P", "b", 4, 3]];
  const drops = (id: string) => allLegalMoves(game(put, [wall], { reserves: { w: { [id]: 1 }, b: {} } } as Partial<Design>)).filter((m) => m.kind === "drop").map((m) => `${m.to.r}${m.to.c}`).sort();
  expect(drops("u:Wall")).toEqual(drops("X"));
  expect(drops("u:Wall")).toEqual(["14", "20"]);
  expect(pieceLines(wall)!.join(" ")).toContain("right in front of one of your own pieces");
});

test("magic on all of them at once is one move, whichever of them is tapped", () => {
  const witch = made("u:Witch", [line("own", { far: "1" }), line("magic", { does: "freeze", far: "next", often: "0", many: "all" })]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ["u:Witch", "w", 3, 3], ["N", "b", 4, 4], ["R", "b", 4, 2], ["P", "b", 2, 3], ["Q", "b", 6, 3], ["B", "w", 3, 4]], [witch]);
  const moves = powerMovesFrom(s, { r: 3, c: 3 }, 0);
  expect(moves.length).toBe(1);
  for (const to of [{ r: 4, c: 4 }, { r: 4, c: 2 }, { r: 2, c: 3 }]) {
    const m = moveFor(s, { r: 3, c: 3 }, to, 0);
    if (!m || isChoice(m)) throw new Error("no move");
    const after = applyMove(s, m), frozen = after.board.flatMap((row) => row.flatMap((p) => (p?.frozen ? [p.id] : []))).sort();
    expect(frozen).toEqual(["N", "P", "R"]);
    expect(moveLine(after, after.history[0]).said).toBe("White Witch d4 freezes Pawn on d3, Rook on c5 and Knight on e5");
    expect(planMove(s, after)!.cues.length).toBeGreaterThan(2);
  }
  expect(moveFor(s, { r: 3, c: 3 }, { r: 6, c: 3 }, 0)).toBeNull();
  expect(pieceLines(witch)!.join(" ")).toContain("it can freeze every enemy next to it.");
});
test("a shield on everyone in reach is on the piece itself too", () => {
  const monk = made("u:Monk", [line("own", { far: "1" }), line("magic", { does: "shield", far: "next", often: "3", many: "all" })]);
  const s = game([["K", "w", 0, 0], ["K", "b", 7, 7], ["u:Monk", "w", 3, 3], ["N", "w", 4, 4], ["R", "b", 4, 2], ["P", "w", 1, 7]], [monk]);
  s.board[3][3] = { ...s.board[3][3]!, wait: 0 };
  const after = applyMove(s, powerMovesFrom(s, { r: 3, c: 3 }, 0)[0]);
  expect(after.board.flatMap((row) => row.flatMap((p) => (p?.shield ? [p.id] : []))).sort()).toEqual(["N", "u:Monk"]);
  expect(moveLine(after, after.history[0]).said).toBe("White Monk d4 shields itself and Knight on e5");
});
