/** Pieces built by hand, tap by tap, the way a player would: only with what the piece builder offers.
 *  First normal chess, then well-known pieces of other kinds of chess, then what the abilities can do. */
import { describe, expect, test } from "bun:test";
import { isChoice, moveFor } from "@/game/choose";
import { compileOption, type MoveStep } from "@/game/customMovement";
import { movesInWords, pieceLines } from "@/game/explain";
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import { estimatePiecePoints } from "@/game/pieceValue";
import { MAX_RANGE } from "@/game/powers";
import { applyMove, initialStateFromDesign } from "@/game/rules";
import { build, dirFrom, dirsOf, isWay, line, linesOf, partOf, partsOf, plainLine, problemWith, sameRules, setPart, START_WAYS, waysFrom, type AbilityKind, type Line } from "@/game/sentences";
import { sceneFor, tryState } from "@/game/tryout";
import type { Color, GameState, PieceDef, PieceId, Square } from "@/game/types";
import { checkSpell } from "@/game/wish";
import { stepsSaid } from "@/game/spell-extras";
import { Thinker, levelFor } from "@/game/ai/think";

/** A tap, and it has to be there to tap. */
function tap(l: Line, part: string, value: string): Line {
  const info = partOf(l, part);
  if (!info || !partsOf(l).includes(part)) throw new Error(`No ${part} on: ${plainLine(l)}`);
  const n = Number(value.replace("x", ""));
  const there = info.options?.some((o) => o.value === value)
    || (info.squares && /^x?\d+$/.test(value) && n >= 2 && n <= MAX_RANGE)
    || (info.compass && dirsOf(value).length > 0 && dirFrom(dirsOf(value)) === value)
    || (info.range && /^\d+-\d*$/.test(value)) || !!info.pick;
  if (!there) throw new Error(`${part} can't be ${value} on: ${plainLine(l)}`);
  const next = setPart(l, part, value);
  if (next.v[part] !== value) throw new Error(`${part} became ${next.v[part]}, not ${value}`);
  return next;
}
const own = (...taps: [string, string][]) => taps.reduce((l, [p, v]) => tap(l, p, v), line("own"));
const does = (k: AbilityKind, ...taps: [string, string][]) => taps.reduce((l, [p, v]) => tap(l, p, v), line(k));
type Say = [dir: string, far: number | "any" | string];
const DIR: Record<string, MoveStep["direction"]> = {
  orth: { kind: "absolute", dir: "any-orth" }, diag: { kind: "absolute", dir: "any-diag" }, all: { kind: "absolute", dir: "any-8" }, N: { kind: "absolute", dir: "N" },
  on: { kind: "relative", rel: "same" }, turn: { kind: "relative", rel: "any-perp" }, half: { kind: "relative", rel: "any-half" },
};
/** Set every step. */
const path = (blocked: boolean, ...steps: Say[]): Line => ({ ...setPart(line("own"), "far", "steps"), steps: steps.map(([d, far]) => ({ direction: DIR[d], distance: far === "any" ? "unlimited" : Number(far), jumps: !blocked, captures: true })) });

