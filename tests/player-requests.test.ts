import { describe, expect, test } from "bun:test";
import { isChoice, moveFor } from "@/game/choose";
import { movesInWords } from "@/game/explain";
import { legalMovesFrom, powerMovesFrom } from "@/game/moves";
import { estimatePiecePoints } from "@/game/pieceValue";
import { knownPower, SELF } from "@/game/powers";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import { build, line, linesOf, plainLine, powerFrom, problemWith, sameRules, setPart, tidy, type Line } from "@/game/sentences";
import type { Design, GameState, PieceDef, PieceId, Square } from "@/game/types";
import { checkSpell, readWish, vocabulary } from "@/game/wish";

const made = (lines: Line[], more: Partial<PieceDef> = {}): PieceDef => ({ id: "u:it", name: "It", glyph: "i", facesForward: true, ...build(lines, false), ...more });
/** As it comes back from the database, without its sentences. */
const saved = (d: PieceDef): PieceDef => { const { __lines: _, ...rest } = d as PieceDef & { __lines?: Line[] }; return rest as PieceDef; };
type Put = [PieceId, "w" | "b", number, number];
const game = (def: PieceDef, puts: Put[], size = 8): GameState => {
  const s = initialStateFromDesign({
    rows: size, cols: size, reserves: { w: {}, b: {} }, customPieces: [def],
    placements: [["K", "w", 0, 4], ["K", "b", 7, 4], ...puts].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number]),
  });
  return { ...s, board: s.board.map((row) => row.map((p) => (p ? { id: p.id, color: p.color } : p))) } as GameState;
};
const at = (r: number, c: number): Square => ({ r, c });
const key = (q: Square) => `${q.r}${q.c}`;
const far = (r: number, c: number, to: Square) => Math.max(Math.abs(r - to.r), Math.abs(c - to.c));
const reached = (d: PieceDef) => [...new Set(powerMovesFrom(game(d, [["u:it", "w", 4, 1]]), at(4, 1)).map((m) => far(4, 1, m.to)))].sort((a, b) => a - b);
const play = (s: GameState, from: Square, to: Square, power?: number) => {
  const m = moveFor(s, from, to, power);
  if (!m || isChoice(m)) throw new Error("no such move");
  return applyMove(s, m);
};
const walk = line("own");

describe("any distance for putting pieces down, magic and trading places", () => {
  test("a Zombie that pops up on any square at least 2 away", () => {
    const pop = line("magic", { does: "port", far: "2-", often: "1" });
    expect(plainLine(pop)).toBe("Instead of moving, it teleports to an empty square, 2 or more squares away, every turn.");
    expect(reached(made([walk, pop]))).toEqual([2, 3, 4, 5, 6]);
  });
  test("an Emperor that teleports up to 5 squares", () => {
    expect(reached(made([walk, line("magic", { does: "port", far: "1-5", often: "1" })]))).toEqual([1, 2, 3, 4, 5]);
  });
  test("a Wizard that puts pieces down within 2 squares, or 2 to 4 away", () => {
    expect(reached(made([walk, line("place", { what: "N", far: "1-2", often: "1" })]))).toEqual([1, 2]);
    expect(reached(made([walk, line("place", { what: "N", far: "2-4", often: "1" })]))).toEqual([2, 3, 4]);
  });
  test("there and back, and a distance that already has a name keeps it", () => {
    for (const f of ["1-2", "2-4", "2-", "3-3", "2-3", "4-9", "next", "near", "anywhere", "line"]) {
      const lines = [walk, line("magic", { far: f }), line("place", { far: f }), line("team", { then: "swap", where: f })];
      const d = made(lines);
      expect(problemWith(lines, false)).toBeNull();
      expect(linesOf(saved(d)).lines).toEqual(lines);
      expect(movesInWords(d)).not.toContain("undefined");
    }
    expect(["1-1", "1-3", "1-", "1-15", "2-15"].map((f) => line("magic", { far: f }).v.far)).toEqual(["next", "near", "anywhere", "anywhere", "2-"]);
    expect(["0-3", "5-2", "2-40", "x", "steps"].map((f) => line("magic", { far: f }).v.far)).toEqual(["near", "near", "near", "next", "next"]);
    // An attack keeps its own words.
    expect(line("attack", { far: "1-3" }).v.far).toBe("1-3");
  });
  test("a distance that makes no sense isn't an ability", () => {
    expect(knownPower({ does: "teleport", reach: "near", every: 1, max: 2 })).toBeTruthy();
    expect(knownPower({ does: "teleport", reach: "near", every: 1, min: 3, max: 2 })).toBeUndefined();
    expect(knownPower({ does: "teleport", reach: "near", every: 1, max: -1 })).toBeUndefined();
  });
  test("the piece's own page says the same", () => {
    const words = (l: Line) => JSON.stringify(movesInWords(made([walk, l])));
    expect(words(line("magic", { does: "port", far: "2-" }))).toContain("2 or more squares away");
    expect(words(line("place", { far: "1-2" }))).toContain("up to 2 squares away");
    expect(words(line("place", { far: "2-4" }))).toContain("2 to 4 squares away");
  });
});

