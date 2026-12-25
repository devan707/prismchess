import { describe, expect, test } from "bun:test";
import type { MoveOption } from "../src/game/customMovement";
import { compileOption } from "../src/game/customMovement";
import { inShort, movesInWords, rulesInWords } from "../src/game/explain";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves } from "../src/game/moves";
import { initialStateFromDesign } from "../src/game/rules";
import { NORMAL_MOVES, findTemplate, ownMovesFrom, slotsOf, swapPiece } from "../src/game/templates";
import { buildBaseTutorial, fitGuide, shownSlides } from "../src/game/tutorials";
import type { PieceDef } from "../src/game/types";

const piece = (options: MoveOption[], more: Partial<PieceDef> = {}): PieceDef =>
  ({ id: "u:abc123", name: "Zebra", glyph: "Z", value: 3, description: "", facesForward: true, options, ...more }) as unknown as PieceDef;
const opt = (dir: string, distance: number | "unlimited", more: Partial<MoveOption> = {}, jumps = false): MoveOption =>
  ({ id: `${dir}${distance}${more.kind ?? ""}`, kind: "move-or-capture", steps: [{ direction: { kind: "absolute", dir }, distance, jumps }], ...more }) as unknown as MoveOption;

const ownMoves = (id: string): PieceDef => {
  const d = findTemplate("classic-8")!.build();
  return { ...ownMovesFrom(slotsOf(d, d).find((s) => s.def.id === id)!), id: `u:own${id}` };
};

describe("how a piece moves, in words", () => {
  test("the normal pieces read as anyone would say them", () => {
    const say = (id: string) => movesInWords(piece(NORMAL_MOVES[id as keyof typeof NORMAL_MOVES]!))!.join(" ");
    expect(say("R")).toBe("It goes any distance in a straight line. Other pieces block its way.");
    expect(say("B")).toBe("It goes any distance diagonally. Other pieces block its way.");
    expect(say("Q")).toBe("It goes any distance in any direction. Other pieces block its way.");
    expect(say("K")).toBe("It goes 1 square in any direction.");
    expect(say("N")).toBe("It jumps in an L like a Knight: 2 squares straight, then 1 to the side.");
  });
  test("only moving, only capturing and first moves are said", () => {
    expect(movesInWords(piece([opt("N", 1, { kind: "move-only" }), opt("NE", 1, { kind: "capture-only" }), opt("NW", 1, { kind: "capture-only" }), opt("N", 2, { kind: "move-only", condition: "from-starting-square" })]))).toEqual([
      "It goes 1 square straight forward, but it can't capture that way.",
      "It goes 1 square diagonally forward, but only to capture.",
      "From the square it starts on, it goes up to 2 squares straight forward, but it can't capture that way.",
      "Other pieces block its way.",
    ]);
  });
  test("a jump says it jumps", () => {
    expect(movesInWords(piece([opt("any-orth", 2, {}, true)]))).toEqual(["It jumps exactly 2 squares in a straight line, over anything in between."]);
  });
  test("an older piece whose forward isn't the same for both sides gets no made up words", () => {
    expect(movesInWords(piece([opt("N", 1)], { facesForward: undefined }))).toBeNull();
    expect(movesInWords(piece([opt("any-8", 1)], { facesForward: undefined }))).toEqual(["It goes 1 square in any direction."]);
  });
  test("our own pieces keep their own text", () => {
    expect(movesInWords({ ...piece([opt("N", 1)]), id: "N" })).toBeNull();
  });
  test("any distance over pieces is one square in the game, so the words say one square", () => {
    const o = opt("E", "unlimited", {}, true);
    const spec = compileOption(o).spec;
    expect([...(spec.leaps ?? []), ...(spec.slides ?? [])]).toHaveLength(1);
    expect(movesInWords(piece([o]))).toEqual(["It goes 1 square to the right."]);
  });
  test("no em dashes or compass words", () => {
    for (const d of ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "any-orth", "any-diag", "any-8"])
      for (const l of movesInWords(piece([opt(d, 3), opt(d, 2, { kind: "capture-only" }, true)]))!) expect(l).not.toMatch(/—|north|south|\beast|\bwest|undefined/i);
  });
});