const made = (lines: Line[]): PieceDef => ({ id: "u:it", name: "It", glyph: "i", facesForward: true, ...build(lines, false) });
const saved = (d: PieceDef): PieceDef => { const { __lines: _, ...rest } = d as PieceDef & { __lines?: Line[] }; return JSON.parse(JSON.stringify(rest)) as PieceDef; };
type Put = [PieceId, Color, number, number];
const board = (def: PieceDef, puts: Put[], size = 9, kings = true): GameState => {
  const s = initialStateFromDesign({
    rows: size, cols: size, reserves: { w: {}, b: {} }, customPieces: [def],
    placements: [...(kings ? [["K", "w", 0, 0], ["K", "b", size - 1, size - 1]] as Put[] : []), ...puts].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c })),
  });
  return { ...s, board: s.board.map((row) => row.map((p) => { if (!p) return p; const { wait: _a, wait2: _b, wait3: _c, ...rest } = p; return rest; })) } as GameState;
};
/** Where it goes from the middle, as "rows,columns" from there. */
const goes = (def: PieceDef | PieceId, puts: Put[] = [], size = 9) => {
  const id = typeof def === "string" ? def : def.id, m = (size - 1) / 2;
  const s = board(typeof def === "string" ? made([line("own")]) : def, [[id, "w", m, m], ...puts], size, false);
  return [...new Set(legalMovesFrom(s, { r: m, c: m }).map(({ to }) => `${to.r - m},${to.c - m}`))].sort();
};
const ring = (...all: [number, number][]) => [...new Set(all.flatMap(([a, b]) => [[a, b], [b, a]]).flatMap(([a, b]) => [[a, b], [a, -b], [-a, b], [-a, -b]]).map(([a, b]) => `${a + 0},${b + 0}`))].sort();
const at = (r: number, c: number): Square => ({ r, c });
const play = (s: GameState, from: Square, to: Square, power?: number) => {
  const m = moveFor(s, from, to, power);
  if (!m || isChoice(m)) throw new Error(`no such move, only ${legalMovesFrom(s, from).map((x) => `${x.to.r},${x.to.c}`).join(" ")}`);
  return applyMove(s, m);
};

/** Every way of moving here is kept by all that comes after it: saved and opened again, in words, with
 *  points, on the small board, sent to the Wizard and back, and played by the computer. */