describe("copies that can copy", () => {
  const spawn = (v: Record<string, string> = {}) => line("place", { what: SELF, far: "next", often: "1", ...v });
  test("a copy keeps the ability only when it's set", () => {
    for (const keeps of ["no", "yes"]) {
      const d = made([walk, spawn({ with: keeps })]);
      let s = play(game(d, [["u:it", "w", 4, 1]]), at(4, 1), at(4, 2), 0);
      expect(s.board[4][2]?.id).toBe("u:it");
      s = play(s, at(7, 4), at(7, 3));
      expect(powerMovesFrom(s, at(4, 2)).length > 0).toBe(keeps === "yes");
      expect(linesOf(saved(d)).lines).toEqual([walk, spawn({ with: keeps })]);
      expect(JSON.stringify(movesInWords(d))).toContain(keeps === "yes" ? "The copy can do the same." : "The copy has no power of its own.");
    }
  });
  test("a copy's ability rests first, like that of any piece at the start", () => {
    const d = made([walk, spawn({ with: "yes", often: "3" })]);
    let s = play(game(d, [["u:it", "w", 4, 1]]), at(4, 1), at(4, 2), 0);
    s = play(s, at(7, 4), at(7, 3));
    expect(powerMovesFrom(s, at(4, 2))).toEqual([]);
  });
  test("it's asked only where there's something to keep", () => {
    expect(plainLine(spawn({ with: "yes" }))).toBe("Instead of moving, it puts down a new copy of itself, next to it, every turn. What it puts down keeps its abilities.");
    expect(plainLine(spawn())).not.toContain("abilities");
    expect(powerFrom(spawn({ what: "P", with: "yes" }))?.gifts).toBeUndefined();
    expect(powerFrom(spawn({ what: "u:other", with: "yes" }))?.gifts).toBe(true);
  });
});

describe("a knight's jump, again and again", () => {
  const rider = made([line("own", { far: "LL" })]);
  test("it goes on in one line until something is in the way", () => {
    const to = (s: GameState) => legalMovesFrom(s, at(0, 0)).map((m) => key(m.to)).sort();
    expect(to(game(rider, [["u:it", "w", 0, 0]]))).toEqual(["12", "21", "24", "36", "42", "63"]);
    expect(to(game(rider, [["u:it", "w", 0, 0], ["P", "b", 2, 4], ["P", "w", 4, 2]]))).toEqual(["12", "21", "24"]);
  });
  test("there and back, in words, and worth more than a Knight", () => {
    expect(plainLine(line("own", { far: "LL" }))).toBe("It jumps 2 squares and 1 to the side, again and again.");
    expect(linesOf(saved(rider)).lines).toEqual([line("own", { far: "LL" })]);
    expect(JSON.stringify(movesInWords(rider))).toContain("again and again in one line");
    expect(estimatePiecePoints(rider)).toBeGreaterThan(estimatePiecePoints(made([line("own", { far: "L" })])));
    expect(setPart(line("own", { far: "LL" }), "far", "steps").k).toBe("path");
  });
});

describe("what the Wizard makes of it", () => {
  const lines = (t: string) => readWish(t)!.lines.map((l) => plainLine(l));
  test("the players' own words", () => {
    expect(lines("Moves like a king. It can teleport up to 5 squares")).toContain("Instead of moving, it teleports to an empty square, up to 5 squares away, every 5 turns.");
    expect(lines("Moves like a king. It can pop up on any empty tile at least 2 squares away")).toContain("Instead of moving, it teleports to an empty square, 2 or more squares away, every 5 turns.");
    expect(lines("Moves like a knight rider")).toEqual(["It jumps 2 squares and 1 to the side, again and again."]);
    expect(lines("Moves like a pawn. It makes copies of itself and the copies can also make copies").at(-1)).toContain("What it puts down keeps its abilities.");
  });
  test("a path without its steps is left out, and he's never told of it", () => {
    expect(vocabulary()).not.toContain("a path of its own");
    const s = checkSpell({ structure: false, lines: [{ k: "own", v: { far: "steps" } }, { k: "own", v: { far: "LL" } }, { k: "magic", v: { does: "port", far: "2-" } }] })!;
    expect(s.lines.map((l) => l.v.far)).toEqual(["LL", "2-"]);
  });
  test("a piece that was saved with such a path is read without it", () => {
    const broken = made([walk]);
    broken.options = [...broken.options!, { kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: null as never, jumps: false, captures: true }] }];
    expect(linesOf(broken).lines).toEqual([walk]);
    expect(JSON.stringify(movesInWords(broken))).not.toMatch(/NaN|null/);
    expect(build([tidy({ k: "own", v: { ...walk.v, far: "steps" } })], false).options).toEqual([]);
  });
  test("nothing changes for a piece made before", () => {
    const d = made([walk, line("place"), line("magic"), line("team", { then: "swap" })]);
    expect(sameRules(build(linesOf(saved(d)).lines, false), d)).toBe(true);
    expect(d.abilities).toEqual([
      { does: "summon", pieces: ["P"], reach: "next", every: 5 }, { does: "freeze", reach: "near", every: 5 }, { does: "swap", reach: "near", every: 5 },
    ]);
  });
});