describe("the rules of a game", () => {
  const classic = findTemplate("classic-8")!;
  test("standard chess", () => {
    const r = rulesInWords(classic.build()).join(" ");
    expect(r).toContain("Trap the other side's King");
    expect(r).toContain("You can castle, as in normal chess.");
    expect(r).toMatch(/Pawns that reach the far end turn into another piece: .*Queen/);
  });
  test("no castling once the rooks are gone", () => {
    const d = swapPiece(classic.build(), "R", ownMoves("R"));
    expect(rulesInWords(d)).toContain("There's no castling in this game.");
  });
  test("castling is said just when the game allows it", () => {
    for (const g of BUILTIN_GAMES) {
      const d = g.build();
      if (!d.placements.some((p) => p.pieceId === "K")) continue;
      // Only what castling needs, so nothing is in the way or attacking.
      const bare = { ...d, placements: d.placements.filter((p) => ["K", "R", "J"].includes(p.pieceId)) };
      const kinds = new Set((["w", "b"] as const).flatMap((turn) => allLegalMoves({ ...initialStateFromDesign(bare), turn }).map((m) => m.kind)));
      const lines = rulesInWords(d).join(" ");
      expect([g.name, lines.includes("as in normal chess")]).toEqual([g.name, kinds.has("castle")]);
      expect([g.name, lines.includes("can castle with a Juggernaut")]).toEqual([g.name, kinds.has("juggCastle")]);
    }
  });
  test("every game we ship can be explained", () => {
    for (const g of BUILTIN_GAMES) {
      const d = g.build();
      const lines = rulesInWords(d);
      expect(lines.length).toBeGreaterThan(1);
      for (const l of lines) expect(l).not.toMatch(/undefined|—/);
      const shown = shownSlides(buildBaseTutorial({ name: g.name, description: g.description, design: d }), d);
      expect(shown.filter((s) => s.title === "The rules").length).toBe(1);
    }
  });
});

describe("the guide", () => {
  const classic = findTemplate("classic-8")!;
  const mine = ownMoves("N");
  const d = swapPiece(classic.build(), "N", mine);
  const old = {
    slides: [
      { title: "Welcome", body: "Hello" },
      { title: "How you win", body: "Capture the enemy King to win. If the player to move has no legal moves but their King is safe, it's a draw." },
      { title: "Tips", bullets: ["One"] },
    ],
  };
  test("a new piece gets a page, a gone one loses it, the maker's words stay", () => {
    const g = fitGuide(old, d);
    expect(g.slides.some((s) => s.pieceId === mine.id)).toBe(true);
    expect(g.slides[0].body).toBe("Hello");
    expect(g.slides.at(-1)!.title).toBe("Tips");
    expect(fitGuide(g, classic.build()).slides.some((s) => s.pieceId === mine.id)).toBe(false);
  });
  test("what's shown has the real moves and one page of rules, and changes nothing stored", () => {
    const before = JSON.stringify(old);
    const shown = shownSlides(old, d);
    expect(shown.find((s) => s.pieceId === mine.id)!.facts!.length).toBeGreaterThan(0);
    expect(shown.some((s) => s.title === "How you win")).toBe(false);
    expect(shown.at(-2)!.title).toBe("The rules");
    expect(JSON.stringify(old)).toBe(before);
  });
});

describe("a piece in one line", () => {
  test("every piece of ours has words that fit", () => {
    for (const def of Object.values(PIECE_LIBRARY)) {
      expect(inShort(def)).not.toBe(def.name);
      expect(inShort(def).length).toBeLessThanOrEqual(36);
    }
  });
  test("a player's piece says its first way to move, however long its story", () => {
    const long = { description: "Once upon a time. ".repeat(40) };
    expect(inShort(piece([opt("any-8", 2, {}, true)], long))).toBe("Jumps 2 squares in any direction");
    expect(inShort(piece([opt("any-diag", "unlimited"), opt("N", 1)], long))).toBe("Any distance diagonally and more");
    expect(inShort(piece([], { ...long, special: "odd" } as never))).toBe("Tap to see what it does");
  });
});
