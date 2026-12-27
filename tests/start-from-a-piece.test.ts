import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { compileOption, defaultOption, type MoveOption } from "../src/game/customMovement";
import { applyMoveToState, legalMovesFrom } from "../src/game/moves";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { initialStateFromDesign } from "../src/game/rules";
import type { Design, PieceDef } from "../src/game/types";
import { newFirstPiece, skipLessons } from "../src/lib/first-piece";
import { loadPieceDraft, savePieceDraft, type PieceFields } from "../src/lib/piece-draft";
import { ownLook, ownMoves, PIECE_STARTS, START_LIMITS, startFields, startName, type PieceStart } from "../src/lib/piece-start";

const NORMAL = PIECE_STARTS.filter(Boolean) as Exclude<PieceStart, "">[];
/** The piece the builder makes when nothing is changed after picking a start. */
const made = (s: PieceStart): PieceDef => ({ id: `u:${s}`, name: `My ${startName(s)}`, glyph: "♟", emoji: true, facesForward: true, options: startFields(s).options });
type Put = [id: string, color: "w" | "b", r: number, c: number];
const game = (def: PieceDef, put: Put[], kings: Put[] = [["K", "w", 0, 0], ["K", "b", 7, 7]]): Design => ({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [def],
  placements: [...kings, ...put].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })),
});
const goes = (d: Design, r: number, c: number) =>
  legalMovesFrom(initialStateFromDesign(d), { r, c }).map((m) => `${m.to.r},${m.to.c}${m.captured ? "x" : ""}`).sort();

test("blank comes first, then the six normal pieces", () => {
  expect(PIECE_STARTS.map(startName)).toEqual(["Blank", "King", "Queen", "Rook", "Bishop", "Knight", "Pawn"]);
  expect(startFields("")).toEqual({ options: [defaultOption()], look: undefined, emoji: "" });
});

describe.each(NORMAL)("a piece started from %s", (s) => {
  test("wears its look, and every move of it can be saved", () => {
    const f = startFields(s);
    expect(f.look).toEqual({ from: "set", piece: s });
    expect(f.emoji).toBe(PIECE_LIBRARY[s].glyph);
    for (const o of f.options) expect(compileOption(o).error).toBeUndefined();
  });
  test("goes where the normal one goes, with pieces in the way and pieces to take", () => {
    // Nothing here attacks the square, because the real King has to mind that and a normal piece doesn't.
    const others: Put[] = s === "K" ? [["P", "b", 2, 3], ["P", "w", 3, 4]] : [["P", "b", 5, 5], ["P", "w", 3, 6], ["P", "b", 4, 2], ["N", "b", 5, 4], ["P", "w", 1, 3]];
    const at = s === "P" ? [1, 4] as const : [3, 3] as const, def = made(s);
    const from = (id: string) => goes(game(def, [[id, "w", ...at], ...others], s === "K" ? [["K", "b", 7, 7]] : undefined), ...at);
    expect(from(def.id).length).toBeGreaterThan(1);
    expect(from(def.id)).toEqual(from(s));
  });
  test("a second one never shares the first one's moves", () => {
    startFields(s).options[0].kind = "capture-only";
    expect(startFields(s).options[0].kind).not.toBe("capture-only");
  });
});

test("a pawn made this way faces forward for Black too", () => {
  const def = made("P");
  expect(goes(game(def, [[def.id, "b", 6, 3], ["N", "w", 5, 4]]), 6, 3)).toEqual([]); // White's turn
  const s = initialStateFromDesign(game(def, [[def.id, "b", 6, 3], ["N", "w", 5, 4]]));
  expect(legalMovesFrom({ ...s, turn: "b" }, { r: 6, c: 3 }).map((m) => `${m.to.r},${m.to.c}`).sort()).toEqual(["4,3", "5,3", "5,4"]);
});

