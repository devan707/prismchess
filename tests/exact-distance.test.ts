import { describe, expect, test } from "bun:test";
import { reachOf } from "../src/components/pieces/reach";
import { compileOption, type MoveOption, type StepDirAbs } from "../src/game/customMovement";
import { inShort, movesInWords } from "../src/game/explain";
import { inCheck, legalMovesFrom } from "../src/game/moves";
import { estimatePiecePoints } from "../src/game/pieceValue";
import { initialStateFromDesign } from "../src/game/rules";
import type { Design, PieceDef } from "../src/game/types";
import { currentState, refereeMove } from "../src/lib/match-rules";

const way = (dir: StepDirAbs, distance: number | "unlimited", step: Partial<MoveOption["steps"][number]> = {}, more: Partial<MoveOption> = {}): MoveOption => ({
  steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, ...step }],
  kind: "move-or-capture", condition: "none", ...more,
});
const two = way("any-orth", 2, { exact: true });
const piece = (...options: MoveOption[]): PieceDef => ({ id: "u:x", name: "Strider", glyph: "S", facesForward: true, options });

const design = (def: PieceDef, others: Design["placements"] = []): Design => ({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [def],
  placements: [
    { r: 0, c: 0, pieceId: "K", color: "w" }, { r: 7, c: 7, pieceId: "K", color: "b" },
    { r: 3, c: 3, pieceId: def.id, color: "w" }, ...others,
  ],
});
const goes = (def: PieceDef, others?: Design["placements"]) =>
  legalMovesFrom(initialStateFromDesign(design(def, others)), { r: 3, c: 3 }).map((m) => `${m.to.r},${m.to.c}${m.captured ? "x" : ""}`).sort();

describe("a move that has to go the whole distance", () => {
  test("lands exactly that far, never sooner", () => {
    expect(goes(piece(two))).toEqual(["1,3", "3,1", "3,5", "5,3"]);
    expect(goes(piece(way("N", 3, { exact: true })))).toEqual(["6,3"]);
  });
  test("can't go when either side's piece is in the way", () => {
    expect(goes(piece(two), [{ r: 4, c: 3, pieceId: "P", color: "w" }, { r: 3, c: 4, pieceId: "P", color: "b" }])).toEqual(["1,3", "3,1"]);
  });
  test("takes an enemy where it lands, and never its own piece", () => {
    expect(goes(piece(two), [{ r: 5, c: 3, pieceId: "P", color: "b" }, { r: 3, c: 5, pieceId: "P", color: "w" }])).toEqual(["1,3", "3,1", "5,3x"]);
  });
  test("move only and capture only still hold", () => {
    const enemy: Design["placements"] = [{ r: 5, c: 3, pieceId: "P", color: "b" }];
    expect(goes(piece({ ...two, kind: "move-only" }), enemy)).toEqual(["1,3", "3,1", "3,5"]);
    expect(goes(piece({ ...two, kind: "capture-only" }), enemy)).toEqual(["5,3x"]);
  });
  test("stops at the edge of the board", () => {
    expect(goes(piece(way("any-orth", 3, { exact: true })), [])).toEqual(["0,3", "3,0", "3,6", "6,3"]);
    const s = initialStateFromDesign({ ...design(piece(way("N", 3, { exact: true }))), placements: [{ r: 0, c: 0, pieceId: "K", color: "w" }, { r: 7, c: 7, pieceId: "K", color: "b" }, { r: 5, c: 3, pieceId: "u:x", color: "w" }] });
    expect(legalMovesFrom(s, { r: 5, c: 3 })).toEqual([]);
  });
  test("gives check from there, and a piece in between stops it", () => {
    const at = (others: Design["placements"]) => initialStateFromDesign({
      ...design(piece(two)),
      placements: [{ r: 0, c: 0, pieceId: "K", color: "w" }, { r: 5, c: 3, pieceId: "K", color: "b" }, { r: 3, c: 3, pieceId: "u:x", color: "w" }, ...others],
    });
    expect(inCheck(at([]), "b")).toBe(true);
    expect(inCheck(at([{ r: 4, c: 3, pieceId: "P", color: "b" }]), "b")).toBe(false);
  });
  test("online, the server takes the full move and refuses a short one", () => {
    const d = design(piece(two)), full = legalMovesFrom(currentState(d, []), { r: 3, c: 3 }).find((m) => m.to.r === 5)!;
    expect(refereeMove(d, [], full, "w").ok).toBe(true);
    expect(refereeMove(d, [], { ...full, to: { r: 4, c: 3 } }, "w").ok).toBe(false);
  });
  test("a bishop that also goes exactly 2 straight", () => {
    const def = piece(way("any-diag", "unlimited"), two);
    expect(movesInWords(def)).toEqual([
      "It goes any distance diagonally.",
      "It goes exactly 2 squares in a straight line, only when nothing is in the way.",
      "Other pieces block its way.",
    ]);
    expect(goes(def)).toContain("5,3");
    expect(goes(def)).not.toContain("4,3");
  });
  test("its words and its picture say the same", () => {
    expect(movesInWords(piece(two))).toEqual(["It goes exactly 2 squares in a straight line, only when nothing is in the way."]);
    expect(inShort(piece(two))).toBe("Exactly 2 squares in a straight line");
    // The same reach with and without the switch stay two different sentences.
    expect(movesInWords(piece(way("N", 2), way("S", 2, { exact: true })))).toHaveLength(3);
    const { map, slides } = reachOf({ options: [two] }, 9);
    expect([...map.keys()].sort()).toEqual(["2,4", "4,2", "4,6", "6,4"]);
    expect(slides).toHaveLength(4);
  });
  test("is worth less than one that can also stop sooner", () => {
    expect(estimatePiecePoints(piece(two))).toBeLessThan(estimatePiecePoints(piece(way("any-orth", 2))));
  });
});

describe("pieces saved before", () => {
  test("compile to the very same moves", () => {
    expect(compileOption(way("N", 2)).spec).toEqual({ slides: [{ dr: -1, dc: 0, max: 2 }] });
    expect(compileOption(way("N", 2, { jumps: true })).spec).toEqual({ leaps: [{ dr: -2, dc: 0 }] });
    expect(goes(piece(way("N", 2)))).toEqual(["4,3", "5,3"]);
  });
  test("the switch means nothing on a jump, on one square, on any distance or on several steps", () => {
    for (const w of [way("N", 2, { jumps: true }), way("N", 1), way("N", "unlimited")])
      expect(compileOption({ ...w, steps: [{ ...w.steps[0], exact: true }] })).toEqual(compileOption(w));
    const twice = { ...way("N", 1, { jumps: true }), steps: [way("N", 1, { jumps: true }).steps[0], way("E", 1, { jumps: true }).steps[0]] };
    expect(compileOption({ ...twice, steps: twice.steps.map((s) => ({ ...s, exact: true })) })).toEqual(compileOption(twice));
  });
});
