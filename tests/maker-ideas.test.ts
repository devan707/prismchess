import { expect, test } from "bun:test";
import { build, line, linesOf, problemWith, sameRules, setPart, withoutLine, type Line } from "../src/game/sentences";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { legalMovesFrom, powerMovesFrom } from "../src/game/moves";
import { movesInWords } from "../src/game/explain";
import { coreSupports } from "../src/game/ai/core";
import { IDEAS, shelfOf, withIdea, withNextMove } from "../src/components/pieces/maker/ideas";
import { addStep, asLine, dropStep, tapWay } from "../src/components/pieces/maker/steps";
import type { Color, GameState, PieceDef } from "../src/game/types";

/** Ideas that Devan described for the piece maker, played on the real rules. */
const ME = { r: 3, c: 3 };
const def = (lines: Line[]): PieceDef => ({ id: "u:t", name: "Test", glyph: "T", facesForward: true, ...build(lines, false) });
function board(lines: Line[], others: [string, Color, number, number][]): GameState {
  expect(problemWith(lines, false)).toBeNull();
  return initialStateFromDesign({
    rows: 8, cols: 8, customPieces: [def(lines)], reserves: { w: {}, b: {} },
    placements: [{ pieceId: "u:t", color: "w", ...ME }, ...others.map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }))],
  });
}
const goes = (s: GameState, at = ME) => legalMovesFrom(s, at).filter((m) => m.kind !== "handPass").map((m) => `${m.to.r},${m.to.c}`);
const play = (s: GameState, r: number, c: number, at = ME) => {
  const m = legalMovesFrom(s, at).find((x) => x.to.r === r && x.to.c === c && x.kind !== "handPass");
  expect(m).toBeDefined();
  return applyMove(s, m!);
};

test("a bishop that jumps over its own pieces is still stopped by enemies", () => {
  const s = board([line("own", { far: "any", dir: "diag", jump: "mine" })], [["P", "w", 4, 4], ["P", "b", 6, 6], ["P", "b", 4, 2]]);
  const to = goes(s);
  expect(to).toContain("5,5");
  expect(to).toContain("6,6");
  expect(to).not.toContain("7,7");
  expect(to).not.toContain("4,4");
  expect(to).toContain("4,2");
  expect(to).not.toContain("5,1");
  expect(coreSupports(s)).toBe(false);
});

test("a piece jumps like a knight and then hits diagonally from where it lands", () => {
  const s = board([{ ...line("own", { far: "L" }), id: "move-1" }, line("attack", { when: "after", dir: "diag", far: "1-1", moveIds: "move-1" })], [["P", "b", 6, 5]]);
  const landed = play(s, 5, 4);
  expect(landed.turn).toBe("w");
  const hit = play(landed, 6, 5, { r: 5, c: 4 });
  expect(hit.board[6][5]).toBeNull();
  expect(hit.board[5][4]?.id).toBe("u:t");
  expect(hit.turn).toBe("b");
});

const flames: Line[] = [
  { ...line("own", { far: "x2", dir: "fwd", jump: "yes" }), id: "move-1" },
  { ...line("own", { far: "1", dir: "side", when: "then" }), id: "move-2" },
  line("attack", { when: "after", hit: "ring", far: "1-1", whose: "both", moveIds: "move-1", order: "1" }),
  line("again", { when: "after", next: "any", moveIds: "move-1", use: "move-2", order: "2" }),
];
test("it leaps forward, bursts into flames, then jumps to the side", () => {
  const s = board(flames, [["P", "w", 4, 3], ["N", "b", 6, 4], ["R", "b", 5, 2], ["P", "w", 6, 3], ["P", "b", 7, 3]]);
  // The jump to the side is never how a turn starts.
  expect(goes(s)).toEqual(["5,3"]);
  const at = { r: 5, c: 3 };
  const burnt = play(play(s, 5, 3), 6, 4, at);
  for (const [r, c] of [[6, 4], [5, 2], [6, 3], [4, 3]]) expect(burnt.board[r][c]).toBeNull();
  expect(burnt.board[7][3]?.id).toBe("P");
  expect(burnt.board[5][3]?.id).toBe("u:t");
  expect(burnt.turn).toBe("w");
  expect(goes(burnt, at).sort()).toEqual(["5,2", "5,4"]);
  expect(play(burnt, 5, 2, at).turn).toBe("b");
});

test("with nobody around to burn, it goes straight on to the jump to the side", () => {
  const s = play(board(flames, []), 5, 3);
  expect(goes(s, { r: 5, c: 3 }).sort()).toEqual(["5,2", "5,4"]);
});

