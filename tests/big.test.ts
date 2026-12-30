/**
 * Pieces on two squares or four. What's expected here is worked out by hand from the rules, because the
 * rules and the computer opponent share the part that says where such a piece can go (src/game/big.ts),
 * so the games they play against each other can't show a mistake in it.
 */
import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { isChoice, moveFor } from "../src/game/choose";
import type { MoveOption } from "../src/game/customMovement";
import { allLegalMoves, legalMovesFrom, markFor, marksFrom, powerMovesFrom, rotationsFrom, TURN } from "../src/game/moves";
import type { Power } from "../src/game/powers";
import { reachOf } from "../src/components/pieces/reach";
import { Thinker, levelFor } from "../src/game/ai/think";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { Design, GameState, PieceDef, Square } from "../src/game/types";

type Dir = Extract<MoveOption["steps"][number]["direction"], { kind: "absolute" }>["dir"];
const way = (dir: Dir, distance: number | "unlimited" = 1, more: Partial<MoveOption> = {}): MoveOption =>
  ({ steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true }], kind: "move-or-capture", condition: "none", ...more });
/** Kings in two corners of 8 by 8, and whatever else, where a big piece is put by all its squares. */
const game = (def: Partial<PieceDef>, put: [string, "w" | "b", ...[number, number][]][], turn: "w" | "b" = "w"): GameState => ({
  ...initialStateFromDesign({
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [{ id: "u:big", name: "Truck", glyph: "T", facesForward: true, options: [way("any-orth")], ...def }],
    placements: [["K", "w", [0, 0]], ["K", "b", [7, 7]], ...put].flatMap(([pieceId, color, ...at]) => (at as [number, number][]).map(([r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number])),
  }), turn,
});
const at = (qs: Square[]) => qs.map((q) => `${q.r}${q.c}`).sort().join(" ");
/** Every square it covers, by the board. */
const where = (s: GameState, id = "u:big") => at(s.board.flatMap((row, r) => row.flatMap((p, c) => (p?.id === id ? [{ r, c }] : []))));
/** Where all of it can stand after a move, tapped on this square. */
const stands = (s: GameState, r: number, c: number) => legalMovesFrom(s, { r, c }).filter((m) => m.kind !== "rotate").map((m) => at(m.cells ?? [m.to])).sort();
const play = (s: GameState, from: [number, number], to: [number, number], power?: number) => {
  const m = moveFor(s, { r: from[0], c: from[1] }, { r: to[0], c: to[1] }, power);
  if (!m || isChoice(m)) throw new Error(`no move from ${from} to ${to}`);
  return applyMove(s, m);
};
const goes = (s: GameState, from: [number, number], to: [number, number]) => legalMovesFrom(s, { r: from[0], c: from[1] }).some((m) => m.to.r === to[0] && m.to.c === to[1]);
const WIDE: [number, number][] = [[3, 3], [3, 4]], LONG: [number, number][] = [[3, 3], [4, 3]], FOUR: [number, number][] = [[3, 3], [3, 4], [4, 3], [4, 4]];

test("all of it goes together, whichever square is tapped", () => {
  const s = game({ size: "wide" }, [["u:big", "w", ...WIDE]]);
  expect(stands(s, 3, 3)).toEqual(["23 24", "32 33", "34 35", "43 44"]);
  expect(stands(s, 3, 4)).toEqual(["23 24", "32 33", "34 35", "43 44"]);
  expect(where(play(s, [3, 3], [3, 4]))).toBe("34 35");
  expect(where(play(s, [3, 4], [4, 4]))).toBe("43 44");
  expect(stands(game({ size: "square" }, [["u:big", "w", ...FOUR]]), 4, 4)).toEqual(["23 24 33 34", "32 33 42 43", "34 35 44 45", "43 44 53 54"]);
});
test("it stays on the board, and stops at its own pieces", () => {
  const s = game({ size: "wide" }, [["u:big", "w", [0, 6], [0, 7]], ["P", "w", [1, 7]]]);
  expect(stands(s, 0, 6)).toEqual(["05 06"]);
});
test("going far, it stops at the first enemy that any part of it meets", () => {
  const s = game({ size: "wide", options: [way("N", "unlimited")] }, [["u:big", "w", [1, 3], [1, 4]], ["N", "b", [4, 4]], ["R", "b", [6, 3]]]);
  expect(stands(s, 1, 3)).toEqual(["23 24", "33 34", "43 44"]);
  const after = play(s, [1, 3], [4, 3]);
  expect(after.history[0].captured?.id).toBe("N");
  expect(after.history[0].epCapture).toEqual({ r: 4, c: 4 });
  expect(after.captured.w.map((p) => p.id)).toEqual(["N"]);
});
test("it takes everything it lands on, and says so", () => {
  const s = game({ size: "square" }, [["u:big", "w", ...FOUR], ["N", "b", [5, 3]], ["B", "b", [5, 4]]]);
  const after = play(s, [4, 3], [5, 3]);
  expect(after.captured.w.map((p) => p.id).sort()).toEqual(["B", "N"]);
  expect(moveLine(after, after.history[0]).said).toBe("White Truck d5 takes Knight and Bishop, to d6");
});
test("a way that only moves needs all of it free, and one that only takes needs somebody", () => {
  const near = [["N", "b", [4, 4]]] as [string, "b", [number, number]][];
  const s = (kind: MoveOption["kind"]) => game({ size: "wide", options: [way("any-orth", 1, { kind })] }, [["u:big", "w", ...WIDE], ...near]);
  expect(stands(s("move-only"), 3, 3)).toEqual(["23 24", "32 33", "34 35"]);
  expect(stands(s("capture-only"), 3, 3)).toEqual(["43 44"]);
});
test("taking either half takes all of it, once", () => {
  for (const c of [3, 4]) {
    const s = game({ size: "wide" }, [["u:big", "w", ...WIDE], ["R", "b", [6, c]]], "b"), after = play(s, [6, c], [3, c]);
    expect(where(after)).toBe("");
    expect(after.captured.b).toHaveLength(1);
    expect(after.corpses?.length ?? 2).toBe(2);
  }
});
test("a knight's jump goes over what's in between", () => {
  const jump: MoveOption = { steps: [{ direction: { kind: "absolute", dir: "N" }, distance: 2, jumps: true, captures: true }], kind: "move-or-capture", condition: "none" };
  expect(stands(game({ size: "wide", options: [jump] }, [["u:big", "w", ...WIDE], ["P", "w", [4, 3]]]), 3, 3)).toEqual(["53 54"]);
});

// ── Trains ─────────────────────────────────────────────────────────────────

const train: Partial<PieceDef> = { size: "long", faces: { how: "moved" }, options: [way("any-orth", 3)] };
test("two in a line that face the way they move follow each other round corners", () => {
  let s = game(train, [["u:big", "w", ...LONG]]);
  expect(stands(s, 3, 3)).toEqual(["03 13", "13 23", "23 33", "40 41", "41 42", "42 43", "43 44", "43 53", "44 45", "45 46", "53 63", "63 73"]);
  // The front end goes right first, and the back one follows it.
  s = play(s, [4, 3], [4, 6]);
  expect(where(s)).toBe("45 46");
  expect(s.board[4][5]?.face).toBe(2);
  s = play(play(s, [7, 7], [6, 7]), [4, 6], [5, 6]);
  expect(where(s)).toBe("46 56");
  expect(s.board[5][6]?.face).toBeUndefined();
});
test("a train goes back with its back end first", () => {
  const s = play(game(train, [["u:big", "w", ...LONG]]), [3, 3], [2, 3]);
  expect([where(s), s.board[2][3]?.face]).toEqual(["23 33", 4]);
});
test("nothing beside its way is in the way of a train", () => {
  const s = game(train, [["u:big", "w", ...LONG], ["P", "w", [3, 4]], ["P", "w", [5, 3]], ["N", "b", [4, 5]]]);
  expect(stands(s, 3, 3)).toEqual(["03 13", "13 23", "23 33", "40 41", "41 42", "42 43", "43 44", "44 45"]);
});
test("a path round a corner is gone along square by square", () => {
  const bend: MoveOption = { steps: [{ direction: { kind: "absolute", dir: "N" }, distance: 2, jumps: false, captures: true }, { direction: { kind: "relative", rel: "perp-cw" }, distance: 1, jumps: false, captures: true }] as MoveOption["steps"], kind: "move-or-capture", condition: "none" };
  const s = game({ ...train, options: [bend] }, [["u:big", "w", ...LONG]]);
  expect(stands(s, 3, 3)).toEqual(["63 64"]);
  expect(play(s, [4, 3], [6, 4]).board[6][4]?.face).toBe(2);
  expect(stands(game({ ...train, options: [bend] }, [["u:big", "w", ...LONG], ["P", "w", [5, 3]]]), 3, 3)).toEqual([]);
});

// ── Turning ────────────────────────────────────────────────────────────────

const turns = (s: GameState, r: number, c: number) => rotationsFrom(s, { r, c }).map((m) => `${at(m.cells ?? [m.to])} ${m.face}`).sort();
test("a pair swings a quarter round the half that's tapped, where there's room", () => {
  const def: Partial<PieceDef> = { size: "long", faces: { how: "turn", by: 2 } };
  const s = game(def, [["u:big", "w", ...LONG]]);
  // Facing up, the front half is on 43. Round the back one it goes to the side it turns to.
  expect(turns(s, 3, 3)).toEqual(["32 33 6", "33 34 2"]);
  // Round the front one, the back half goes to the other side.
  expect(turns(s, 4, 3)).toEqual(["42 43 2", "43 44 6"]);
  expect(turns(game(def, [["u:big", "w", ...LONG], ["P", "b", [3, 4]]]), 3, 3)).toEqual(["32 33 6"]);
  expect(turns(game({ size: "long", faces: { how: "turn" } }, [["u:big", "w", ...LONG]]), 3, 3)).toEqual(["32 33 6", "33 34 2", "33 43 4"]);
});
test("four squares turn where they are, by an eighth too", () => {
  const s = game({ size: "square", faces: { how: "turn", by: 1 }, options: [way("N")] }, [["u:big", "w", ...FOUR]]);
  expect(turns(s, 3, 3)).toEqual(["33 34 43 44 1", "33 34 43 44 7"]);
  const m = rotationsFrom(s, { r: 3, c: 3 }).find((x) => x.face === 1)!;
  const next = applyMove(applyMove(s, m), allLegalMoves(applyMove(s, m)).find((x) => x.piece.id === "K")!);
  expect(stands(next, 3, 3)).toEqual(["44 45 54 55"]);
});
test("tapping a half and then where its other half goes swings it", () => {
  const s = game({ size: "long", faces: { how: "turn" } }, [["u:big", "w", ...LONG]]);
  expect(where(play(s, [3, 3], [3, 4], TURN))).toBe("33 34");
  expect(where(play(s, [4, 3], [4, 4], TURN))).toBe("42 43");
});

// ── Sides, shots and what's beside it ──────────────────────────────────────

const armor = (sides?: Power["sides"]): Power => ({ does: "boost", reach: "next", every: 1, whose: "self", gain: "front", ...(sides ? { sides } : {}) });
test("armor in front covers all of its front, and only what's ahead of all of it", () => {
  const s = game({ size: "square", abilities: [armor()] }, [["u:big", "w", ...FOUR], ["R", "b", [6, 3]], ["R", "b", [6, 4]], ["R", "b", [4, 6]], ["B", "b", [6, 6]], ["N", "b", [5, 5]]], "b");
  expect(goes(s, [6, 3], [4, 3])).toBe(false);
  expect(goes(s, [6, 4], [4, 4])).toBe(false);
  expect(goes(s, [4, 6], [4, 4])).toBe(true);
  const b = game({ size: "square", abilities: [armor()] }, [["u:big", "w", ...FOUR], ["B", "b", [6, 6]], ["B", "b", [2, 1]]], "b");
  expect(goes(b, [6, 6], [4, 4])).toBe(false);
  expect(goes(b, [2, 1], [4, 3])).toBe(true);
});
test("its attacks go from each of its squares, and not through itself", () => {
  const fire: Power = { does: "fire", reach: "line", every: 0, dir: "orth", hits: "one", max: 3 };
  const s = game({ size: "wide", options: [way("S")], abilities: [fire] }, [["u:big", "w", ...WIDE], ["N", "b", [5, 3]], ["B", "b", [6, 4]], ["R", "b", [3, 6]], ["P", "b", [3, 1]]]);
  // The same from either half, and each of them once.
  for (const c of [3, 4]) expect(at(powerMovesFrom(s, { r: 3, c }).map((m) => m.to))).toBe("31 36 53 64");
});
test("a blast beside two of its squares takes it once", () => {
  const s = game({ size: "wide" }, [["u:big", "w", ...WIDE], ["R", "b", [6, 3]]], "b");
  const after = play(s, [6, 3], [3, 3]);
  expect(after.captured.b.map((p) => p.id)).toEqual(["u:big"]);
});
test("it starts whole, and one with a square missing isn't there", () => {
  const s = game({ size: "wide" }, [["u:big", "w", ...WIDE], ["u:big", "b", [6, 1]]]);
  expect(where(s)).toBe("33 34");
  expect([s.board[3][3]?.part, s.board[3][4]?.part]).toEqual([4, 5]);
});
test("Black's stands and faces the other way round", () => {
  const s = game({ size: "long", options: [way("N")] }, [["u:big", "b", [5, 3], [6, 3]]], "b");
  expect(stands(s, 5, 3)).toEqual(["43 53"]);
});
test("nobody walks through it, and what it uncovers is seen", () => {
  // It stands between a rook and its own king, so it can't step aside with either half.
  const s = game({ size: "wide" }, [["u:big", "w", [0, 2], [0, 3]], ["R", "b", [0, 6]]]);
  expect(stands(s, 0, 2)).toEqual(["01 02", "03 04"]);
});

test("the computer opponent takes and saves a big piece for all it's worth", () => {
  const all = [way("any-8", "unlimited")], level = (s: GameState) => ({ ...levelFor(s, "hard"), ms: 150 });
  const q = game({ size: "square", options: all }, [["u:big", "b", ...FOUR], ["P", "w", [2, 2]], ["R", "b", [3, 1]]]);
  expect(at([new Thinker().choose(q, level(q))!.move!.to])).toBe("33");
  // And it doesn't walk its own into a pawn.
  const g = game({ size: "wide", options: all }, [["u:big", "w", ...WIDE], ["P", "b", [5, 5]], ["P", "b", [6, 2]], ["P", "b", [6, 5]]]);
  const m = new Thinker().choose(g, level(g))!.move!, next = applyMove(g, m);
  expect(allLegalMoves(next).some((x) => [x.captured, ...(x.took ?? []).map((y) => y.piece)].some((p) => p?.id === "u:big"))).toBe(false);
});

test("its picture shows all that it can cover next, around everything it stands on", () => {
  const near = (size: PieceDef["size"], more: Partial<PieceDef> = {}) => reachOf({ options: [way("any-8")] }, 9, { facesForward: true, size, ...more } as PieceDef).map.size;
  expect([near(undefined), near("wide"), near("long"), near("square")]).toEqual([8, 10, 10, 12]);
  // One that faces the way it goes has no diagonals.
  expect(near("long", { faces: { how: "moved" } })).toBe(6);
});

test("the marks of a big piece are in front of it, never under it", () => {
  const marks = (s: GameState, r: number, c: number, kind?: string) => at(marksFrom(s, { r, c }).filter((t) => !kind || t.kind === kind).map((t) => t.square));
  const def: Partial<PieceDef> = { size: "long", options: [way("any-orth", 3)] };
  const long = game(def, [["u:big", "w", ...LONG]]);
  // Up and down the same from both of its squares, and to the side in the row of the one that's tapped.
  expect(marks(long, 3, 3)).toBe("03 13 23 30 31 32 34 35 36 53 63 73");
  expect(marks(long, 4, 3)).toBe("03 13 23 40 41 42 44 45 46 53 63 73");
  // A Pawn in front of the half that isn't tapped can be taken, and the ring is on it.
  const foe = game({ ...def, options: [way("any-orth", 1)] }, [["u:big", "w", ...LONG], ["P", "b", [5, 3]]]);
  expect(marks(foe, 3, 3, "capture")).toBe("53");
  // One beside the other half has its own ring on the board, and the empty square a dot.
  const beside = game({ ...def, options: [way("any-orth", 1)] }, [["u:big", "w", ...LONG], ["P", "b", [4, 4]]]);
  expect(marks(beside, 3, 3, "capture")).toBe("");
  expect(marksFrom(beside, { r: 3, c: 3 }).find((t) => t.square.r === 3 && t.square.c === 4)?.kind).toBe("attack");
  const four = game({ size: "square", options: [way("any-diag", 2)] }, [["u:big", "w", ...FOUR]]);
  for (const [r, c] of FOUR) expect(marks(four, r, c)).toBe("11 16 22 25 52 55 61 66");
});

test("each move of a big piece has a mark of its own, on a square that it comes onto", () => {
  let moves = 0;
  const shapes: [NonNullable<PieceDef["size"]>, [number, number][]][] = [["wide", WIDE], ["long", LONG], ["square", FOUR]];
  const ways = [[way("any-orth", "unlimited")], [way("any-8", 2)], [{ ...way("N"), steps: [{ direction: { kind: "absolute", dir: "any-orth" }, distance: 2, jumps: false, captures: true }, { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: false, captures: true }] } as MoveOption]];
  for (const [size, body] of shapes)
    for (const options of ways)
      for (const extra of [[], [["P", "b", [5, 3]], ["N", "b", [2, 4]], ["P", "w", [4, 5]], ["R", "b", [3, 1]]]] as Parameters<typeof game>[1][]) {
        const s = game({ size, options }, [["u:big", "w", ...body], ...extra]);
        for (const [r, c] of body) {
          const from = { r, c }, all = legalMovesFrom(s, from).filter((m) => m.cells), marked = all.map((m) => markFor(s, from, m.to));
          moves += all.length;
          expect(new Set(marked.map((q) => `${q.r},${q.c}`)).size).toBe(all.length);
          all.forEach((m, i) => {
            expect(body.some(([a, b]) => a === marked[i].r && b === marked[i].c)).toBe(false);
            expect(m.cells!.some((q) => q.r === marked[i].r && q.c === marked[i].c)).toBe(true);
          });
          const shown = marksFrom(s, from).filter((t) => t.kind !== "ranged").map((t) => t.square);
          expect(at(shown)).toBe(at(marked));
          for (const t of marksFrom(s, from)) if (t.kind === "capture") expect(s.board[t.square.r][t.square.c]?.color).toBe("b");
        }
      }
  expect(moves).toBeGreaterThan(200);
});
