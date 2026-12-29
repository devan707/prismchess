/**
 * What only our own pieces could do before, now in a player's own piece: the same as ours on the same board.
 */
import { expect, test } from "bun:test";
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