describe("what the builder says it can't do is true", () => {
  test("a pawn made this way reaches the far end and stays what it is", () => {
    const def = made("P"), d = game(def, [[def.id, "w", 6, 3], ["P", "w", 6, 5]]);
    const s = initialStateFromDesign(d);
    expect(legalMovesFrom(s, { r: 6, c: 5 }).every((m) => !!m.promotion)).toBe(true);
    const push = legalMovesFrom(s, { r: 6, c: 3 }).find((m) => m.to.r === 7)!;
    expect(push.promotion).toBeUndefined();
    const after = applyMoveToState(s, push);
    expect(after.board[7][3]?.id).toBe(def.id);
    expect(legalMovesFrom({ ...after, turn: "w" }, { r: 7, c: 3 })).toEqual([]);
  });
  test("no en passant, either way round", () => {
    const def = made("P");
    const run = (mover: string, taker: string) => {
      const s = initialStateFromDesign(game(def, [[mover, "w", 1, 3], [taker, "b", 3, 4]]));
      const two = legalMovesFrom(s, { r: 1, c: 3 }).find((m) => m.to.r === 3)!;
      return legalMovesFrom(applyMoveToState(s, two), { r: 3, c: 4 }).some((m) => m.to.c === 3);
    };
    expect(run("P", "P")).toBe(true);
    expect(run("P", def.id)).toBe(false);
    expect(run(def.id, "P")).toBe(false);
  });
  test("no castling with a King or a Rook made this way", () => {
    const castles = (k: string, r: string, def: PieceDef, kings: Put[]) =>
      legalMovesFrom(initialStateFromDesign(game(def, [[r, "w", 0, 7]], kings)), { r: 0, c: 4 }).some((m) => m.kind === "castle");
    expect(castles("K", "R", made("R"), [["K", "w", 0, 4], ["K", "b", 7, 4]])).toBe(true);
    expect(castles("K", "u:R", made("R"), [["K", "w", 0, 4], ["K", "b", 7, 4]])).toBe(false);
    expect(castles("u:K", "R", { ...made("K"), royal: true }, [["u:K", "w", 0, 4], ["K", "b", 7, 4]])).toBe(false);
  });
  test("only those three have a limit to tell", () => {
    expect(Object.keys(START_LIMITS).sort()).toEqual(["K", "P", "R"]);
    expect(START_LIMITS.P).toContain("no en passant");
    expect(startFields("P").promotes).toEqual(["Q", "R", "B", "N"]);
  });
});

describe("a player's own work", () => {
  test("moves are theirs once anything about them changed", () => {
    for (const s of PIECE_STARTS) expect(ownMoves(startFields(s).options)).toBe(false);
    expect(ownMoves([...startFields("N").options, ...startFields("B").options])).toBe(true);
    const [first] = startFields("R").options;
    const shorter: MoveOption = { ...first, steps: [{ ...first.steps[0], distance: 3 }] };
    expect(ownMoves([shorter])).toBe(true);
  });
  test("a look they chose, an emoji or a picture stays; one that came with the start doesn't", () => {
    const f = (over: Partial<PieceFields>) => ({ emoji: "", iconMode: "library" as const, ...over });
    expect(ownLook(f({}), "", false)).toBe(false);
    expect(ownLook(f(startFields("N")), "N", false)).toBe(false);
    expect(ownLook(f({ look: { from: "library", id: "animals/fox" } }), "N", false)).toBe(true);
    expect(ownLook(f({ look: { from: "library", id: "animals/fox" } }), "", false)).toBe(true);
    expect(ownLook(f({ emoji: "🐸" }), "N", false)).toBe(true);
    expect(ownLook(f({ iconMode: "upload" }), "N", true)).toBe(true);
    expect(ownLook(f({ iconMode: "upload" }), "N", false)).toBe(false);
  });
});

describe("kept on the device", () => {
  const before = globalThis.localStorage, store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
  });
  afterAll(() => { (globalThis as any).localStorage = before; });
  test("a piece brought along from the lessons counts as started from the Knight, and its moves are the player's", () => {
    skipLessons({ ...newFirstPiece(), options: [...startFields("N").options, ...startFields("B").options], name: "Owl" });
    const d = loadPieceDraft("new")!;
    expect(d.start).toBe("N");
    expect(ownMoves(d.options)).toBe(true);
    expect(ownLook(d, d.start, false)).toBe(false);
  });
  test("a piece left unsaved before this still opens, and its look counts as the player's", () => {
    const { start: _none, ...old } = { ...startFields("N"), name: "Old", description: "", iconMode: "library" as const, ranged: { enabled: false } as never, overrideEnabled: false, overridePts: 3, abilityRequest: "", start: undefined };
    savePieceDraft("new", old);
    const d = loadPieceDraft("new")!;
    expect(d.start).toBeUndefined();
    expect(ownLook(d, d.start, false)).toBe(true);
  });
});
