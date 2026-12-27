import { describe, expect, test } from "bun:test";
import type { MoveOption } from "../src/game/customMovement";
import { compileOption, compileRangedAttack } from "../src/game/customMovement";
import { inShort, movesInWords, rulesInWords } from "../src/game/explain";
import { PIECE_LIBRARY, PIECE_LINES } from "../src/game/pieces";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, pseudoMovesFrom } from "../src/game/moves";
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
  test("an older piece that goes the same way for both sides never says forward", () => {
    expect(movesInWords(piece([opt("N", 1)], { facesForward: undefined }))).toEqual(["It goes 1 square straight toward White's side."]);
    expect(movesInWords(piece([opt("E", 1), opt("W", 1)], { facesForward: undefined }))).toEqual(["It goes 1 square sideways."]);
    // White starts on the first row, and its right is where the columns go up.
    const old = piece([opt("SE", 1)], { facesForward: undefined });
    expect(movesInWords(old)).toEqual(["It goes 1 square diagonally toward Black's side, to White's right."]);
    for (const color of ["w", "b"]) {
      const board = Array.from({ length: 8 }, () => Array(8).fill(null));
      board[3][3] = { id: old.id, color };
      const s = { ...initialStateFromDesign(findTemplate("classic-8")!.build()), board, registry: { [old.id]: old } } as never;
      expect(pseudoMovesFrom(s, { r: 3, c: 3 }).map((m) => m.to)).toEqual([{ r: 4, c: 4 }]);
    }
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

describe("shots and long jumps are one line each", () => {
  const shoots = (...options: [string, number, number][]) =>
    ({ rangedCapture: { timing: "replace", spec: compileRangedAttack({ enabled: true, timing: "replace", options: options.map(([direction, minDistance, maxDistance]) => ({ direction, minDistance, maxDistance })) as never }).spec } }) as never;
  const line = (...o: [string, number, number][]) => movesInWords(piece([opt("any-8", 1)], shoots(...o)))!.at(-1);
  test("however the maker picked the squares", () => {
    expect(line(["any-orth", 2, 3])).toStartWith("Instead of moving, it can shoot an enemy 2 or 3 squares away in a straight line. ");
    expect(line(["any-orth", 1, 10], ["any-diag", 1, 10])).toContain("an enemy up to 10 squares away in any direction.");
    expect(line(["any-8", 9, 9], ["any-8", 8, 8], ["any-8", 7, 7], ["any-8", 6, 6])).toContain("an enemy 6 to 9 squares away in any direction.");
    expect(line(["any-diag", 10, 10], ["any-diag", 10, 10])).toContain("an enemy 10 squares away diagonally.");
  });
  const bent = (dir: string, far: number, side: number): MoveOption =>
    ({ kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance: far, jumps: true }, { direction: { kind: "relative", rel: "any-perp" }, distance: side, jumps: true }] }) as unknown as MoveOption;
  test("a Knight made of four ways is still a Knight, and longer ones have a name", () => {
    expect(movesInWords(piece(["N", "E", "S", "W"].map((d) => bent(d, 2, 1))))).toEqual(["It jumps in an L like a Knight: 2 squares straight, then 1 to the side."]);
    expect(movesInWords(piece([bent("any-orth", 3, 2)], { facesForward: undefined }))).toEqual(["It jumps in a long L: 3 squares straight, then 2 to the side."]);
    expect(inShort(piece([bent("any-orth", 3, 2)]))).toBe("Jumps in a long L");
    expect(movesInWords(piece([opt("any-8", 3, {}, true), opt("any-8", 2, {}, true)]))).toEqual(["It jumps exactly 2 or 3 squares in any direction, over anything in between."]);
  });
  test("a piece named Trebuchet says what only it can do", () => {
    expect(movesInWords(piece([opt("any-orth", 1)], { name: "My Trebuchet" }))!.at(-1)).toBe("It can capture a Juggernaut or a Barricade from the front.");
  });
});

