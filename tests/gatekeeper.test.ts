import { describe, expect, test } from "bun:test";
import { copyOf, gameFault, pieceFault } from "@/game/faults";
import { BUILTIN_GAMES } from "@/game/library";
import { PIECE_LIBRARY } from "@/game/pieces";
import { standardDesign } from "@/game/standard";
import { NORMAL_MOVES } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";

const piece = (over: Partial<PieceDef>): PieceDef => ({ id: "u:test", name: "Letter", glyph: "L", facesForward: true, ...over }) as PieceDef;
const way = (dir: string, distance: number | "unlimited", more: object = {}) => ({ steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true }], kind: "move-or-capture", condition: "none", ...more });

describe("a piece that only copies a normal one", () => {
  test("each normal piece under another name is found", () => {
    for (const id of ["Q", "R", "B", "N"] as const) expect(copyOf(piece({ options: NORMAL_MOVES[id] }))).toBe(id);
    expect(copyOf(piece({ options: NORMAL_MOVES.K, royal: true }))).toBe("K");
    // One that steps like a King but can be lost like any piece is a piece of its own.
    expect(copyOf(piece({ options: NORMAL_MOVES.K }))).toBeNull();
    expect(copyOf(piece({ options: NORMAL_MOVES.P, promotes: ["Q", "R", "B", "N"] }))).toBe("P");
  });
  test("so is one built another way that comes to the same", () => {
    // Fifteen squares is every square of this board, and four directions one by one are all the diagonals.
    expect(copyOf(piece({ options: [way("any-diag", 15)] as never }))).toBe("B");
    expect(copyOf(piece({ options: ["NE", "NW", "SE", "SW"].map((d) => way(d, "unlimited")) as never }))).toBe("B");
    expect(copyOf(piece({ options: [way("any-orth", "unlimited"), way("any-diag", "unlimited")] as never }))).toBe("Q");
  });
  test("the maker hears which piece, and what to do", () => {
    const f = pieceFault(piece({ options: NORMAL_MOVES.B }))!;
    expect(f.code).toBe("copy");
    expect(f.says).toBe("It moves exactly like a Bishop, so it isn't a new piece yet.");
    expect(f.fix).toContain("ability");
  });
  test("a small change makes it a piece of its own", () => {
    expect(pieceFault(piece({ options: [way("any-diag", 3)] as never }))).toBeNull();
    expect(pieceFault(piece({ options: [...NORMAL_MOVES.B, ...NORMAL_MOVES.N] }))).toBeNull();
    expect(pieceFault(piece({ options: [{ ...NORMAL_MOVES.B[0], kind: "move-only" }] as never }))).toBeNull();
    expect(pieceFault(piece({ options: [way("any-diag", "unlimited", { steps: [{ direction: { kind: "absolute", dir: "any-diag" }, distance: "unlimited", jumps: true, captures: true }] })] as never }))).toBeNull();
  });
  test("an ability, a size or a second king does too", () => {
    expect(pieceFault(piece({ options: NORMAL_MOVES.B, royal: true }))).toBeNull();
    expect(pieceFault(piece({ options: NORMAL_MOVES.R, size: "2x2" as never }))).toBeNull();
    expect(pieceFault(piece({ options: NORMAL_MOVES.P }))).toBeNull();
    expect(pieceFault(piece({ options: NORMAL_MOVES.P, promotes: ["Q"] }))).toBeNull();
  });
  test("the game's own special pieces are no copies", () => {
    for (const id of ["A", "D", "W", "J", "H"]) if (PIECE_LIBRARY[id]) expect([id, copyOf(PIECE_LIBRARY[id])]).toEqual([id, null]);
  });
  test("one that can't do anything is sent back, a wall is not", () => {
    expect(pieceFault(piece({ options: [] }))?.code).toBe("still");
    expect(pieceFault(piece({ options: [], falls: "any" }))).toBeNull();
  });
});

describe("a game with a fault", () => {
  test("the game's own games have none", () => {
    for (const g of BUILTIN_GAMES) {
      if (g.id === "classic-8") continue;
      expect([g.id, gameFault(g.build())]).toEqual([g.id, null]);
    }
  });
  test("normal chess under another name", () => {
    expect(gameFault(standardDesign())?.code).toBe("standard");
    const letter = piece({ options: NORMAL_MOVES.B });
    const d = standardDesign();
    const renamed: Design = { ...d, customPieces: [letter], placements: d.placements.map((p) => (p.pieceId === "B" ? { ...p, pieceId: letter.id } : p)) };
    expect(gameFault(renamed)?.code).toBe("standard");
  });
  test("normal chess with one real change is fine", () => {
    const hopper = piece({ options: [...NORMAL_MOVES.B, ...NORMAL_MOVES.N] });
    const d = standardDesign();
    expect(gameFault({ ...d, customPieces: [hopper], placements: d.placements.map((p) => (p.pieceId === "B" ? { ...p, pieceId: hopper.id } : p)) })).toBeNull();
    expect(gameFault({ ...d, placements: d.placements.filter((p) => !(p.pieceId === "Q" && p.color === "b")) })).toBeNull();
  });
  test("a side without a king", () => {
    const d = standardDesign();
    const f = gameFault({ ...d, placements: d.placements.filter((p) => !(p.pieceId === "K" && p.color === "b")) })!;
    expect(f.code).toBe("broken");
    expect(f.says).toContain("Black has no king");
  });
  test("a side that can't move at the start", () => {
    const d: Design = { ...standardDesign(), cols: 1, placements: [{ r: 0, c: 0, color: "w", pieceId: "K" }, { r: 1, c: 0, color: "w", pieceId: "P" }, { r: 2, c: 0, color: "b", pieceId: "P" }, { r: 7, c: 0, color: "b", pieceId: "K" }] };
    expect(gameFault(d)?.code).toBe("start");
  });
  test("a win on the very first move", () => {
    const d: Design = { ...standardDesign(), rules: { goal: { who: "any", where: "far" } } as never, placements: [{ r: 0, c: 0, color: "w", pieceId: "K" }, { r: 0, c: 3, color: "w", pieceId: "R" }, { r: 7, c: 7, color: "b", pieceId: "K" }, { r: 6, c: 0, color: "b", pieceId: "N" }] };
    expect(gameFault(d)?.code).toBe("first-move");
  });
});