test("a burst for enemies only spares its own side, and a King", () => {
  const s = board([line("own"), line("attack", { hit: "ring", far: "1-2" })], [["P", "w", 4, 3], ["P", "b", 5, 5], ["K", "b", 4, 4], ["K", "w", 0, 0]]);
  const [m] = powerMovesFrom(s, ME);
  const after = applyMove(s, m);
  expect(after.board[5][5]).toBeNull();
  expect(after.board[4][3]?.id).toBe("P");
  expect(after.board[4][4]?.id).toBe("K");
});

test("all three are the same after saving, also without the maker's own notes", () => {
  for (const lines of [flames, [line("own", { far: "any", dir: "diag", jump: "mine" })], [line("own"), line("attack", { hit: "ring", far: "1-3", often: "3" })]]) {
    const made = def(lines), { __lines: _, ...plain } = made as PieceDef & { __lines?: unknown };
    expect(sameRules(build(linesOf(made).lines, false), made)).toBe(true);
    expect(sameRules(build(linesOf(plain).lines, false), made)).toBe(true);
    expect(linesOf(plain).lines.some((l) => l.k === "kept")).toBe(false);
    expect(movesInWords(made)?.length).toBeGreaterThan(0);
  }
});

test("an extra move needs a move that leads to it, and goes when that link goes", () => {
  expect(problemWith(flames.slice(0, 2), false)).toContain("extra move");
  expect(problemWith([flames[1]], false)).toContain("one to start with");
  expect(withoutLine(flames, 1).some((l) => l.k === "again")).toBe(false);
  expect(setPart(flames[2], "when", "turn").v.order).toBeUndefined();
});

test("every idea in the maker makes a piece the rules can play, by itself and right after a move", () => {
  for (const idea of IDEAS) for (const after of idea.then ? [undefined, "move-1"] : [undefined]) {
    const lines = withIdea([{ ...line("own", { far: "any" }), id: "move-1" }], idea, after)!;
    expect([idea.id, problemWith(lines, false)]).toEqual([idea.id, null]);
    expect(lines[1].v.moveIds).toBe(after as never);
    expect(shelfOf(lines[1])).toBe(idea.shelf);
  }
});

test("a fourth ability doesn't fit", () => {
  const three = IDEAS.slice(0, 3).reduce<Line[]>((l, i) => withIdea(l, i)!, [{ ...line("own"), id: "move-1" }]);
  expect(withIdea(three, IDEAS[3])).toBeNull();
  expect(withNextMove(three, "move-1")).toBeNull();
});

test("several things after one move happen in the order they were added", () => {
  const one = withIdea([{ ...line("own"), id: "move-1" }], IDEAS.find((x) => x.id === "burst")!, "move-1")!;
  const two = withNextMove(one, "move-1")!;
  expect(problemWith(two, false)).toBeNull();
  expect(two.filter((l) => l.v.order).map((l) => [l.k, l.v.order])).toEqual([["attack", "1"], ["again", "2"]]);
});

test("the steps of a move and its one line say the same", () => {
  const all = ["1", "2", "5", "x2", "x4", "any"].flatMap((far) => ["all", "orth", "diag", "N", "SE"].flatMap((dir) => ["no", "yes", "mine", "need", "run", "take", "hop"].map((jump) => line("own", { far, dir, jump }))));
  for (const l of all) {
    const options = build([l], false).options!;
    if (options.length !== 1) continue;
    const back = asLine({ k: "path", v: { does: l.v.does, when: l.v.when }, steps: options[0].steps });
    expect(sameRules(build([back], false), build([l], false))).toBe(true);
  }
});

test("adding a step and taking it off again leaves a move that works", () => {
  for (const l of [line("own"), line("own", { far: "3", dir: "orth" }), line("own", { far: "any", dir: "side", jump: "mine" }), line("own", { far: "L" })]) {
    const { line: more } = addStep(l);
    expect(more.steps!.length).toBe(l.v.far === "L" ? 3 : 2);
    expect(problemWith([more], false)).toBeNull();
    expect(problemWith([dropStep(more, 0)], false)).toBeNull();
    expect(problemWith([dropStep(more, more.steps!.length - 1)], false)).toBeNull();
  }
  // Up to 3 squares stays up to 3.
  expect(addStep(line("own", { far: "3", dir: "orth" })).line.steps![0]).toMatchObject({ distance: 3, each: true });
});

test("from every way, a tap on forward means only forward, and the next taps add to it", () => {
  const ahead = tapWay(line("own"), "N");
  expect(ahead.v.dir).toBe("fwd");
  expect(tapWay(tapWay(ahead, "NE"), "NW").v.dir).toBe("N,NE,NW");
  expect(tapWay(ahead, "N").v.dir).toBe("fwd");
});