/** Reads the words back into squares, as a player would. */
function squaresSaid(lines: string[], c: "w" | "b") {
  const go = new Set<string>(), take = new Set<string>(), shoot = new Set<string>();
  const ahead = c === "w" ? 1 : -1;
  const F = [ahead, 0], B = [-ahead, 0], R = [0, ahead], L = [0, -ahead];
  const plus = (...v: number[][]) => [v.reduce((n, x) => n + x[0], 0), v.reduce((n, x) => n + x[1], 0)];
  const ORTH = [F, R, B, L], DIAG = [plus(F, R), plus(B, R), plus(B, L), plus(F, L)];
  const WAYS: [string, number[][]][] = [
    ["in any direction", [...ORTH, ...DIAG]], ["in a straight line", ORTH],
    ["diagonally forward to the right", [DIAG[0]]], ["diagonally forward to the left", [DIAG[3]]], ["diagonally back to the right", [DIAG[1]]], ["diagonally back to the left", [DIAG[2]]],
    ["diagonally forward", [DIAG[0], DIAG[3]]], ["diagonally back", [DIAG[1], DIAG[2]]], ["diagonally", DIAG],
    ["forward or back", [F, B]], ["sideways", [R, L]], ["straight forward", [F]], ["straight back", [B]], ["to the right", [R]], ["to the left", [L]],
  ];
  const dirsIn = (text: string) => {
    let t = text; const out: number[][] = [];
    for (const [w, d] of WAYS) if (t.includes(w)) { out.push(...d); t = t.replaceAll(w, ""); }
    return out;
  };
  const farIn = (t: string) => {
    const n = [...t.matchAll(/\d+/g)].map((x) => +x[0]);
    if (/any distance/.test(t)) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    if (/up to/.test(t)) return Array.from({ length: n[0] }, (_, i) => i + 1);
    if (/\d to \d/.test(t)) return Array.from({ length: n[1] - n[0] + 1 }, (_, i) => n[0] + i);
    return n;
  };
  for (const l of lines) {
    if (/^Other pieces/.test(l)) continue;
    const L8 = l.match(/L(?: like a Knight)?: (\d) squares straight, then (\d)/);
    let set: string[];
    if (L8) {
      const [a, b] = [+L8[1], +L8[2]];
      set = [[a, b], [b, a]].flatMap(([x, y]) => [[x, y], [x, -y], [-x, y], [-x, -y]]).map(String);
    } else {
      // "2 squares away forward or back or 3 squares away diagonally": each number goes with what follows it.
      const text = l.replace(/(, over|, but| It stays).*$/, "").replace(/\.$/, "").replace(/^Instead of moving, it can shoot an enemy /, "");
      const parts = text.split(/(?<!\d)(?:, | or )(?=up to \d|\d[\d, ort]* squares? away)/);
      set = parts.flatMap((p) => dirsIn(p).flatMap((d) => farIn(p).map((n) => String([d[0] * n, d[1] * n]))));
    }
    if (/^Instead/.test(l)) set.forEach((x) => shoot.add(x));
    else {
      if (!/only to capture/.test(l)) set.forEach((x) => go.add(x));
      if (!/can't capture/.test(l)) set.forEach((x) => take.add(x));
    }
  }
  return { go, take, shoot };
}

test("the words name exactly the squares the game allows, for 400 made up pieces", () => {
  let seed = 7;
  const pick = <T,>(a: T[]) => a[(seed = (seed * 48271) % 2147483647) % a.length];
  const N = 23, MID = 11;
  const DIR = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "any-orth", "any-diag", "any-8"];
  const empty = initialStateFromDesign(findTemplate("classic-8")!.build());
  for (let i = 0; i < 400; i++) {
    const options = Array.from({ length: pick([1, 1, 2, 3]) }, () =>
      pick([0, 0, 0, 1]) ? ({ kind: pick(["move-or-capture", "move-only", "capture-only"]), condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-orth" }, distance: pick([2, 3]), jumps: true }, { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true }] }) as unknown as MoveOption
        : opt(pick(DIR), pick<number | "unlimited">([1, 2, 3, "unlimited"]), { kind: pick(["move-or-capture", "move-only", "capture-only"]) as MoveOption["kind"] }, pick([true, false])));
    const spec = pick([true, false]) ? compileRangedAttack({ enabled: true, timing: "replace", options: Array.from({ length: pick([1, 2, 3]) }, () => { const a = pick([1, 2, 3, 4]); return { direction: pick(DIR), minDistance: a, maxDistance: a + pick([0, 1, 2, 5]) }; }) as never }).spec : null;
    const def = piece(options, spec ? { rangedCapture: { spec, timing: "replace" } } as never : {});
    const lines = movesInWords(def)!;
    expect(lines).not.toBeNull();
    for (const color of ["w", "b"] as const) {
      const said = squaresSaid(lines, color);
      const state = (enemy?: number[]) => {
        const board = Array.from({ length: N }, () => Array(N).fill(null));
        board[MID][MID] = { id: def.id, color };
        if (enemy) board[MID + enemy[0]][MID + enemy[1]] = { id: "R", color: color === "w" ? "b" : "w" };
        return { ...empty, board, turn: color, registry: { ...PIECE_LIBRARY, [def.id]: def } } as never;
      };
      const near = (set: Set<string>) => [...set].filter((x) => x.split(",").every((n) => Math.abs(+n) <= 9)).sort();
      const real = { go: new Set<string>(), take: new Set<string>(), shoot: new Set<string>() };
      for (const m of pseudoMovesFrom(state(), { r: MID, c: MID })) real.go.add(String([m.to.r - MID, m.to.c - MID]));
      for (let r = -9; r <= 9; r++) for (let c = -9; c <= 9; c++) {
        if (!r && !c) continue;
        for (const m of pseudoMovesFrom(state([r, c]), { r: MID, c: MID })) if (m.captured) real[m.kind === "archerShoot" ? "shoot" : "take"].add(String([r, c]));
      }
      for (const k of ["go", "take", "shoot"] as const) expect([lines, k, near(said[k])]).toEqual([lines, k, near(real[k])]);
    }
  }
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

test("the guide has a page for a piece that waits beside the board, with its lines and no old paragraph", () => {
  const d = findTemplate("menagerie-8")!.build();
  const old = { slides: [{ title: "Welcome", body: "Hi" }, { title: "Archer", pieceId: "A", body: "Fragile ranged specialist." }], generatedBy: "fallback" as const };
  const shown = shownSlides(old, d);
  expect(shown.find((s) => s.pieceId === "X")!.facts).toEqual(PIECE_LINES.X);
  const archer = shown.find((s) => s.pieceId === "A")!;
  expect([archer.body, archer.facts]).toEqual([undefined, PIECE_LINES.A]);
  expect(shownSlides({ ...old, generatedBy: "maker" }, d).find((s) => s.pieceId === "A")!.body).toBe("Fragile ranged specialist.");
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