function whole(lines: Line[]) {
  expect(problemWith(lines, false)).toBeNull();
  const def = made(lines), back = linesOf(saved(def));
  expect(sameRules(made(back.lines), def)).toBe(true);
  const again = waysFrom(def.options ?? []);
  expect(goes(made(again))).toEqual(goes(made(lines.filter(isWay))));
  expect(again.length).toBeLessThanOrEqual(lines.filter(isWay).length);
  const words = pieceLines(def);
  expect(words?.length).toBeGreaterThan(0);
  expect(words!.join(" ")).not.toMatch(/undefined|NaN|\[object/);
  const points = estimatePiecePoints(def);
  expect(points).toBeGreaterThan(0);
  expect(points).toBeLessThan(40);
  for (const [i, l] of lines.entries()) {
    const s = sceneFor(def, lines, i);
    if (l.k !== "kept") expect(s.marks.length + s.lit.length).toBeGreaterThan(0);
  }
  expect(allLegalMoves(tryState(def)).length).toBeGreaterThan(0);
  const said = lines.map((l) => (l.k === "path" ? { k: l.k, v: { ...l.v, ...(l.steps!.length > 1 && !l.steps![0].jumps ? { between: "block" } : {}) }, steps: stepsSaid(l.steps!) } : { k: l.k, v: l.v }));
  const spell = checkSpell({ lines: said });
  expect(spell && sameRules(made(spell.lines), def)).toBe(true);
  const s = board(def, [["u:it", "w", 1, 3], ["u:it", "b", 7, 5], ["P", "w", 1, 1], ["P", "b", 7, 7], ["R", "b", 7, 2], ["R", "w", 1, 6]]);
  const found = new Thinker().choose(s, { ...levelFor(s, "easy"), ms: 40 });
  expect(allLegalMoves(s)).toContainEqual(found!.move!);
  return def;
}

describe("normal chess, built from nothing", () => {
  const by: [string, PieceId, Line[]][] = [
    ["King", "K", [own(["far", "1"])]],
    ["Queen", "Q", [own(["far", "any"])]],
    ["Rook", "R", [own(["far", "any"], ["dir", "orth"])]],
    ["Bishop", "B", [own(["far", "any"], ["dir", "diag"])]],
    ["Knight", "N", [own(["far", "L"])]],
  ];
  const crowd: Put[] = [["P", "b", 6, 4], ["P", "w", 4, 6], ["P", "b", 2, 2], ["N", "b", 5, 6], ["P", "w", 3, 4]];
  test.each(by)("%s", (_, id, lines) => {
    const def = whole(lines);
    expect(goes(def)).toEqual(goes(id));
    // A King also stays out of danger, and this one isn't one.
    if (id !== "K") expect(goes(def, crowd)).toEqual(goes(id, crowd));
  });
  test("Pawn", () => {
    whole([own(["dir", "fwd"], ["does", "move"]), own(["far", "2"], ["dir", "fwd"], ["does", "move"], ["when", "first"]), own(["dir", "fdiag"], ["does", "take"]), does("change", ["when", "end"], ["into", "Q,R,B,N"])]);
  });
});

test("any number of squares, up to that many or exactly, in any direction", () => {
  for (let n = 2; n <= MAX_RANGE; n++) {
    const upTo = goes(made([own(["far", String(n)], ["dir", "orth"])]), [], 15), exact = goes(made([own(["far", `x${n}`], ["dir", "orth"])]), [], 15), over = goes(made([own(["far", String(n)], ["dir", "orth"], ["jump", "yes"])]), [], 15);
    const reach = Math.min(7, n);
    expect(upTo).toEqual(ring(...Array.from({ length: reach }, (_, i): [number, number] => [i + 1, 0])));
    expect(over).toEqual(upTo);
    expect(exact).toEqual(n <= 7 ? ring([n, 0]) : []);
  }
  whole([own(["far", "5"], ["dir", "fwd"])]);
  whole([own(["far", "x6"], ["dir", "diag"])]);
  whole([own(["far", "9"], ["jump", "yes"])]);
  whole([own(["far", "any"], ["jump", "yes"], ["dir", "orth"])]);
});

test("any mix of directions, each piece facing its own way", () => {
  const gold = own(["dir", "N,NE,E,S,W,NW"]);
  expect(goes(whole([gold]))).toEqual(["-1,0", "0,-1", "0,1", "1,-1", "1,0", "1,1"]);
  expect(plainLine(gold)).toBe("It moves or takes 1 square, any way but diagonally back.");
  const silver = own(["dir", "N,NE,SE,SW,NW"]);
  expect(goes(whole([silver]))).toEqual(["-1,-1", "-1,1", "1,-1", "1,0", "1,1"]);
  // Three of eight, far away.
  expect(goes(whole([own(["far", "x3"], ["dir", "N,E,SW"], ["jump", "yes"])]))).toEqual(["-3,-3", "0,3", "3,0"].sort());
  expect(goes(whole([own(["far", "any"], ["dir", "fwd"])]))).toEqual(["1,0", "2,0", "3,0", "4,0"]);
});

describe("pieces from other kinds of chess", () => {
  const N = ring([1, 2]), line4 = (d: "orth" | "diag") => Array.from({ length: 4 }, (_, i): [number, number] => [i + 1, d === "orth" ? 0 : i + 1]);
  const by: [string, Line[], string[]][] = [
    ["Amazon, a Queen and a Knight", [...START_WAYS.Q, ...START_WAYS.N], [...ring(...line4("orth"), ...line4("diag")), ...N]],
    ["Archbishop, a Bishop and a Knight", [...START_WAYS.B, ...START_WAYS.N], [...ring(...line4("diag")), ...N]],
    ["Chancellor, a Rook and a Knight", [...START_WAYS.R, ...START_WAYS.N], [...ring(...line4("orth")), ...N]],
    ["Camel, 3 and 1", [own(["far", "L3"])], ring([1, 3])],
    ["Zebra, 3 and 2", [path(false, ["orth", 3], ["turn", 2])], ring([2, 3])],
    ["Giraffe, 4 and 1", [path(false, ["orth", 4], ["turn", 1])], ring([1, 4])],
    ["Dabbaba, 2 straight over anything", [own(["far", "x2"], ["dir", "orth"], ["jump", "yes"])], ring([2, 0])],
    ["Alfil, 2 diagonally over anything", [own(["far", "x2"], ["dir", "diag"], ["jump", "yes"])], ring([2, 2])],
    ["Squirrel, every square 2 away", [own(["far", "x2"], ["jump", "yes"]), own(["far", "L"])], ring([2, 0], [2, 1], [2, 2])],
    ["Nightrider", [own(["far", "LL"])], ring([1, 2], [2, 4])],
    ["Griffon, 1 diagonally and on like a Rook", [path(true, ["diag", 1], ["half", "any"])], ring([1, 1], [2, 1], [3, 1], [4, 1]).filter((k) => k !== "1,1" && k !== "1,-1" && k !== "-1,1" && k !== "-1,-1")],
    ["Horse of Chinese chess", [path(true, ["orth", 1], ["half", 1])], N],
    ["Elephant of Chinese chess", [own(["far", "x2"], ["dir", "diag"])], ring([2, 2])],
  ];
  test.each(by)("%s", (_, lines, to) => { expect(goes(whole(lines))).toEqual([...new Set(to)].sort()); });

  test("a Horse of Chinese chess is stopped by what stands beside it, and a Knight isn't", () => {
    const horse = made([path(true, ["orth", 1], ["half", 1])]), near: Put[] = [["P", "w", 5, 4]];
    expect(goes(horse, near)).toEqual(ring([1, 2]).filter((k) => k !== "2,1" && k !== "2,-1"));
    expect(goes("N", near)).toEqual(ring([1, 2]));
    expect(movesInWords(horse)!.join(" ")).toContain("pieces in the way block it");
  });
  test("a Grasshopper needs a piece in its line and lands right behind it", () => {
    const hopper = whole([own(["far", "any"], ["jump", "hop"])]);
    expect(goes(hopper)).toEqual([]);
    expect(goes(hopper, [["P", "w", 6, 4], ["P", "b", 4, 5], ["P", "b", 4, 6], ["P", "b", 4, 3], ["P", "w", 4, 2]])).toEqual(["0,2", "3,0"]);
    expect(goes(hopper, [["P", "w", 4, 1], ["P", "b", 6, 6], ["R", "b", 7, 7]])).toEqual(["0,-4", "3,3"]);
  });
  test("a Cannon slides, and takes over one piece", () => {
    const cannon = whole([own(["far", "any"], ["dir", "orth"], ["does", "move"]), own(["far", "any"], ["dir", "orth"], ["does", "take"], ["jump", "past"])]);
    expect(goes(cannon, [["P", "w", 4, 6], ["R", "b", 4, 8], ["R", "b", 6, 4]])).toEqual(["-1,0", "-2,0", "-3,0", "-4,0", "0,-1", "0,-2", "0,-3", "0,-4", "0,1", "0,4", "1,0"].sort());
  });
  test("a man from checkers takes by jumping over, again and again, and becomes a king", () => {
    const man = whole([own(["dir", "fdiag"], ["does", "move"]), own(["far", "2"], ["dir", "fdiag"], ["jump", "take"]), does("again", ["when", "cap"], ["next", "take"], ["often", "1"])]);
    let s = board(man, [["u:it", "w", 1, 3], ["P", "b", 2, 4], ["P", "b", 4, 4], ["P", "w", 0, 1]]);
    s = play(s, at(1, 3), at(3, 5));
    expect(s.board[2][4]).toBeNull();
    expect([s.turn, s.pendingHand]).toEqual(["w", at(3, 5)]);
    s = play(s, at(3, 5), at(5, 3));
    expect(s.board[4][4]).toBeNull();
    expect(s.turn).toBe("b");
  });
  test("over your own pieces only, or over enemies only", () => {
    const over = (whose: string) => made([own(["far", "any"], ["jump", "past"], ["whose", whose])]), both: Put[] = [["P", "w", 4, 5], ["P", "b", 5, 4]];
    expect(goes(over("mine"), both)).toEqual(["0,2", "0,3", "0,4"]);
    expect(goes(over("foes"), both)).toEqual(["2,0", "3,0", "4,0"]);
    whole([own(["far", "any"], ["jump", "past"], ["whose", "mine"])]);
  });
});

describe("what the new abilities do", () => {
  const walk = own(["far", "1"]);
  test("a bomb goes up with everything beside it, but never with a King", () => {
    const bomb = whole([walk, does("attack", ["when", "hit"], ["hit", "self"])]);
    const s = play({ ...board(bomb, [["u:it", "w", 4, 4], ["R", "b", 4, 8], ["N", "w", 5, 5], ["B", "b", 3, 3], ["N", "b", 6, 6]]), turn: "b" }, at(4, 8), at(4, 4));
    expect([s.board[4][4], s.board[5][5], s.board[3][3]]).toEqual([null, null, null]);
    expect(s.board[6][6]?.id).toBe("N");
  });
  test("a piece that takes its taker along", () => {
    const thorn = whole([walk, does("attack", ["when", "hit"], ["hit", "taker"])]);
    const s = play({ ...board(thorn, [["u:it", "w", 4, 4], ["R", "b", 4, 8], ["N", "w", 5, 5]]), turn: "b" }, at(4, 8), at(4, 4));
    expect([s.board[4][4], s.board[5][5]?.id]).toEqual([null, "N"]);
  });
  test("armor in front: a Rook ahead can't take it, one from the side can", () => {
    const knight = whole([walk, does("guard", ["who", "self"], ["gain", "front"])]);
    const s = { ...board(knight, [["u:it", "w", 4, 4], ["R", "b", 7, 4], ["R", "b", 4, 7]]), turn: "b" as Color };
    const takes = (r: number, c: number) => legalMovesFrom(s, at(r, c)).some((m) => m.to.r === 4 && m.to.c === 4);
    expect([takes(7, 4), takes(4, 7)]).toEqual([false, true]);
  });
  test("a push throws an enemy beside it further away", () => {
    const ram = whole([walk, does("team", ["then", "throw"], ["whose", "foes"], ["far", "2"], ["often", "1"])]);
    const s = play(board(ram, [["u:it", "w", 4, 4], ["R", "b", 5, 4]]), at(4, 4), at(7, 4), 0);
    expect([s.board[5][4], s.board[7][4]?.id]).toEqual([null, "R"]);
  });
  test("a magnet pulls the first enemy in its line right beside it", () => {
    const magnet = whole([walk, does("team", ["then", "pull"], ["far", "6"], ["often", "1"])]);
    const s = play(board(magnet, [["u:it", "w", 2, 4], ["R", "b", 7, 4], ["N", "w", 2, 6]]), at(2, 4), at(3, 4), 0);
    expect([s.board[7][4], s.board[3][4]?.id, s.board[2][6]?.id]).toEqual([null, "R", "N"]);
  });
  test("a freeze as long as you set it", () => {
    for (const turns of ["1", "2", "3", "4", "5", "6"]) {
      const ice = whole([walk, does("magic", ["does", "freeze"], ["turns", turns], ["far", "near"])]);
      const s = play(board(ice, [["u:it", "w", 4, 4], ["R", "b", 5, 5]]), at(4, 4), at(5, 5), 0);
      expect(s.board[5][5]?.frozen).toBe(+turns);
    }
  });
  test("two moves in one turn", () => {
    const fast = whole([walk, does("again", ["when", "after"], ["next", "any"], ["often", "3"])]);
    let s = board(fast, [["u:it", "w", 4, 4], ["P", "w", 0, 3]]);
    s = play(s, at(4, 4), at(5, 4));
    expect(s.turn).toBe("w");
    s = play(s, at(5, 4), at(6, 4));
    expect(s.turn).toBe("b");
  });
});

test("ten ways to move and three abilities in one piece still work", () => {
  const ways = [own(["far", "x2"], ["dir", "fwd"]), own(["dir", "E"]), own(["far", "3"], ["dir", "back"]), own(["far", "x4"], ["dir", "W"], ["jump", "yes"]), own(["far", "L"]), own(["far", "L3"]), path(false, ["orth", 3], ["turn", 2]), own(["far", "any"], ["dir", "NE"], ["does", "move"]), own(["far", "5"], ["dir", "SW"], ["does", "take"]), own(["far", "any"], ["dir", "NW"], ["jump", "hop"])];
  whole([...ways, does("attack", ["when", "hit"]), does("guard", ["gain", "shot"]), does("again")]);
});

test("a way made of steps says what it does, however it ends", () => {
  const griffon = made([path(true, ["diag", 1], ["half", "any"])]);
  expect(compileOption(griffon.options![0]).error).toBeUndefined();
  expect(goes(griffon, [["P", "w", 5, 5]])).toEqual(goes(griffon).filter((k) => { const [r, c] = k.split(",").map(Number); return !(r > 0 && c > 0); }));
});
