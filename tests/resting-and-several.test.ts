/** Ways to move that rest, and several pieces at once: what each does, and what happens where it meets everything else. */
import { describe, expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { isChoice, moveFor } from "../src/game/choose";
import type { MoveOption } from "../src/game/customMovement";
import { inShort, movesInWords } from "../src/game/explain";
import { inCheck, legalMovesFrom, moveTargetsFrom, powerMovesFrom } from "../src/game/moves";
import { estimatePiecePoints } from "../src/game/pieceValue";
import { readyLine, type Power } from "../src/game/powers";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { abilityCount, build, line, linesOf, partsOf, plainLine, problemWith, START_WAYS } from "../src/game/sentences";
import { sceneFor } from "../src/game/tryout";
import { answered } from "../src/game/talk";
import { checkSpell, readWish, vocabulary } from "../src/game/wish";
import { doubts } from "../src/game/wish-check";
import type { Design, GameRules, GameState, PieceDef, PieceId, Square } from "../src/game/types";
import { withRules } from "../src/game/game-rules";

type Put = [PieceId, "w" | "b", number, number];
const way = (dir: string, distance: number | "unlimited" = 1, more: Partial<MoveOption> = {}): MoveOption =>
  ({ kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true }], ...more }) as MoveOption;
const QUEEN = way("any-8", "unlimited");
/** Moves one square straight, and like a Queen every 3 turns. */
const ball = (more: Partial<PieceDef> = {}, rest: Partial<Power> = {}): PieceDef =>
  ({ id: "u:ball", name: "Ball", glyph: "b", facesForward: true, options: [way("any-orth")], abilities: [{ does: "dash", reach: "next", every: 3, options: [QUEEN], ...rest }], ...more }) as PieceDef;
const train = (p: Partial<Power>, more: Partial<PieceDef> = {}): PieceDef =>
  ({ id: "u:train", name: "Train", glyph: "t", facesForward: true, options: [way("any-orth")], abilities: [{ does: "leave", reach: "next", every: 1, pieces: ["P"], each: true, dir: "orth", ...p }], ...more }) as PieceDef;

const game = (defs: PieceDef[], puts: Put[], rules?: GameRules): GameState => {
  const d: Design = {
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: defs,
    placements: [["K", "w", 0, 7], ["K", "b", 7, 0], ...puts].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number]),
  };
  return initialStateFromDesign(rules ? withRules(d, rules) : d);
};
const at = (r: number, c: number): Square => ({ r, c });
const go = (s: GameState, from: Square, to: Square, power?: number, pick?: PieceId): GameState => {
  const m = moveFor(s, from, to, power, pick);
  if (!m || isChoice(m)) throw new Error(`no such move ${JSON.stringify([from, to, power, pick, m])}`);
  return applyMove(s, m);
};
/** Nobody waits for anything. */
const ready = (s: GameState): GameState => ({ ...s, board: s.board.map((row) => row.map((p) => { if (!p) return p; const { wait: _a, wait2: _b, wait3: _c, ...rest } = p; return rest; })) });
const can = (s: GameState, from: Square, to: Square) => legalMovesFrom(s, from).some((m) => m.to.r === to.r && m.to.c === to.c);
/** Every piece but the kings, as "wP 3,4". */
const all = (s: GameState) => s.board.flatMap((row, r) => row.flatMap((p, c) => (p && p.id !== "K" ? [`${p.color}${p.id.replace("u:", "")} ${r},${c}`] : []))).sort();
/** Black, and then White, step with their kings. */
const pass = (s: GameState): GameState => { const k = s.turn === "w" ? s.board[0][7]?.id === "K" ? [at(0, 7), at(1, 7)] : [at(1, 7), at(0, 7)] : s.board[7][0]?.id === "K" ? [at(7, 0), at(6, 0)] : [at(6, 0), at(7, 0)]; return go(s, k[0], k[1]); };

describe("a way to move that rests", () => {
  test("it's there on every third turn, and the piece still goes its other ways", () => {
    let s = game([ball()], [["u:ball", "w", 3, 3]]);
    expect(readyLine(s.board[3][3]!, ball())).toBe("Special move ready in 2 turns");
    expect([can(s, at(3, 3), at(4, 3)), can(s, at(3, 3), at(6, 3))]).toEqual([true, false]);
    s = pass(pass(pass(pass(s))));
    expect(readyLine(s.board[3][3]!, ball())).toBe("Special move ready");
    s = go(s, at(3, 3), at(5, 5));
    expect(readyLine(s.board[5][5]!, ball())).toBe("Special move ready in 2 turns");
    s = pass(pass(pass(s)));
    expect(can(s, at(5, 5), at(3, 3))).toBe(false);
    expect(can(pass(pass(s)), at(5, 5), at(3, 3))).toBe(true);
  });
  test("a step it could take anyway doesn't use it up", () => {
    const s = go(ready(game([ball()], [["u:ball", "w", 3, 3]])), at(3, 3), at(4, 3));
    expect(readyLine(s.board[4][3]!, ball())).toBe("Special move ready");
  });
  test("once a game is once a game, and a piece can have nothing but a way that rests", () => {
    const once = ball({ options: [] }, { every: 0 });
    let s = ready(game([once], [["u:ball", "w", 3, 3]]));
    expect(moveTargetsFrom(s, at(3, 3)).length).toBe(27);
    s = go(s, at(3, 3), at(3, 5));
    for (let i = 0; i < 9; i++) s = pass(s);
    expect(can(s, at(3, 5), at(3, 3))).toBe(false);
    expect(movesInWords(once)).toEqual(["Once a game, it goes any distance in any direction.", "Other pieces block its way."]);
  });
  test("ready, it gives check, and resting it doesn't", () => {
    const s = game([ball()], [["u:ball", "b", 5, 7]]);
    expect(inCheck(s, "w")).toBe(false);
    expect(inCheck(ready(s), "w")).toBe(true);
  });
  test("frozen it can't go, and its rest goes on", () => {
    const s = game([ball()], [["u:ball", "w", 3, 3]]);
    s.board[3][3] = { ...s.board[3][3]!, frozen: 3 };
    expect(moveTargetsFrom(s, at(3, 3))).toEqual([]);
    expect(pass(pass(s)).board[3][3]).toMatchObject({ frozen: 2, wait: 1 });
  });
  test("pushed, swapped or taken along, it hasn't gone anywhere itself, so its rest stays as it was", () => {
    const bully = (does: Partial<Power>): PieceDef => ({ id: "u:bully", name: "Bully", glyph: "x", options: [way("any-orth")], abilities: [{ reach: "next", every: 1, ...does } as Power] });
    const pushed = go(game([ball(), bully({ does: "throw", far: 3, whose: "both" })], [["u:bully", "w", 3, 2], ["u:ball", "b", 3, 3]]), at(3, 2), at(3, 6), 0);
    expect(pushed.board[3][6]).toMatchObject({ id: "u:ball", wait: 2 });
    const swapped = go(game([ball(), bully({ does: "swap" })], [["u:bully", "w", 3, 2], ["u:ball", "w", 3, 3]]), at(3, 2), at(3, 3), 0);
    expect(swapped.board[3][2]).toMatchObject({ id: "u:ball", wait: 1 });
    const along = go(game([ball(), bully({ does: "along", pieces: ["u:ball"] })], [["u:bully", "w", 3, 2], ["u:ball", "w", 3, 3]]), at(3, 2), at(4, 2));
    expect(along.board[4][3]).toMatchObject({ id: "u:ball", wait: 1 });
  });
  test("turned to the other side or brought in, it keeps the way and starts resting", () => {
    const charmer: PieceDef = { id: "u:charm", name: "Charmer", glyph: "c", options: [way("any-orth")], abilities: [{ does: "turn", reach: "next", every: 1 }] };
    const s = go(ready(game([ball(), charmer], [["u:charm", "w", 3, 2], ["u:ball", "b", 3, 3]])), at(3, 2), at(3, 3), 0);
    expect(s.board[3][3]).toMatchObject({ color: "w", raisedOnce: true });
    expect(can(pass(s), at(3, 3), at(6, 3))).toBe(false);
    expect([s, pass(pass(s))].map((x) => x.board[3][3]!.wait)).toEqual([1, undefined]);
  });
  test("a Prism beside it turns it, and it waits on as before", () => {
    const s = go(game([ball()], [["u:ball", "w", 3, 3], ["Y", "b", 5, 4]]), at(3, 3), at(4, 3));
    expect(s.board[4][3]).toMatchObject({ color: "b", wait: 1 });
  });
  test("in a turn of two moves it can be used once, and rests from the end of the turn", () => {
    const s = go(ready(game([ball()], [["u:ball", "w", 3, 3]], { turns: { w: 2, b: 1 } })), at(3, 3), at(3, 6));
    expect(s.turn).toBe("w");
    expect(can(s, at(3, 6), at(6, 6))).toBe(false);
    expect(go(s, at(3, 6), at(4, 6)).board[4][6]!.wait).toBe(2);
  });
  test("it takes, goes again, turns into another piece at the far end and sets off what blows up, like any move", () => {
    const def = ball({ promotes: ["Q"], abilities: [...ball().abilities!, { does: "again", reach: "next", every: 1, when: "take" }] });
    const s = go(ready(game([def], [["u:ball", "w", 3, 3], ["R", "b", 5, 5]])), at(3, 3), at(5, 5));
    expect([s.turn, s.pendingHand]).toEqual(["w", at(5, 5)]);
    expect(can(s, at(5, 5), at(6, 5))).toBe(true);
    const end = go(ready(game([def], [["u:ball", "w", 3, 3]])), at(3, 3), at(7, 7));
    expect(end.board[7][7]).toEqual({ id: "Q", color: "w" });
    const bomb: PieceDef = { id: "u:bomb", name: "Bomb", glyph: "o", options: [way("any-orth")], abilities: [{ does: "burst", reach: "next", every: 1, hits: "one" }] };
    expect(all(go(ready(game([ball(), bomb], [["u:ball", "w", 3, 3], ["u:bomb", "b", 5, 5]])), at(3, 3), at(5, 5)))).toEqual([]);
  });
  test("a Juggernaut and a Barricade are as safe from it as from any piece", () => {
    const s = ready(game([ball()], [["u:ball", "w", 2, 3], ["J", "b", 5, 3], ["J", "b", 5, 4], ["X", "b", 2, 6]]));
    expect([can(s, at(2, 3), at(4, 3)), can(s, at(2, 3), at(5, 3)), can(s, at(2, 3), at(2, 5))]).toEqual([true, false, true]);
  });
});

describe("several pieces at once", () => {
  const takenBy = (def: PieceDef, puts: Put[] = []) => { const s = game([def], [["u:train", "w", 3, 3], ["R", "b", 7, 3], ...puts]); return go(pass(s), at(7, 3), at(3, 3)); };
  test("a train that's taken leaves four pawns around it", () => {
    const s = takenBy(train({}));
    expect(all(s)).toEqual(["bR 3,3", "wP 2,3", "wP 3,2", "wP 3,4", "wP 4,3"]);
    expect(moveLine(s, s.history.at(-1)!).said).toBe("Black Rook d8 takes Train on d4, and Pawn is left on d5, d3, c4 and e4");
    expect(movesInWords(train({}))!.at(-1)).toBe("When it's taken, it leaves a Pawn on all 4 sides of it, wherever there's room.");
  });
  test("a square that's taken or off the board is left out", () => {
    expect(all(takenBy(train({}), [["N", "w", 3, 2], ["B", "b", 2, 3]]))).toEqual(["bB 2,3", "bR 3,3", "wN 3,2", "wP 3,4", "wP 4,3"]);
    const corner = game([train({ dir: "all" })], [["u:train", "w", 0, 0], ["R", "b", 5, 0]]);
    expect(all(go(pass(corner), at(5, 0), at(0, 0)))).toEqual(["bR 0,0", "wP 0,1", "wP 1,0", "wP 1,1"]);
  });
  test("a pawn is never put where it would be stuck", () => {
    const s = game([train({ dir: "all" })], [["u:train", "w", 6, 4], ["R", "b", 6, 1]]);
    expect(all(go(pass(s), at(6, 1), at(6, 4))).filter((x) => x.startsWith("wP")).map((x) => x.slice(3))).toEqual(["5,3", "5,4", "5,5", "6,3", "6,5"]);
  });
  test("put down on a turn: any of the squares sets it off, they come all together, and it rests", () => {
    const hive = train({ does: "summon", every: 5 });
    const s = ready(game([hive], [["u:train", "w", 3, 3], ["N", "w", 4, 3]]));
    const moves = powerMovesFrom(s, at(3, 3));
    expect(moves.length).toBe(1);
    for (const to of [at(2, 3), at(3, 2), at(3, 4)]) expect(all(go(s, at(3, 3), to, 0))).toEqual(["wN 4,3", "wP 2,3", "wP 3,2", "wP 3,4", "wtrain 3,3"]);
    expect(moveFor(s, at(3, 3), at(4, 3), 0)).toBeNull();
    expect(go(s, at(3, 3), at(2, 3), 0).board[3][3]!.wait).toBe(4);
    const full = ready(game([hive], [["u:train", "w", 3, 3], ["N", "w", 4, 3], ["N", "w", 2, 3], ["N", "w", 3, 2], ["N", "w", 3, 4]]));
    expect(powerMovesFrom(full, at(3, 3))).toEqual([]);
  });
  test("what's put down has no abilities of its own, unless it's said, and leaves nothing behind when it's taken", () => {
    const hive = train({ does: "summon", every: 1, pieces: ["u:two"], dir: "side" }), two: PieceDef = { ...train({}), id: "u:two", name: "Two" };
    const s = go(ready(game([hive, two], [["u:train", "w", 3, 3], ["R", "b", 7, 2]])), at(3, 3), at(3, 2), 0);
    expect(all(s)).toEqual(["bR 7,2", "wtrain 3,3", "wtwo 3,2", "wtwo 3,4"]);
    expect(all(go(s, at(7, 2), at(3, 2)))).toEqual(["bR 3,2", "wtrain 3,3", "wtwo 3,4"]);
  });
  test("a Prism turns each of them that lands beside it", () => {
    const hive = train({ does: "summon", every: 1, dir: "side" });
    expect(all(go(ready(game([hive], [["u:train", "w", 3, 3], ["Y", "w", 3, 5]])), at(3, 3), at(3, 2), 0))).toEqual(["bP 3,4", "wP 3,2", "wY 3,5", "wtrain 3,3"]);
  });
  test("they can stand in the way of a check, and it's one move of the turn", () => {
    const hive = train({ does: "summon", every: 1 });
    const s = ready(game([hive], [["u:train", "w", 1, 5], ["R", "b", 0, 0]]));
    expect(inCheck(s, "w")).toBe(true);
    const next = go(s, at(1, 5), at(0, 5), 0);
    expect([inCheck(next, "w"), next.turn]).toEqual([false, "b"]);
  });
  test("it goes up in a blast, and leaves them where the smoke clears", () => {
    const bomb: PieceDef = { id: "u:bomb", name: "Bomb", glyph: "o", options: [way("any-orth")], abilities: [{ does: "burst", reach: "next", every: 1, hits: "blast" }] };
    const s = game([train({}), bomb], [["u:train", "w", 3, 3], ["u:bomb", "w", 3, 4], ["R", "b", 7, 4], ["N", "w", 2, 3]]);
    expect(all(go(pass(s), at(7, 4), at(3, 4)))).toEqual(["wP 2,3", "wP 3,2", "wP 3,4", "wP 4,3"]);
  });
  test("one single square around it can be named", () => {
    expect(all(takenBy(train({ dir: "NE" })))).toEqual(["bR 3,3", "wP 4,4"]);
  });
});

describe("made by hand and by the Wizard", () => {
  const queen = START_WAYS.Q.map((l) => ({ ...l, v: { ...l.v, when: "3" } }));
  test("a way that rests is a sentence like the other ways, and one of the three abilities", () => {
    const lines = [...START_WAYS.P, ...queen], def = { ...ball(), ...build(lines, false) } as PieceDef;
    expect(plainLine(queen[0])).toBe("It moves or takes any distance, any way, every 3 turns.");
    expect(def.abilities).toEqual([{ does: "dash", reach: "next", every: 3, options: [QUEEN] }]);
    expect(def.options!.length).toBe(build(START_WAYS.P, false).options!.length);
    expect(linesOf(def).lines.at(-1)).toEqual(queen[0]);
    expect(abilityCount(lines)).toBe(1);
    expect(problemWith([...lines, line("again"), line("magic"), line("place")], false)).toBe("A piece has room for 3 abilities, and a move that rests is one of them.");
  });
  test("its card says it, and it's worth more the more often it can", () => {
    const def = (every: number) => ({ ...ball(), abilities: [{ ...ball().abilities![0], every }] });
    expect(movesInWords(ball())).toEqual(["It goes 1 square in a straight line.", "Every 3 turns, it goes any distance in any direction.", "Other pieces block its way."]);
    expect(inShort(ball())).toBe("1 square in a straight line and more");
    expect(estimatePiecePoints(def(2))).toBeGreaterThan(estimatePiecePoints(def(10)));
    expect(estimatePiecePoints(def(10))).toBeGreaterThan(estimatePiecePoints(ball({ abilities: [] })));
  });
  test("the board of the piece maker shows it ready, and where several go", () => {
    const def = { ...ball(), ...build([...START_WAYS.K, ...queen], false) } as PieceDef;
    expect(sceneFor(def, [...START_WAYS.K, ...queen], START_WAYS.K.length).marks.length).toBeGreaterThan(10);
    // The question that "Several at once" brings up stands right under it.
    for (const when of ["turn", "hit"]) { const parts = partsOf(line("place", { when, far: "each" })); expect(parts.indexOf("dir")).toBe(parts.indexOf("far") + 1); }
    const place = line("place", { far: "each", dir: "diag" }), lines = [...START_WAYS.K, place];
    expect(sceneFor({ ...ball(), ...build(lines, false) } as PieceDef, lines, lines.length - 1).marks.length).toBe(4);
  });
  test("he reads the players' own words", () => {
    const said = (t: string) => readWish(t)?.lines.map((l) => plainLine(l)).slice(1);
    expect(readWish("a ball that moves like a pawn and once in 3 turns it can move like a queen")!.lines.at(-1)).toEqual(queen[0]);
    expect(said("a train that moves like a knight and when it is captured it leaves 4 pawns around it")).toEqual(["When it's taken, it leaves a Pawn on all 4 sides of it."]);
    expect(said("a queen bee that moves like a king and puts pawns on all four corners every 10 turns")).toEqual(["Instead of moving, it puts down a new Pawn on all 4 corners of it, every 10 turns."]);
    // Something that rests by itself is still that.
    expect(said("moves like a knight and shoots an enemy every 3 turns")?.[0]).toContain("it hits one enemy");
    const was = readWish("a ball that moves like a pawn")!, more = readWish("every 3 turns it can move like a queen", was)!;
    expect(more.lines).toEqual([...was.lines, queen[0]]);
    expect(readWish("make it every 5 turns", more)!.lines.at(-1)!.v.when).toBe("5");
  });
  test("what the Wizard answers is checked: a path can rest too, and nothing goes over three abilities", () => {
    const path = { k: "path", v: { does: "both", when: "3" }, steps: [{ dir: "diag", far: 2 }, { dir: "turn", far: 1 }] };
    expect(checkSpell({ lines: [...START_WAYS.K, path] })!.lines.at(-1)!.v.when).toBe("3");
    expect(checkSpell({ lines: [...START_WAYS.K, { ...path, v: { when: "999" } }] })!.lines.at(-1)!.v.when).toBe("3");
    const four = checkSpell({ lines: [...START_WAYS.K, ...queen, { k: "attack", v: {} }, { k: "magic", v: {} }, { k: "guard", v: {} }] })!;
    expect(abilityCount(four.lines)).toBe(3);
    expect(checkSpell({ lines: [...START_WAYS.K, { k: "place", v: { when: "hit", what: "P", far: "each", dir: "N" } }] })!.lines[1].v.dir).toBe("fwd");
    expect(vocabulary()).toContain('"orth" on all 4 sides of it');
  });
  test("picking how it moves keeps the way that rests, and losing it is noticed", () => {
    const lines = [...START_WAYS.K, ...queen];
    expect(answered(lines, { say: "Like a Knight", ways: START_WAYS.N })).toEqual([...START_WAYS.N, ...queen]);
    expect(doubts("make it look scary", { structure: false, lines: START_WAYS.K }, lines).length).toBe(1);
  });
});

describe("carrying", () => {
  /** Moves any distance straight, and takes others along. */
  const car = (p: Partial<Power> = {}, more: Partial<PieceDef> = {}): PieceDef =>
    ({ id: "u:car", name: "Car", glyph: "c", facesForward: true, options: [way("any-orth", "unlimited")], abilities: [{ does: "along", reach: "next", every: 1, pieces: ["P"], ...p }], ...more }) as PieceDef;
  const EVERYONE = { all: true, near: true } as const;
  test("one comes along, or everyone beside it, each on its own side", () => {
    const puts: Put[] = [["u:car", "w", 2, 3], ["P", "w", 2, 2], ["P", "w", 2, 4], ["N", "w", 1, 3]];
    expect(all(go(game([car()], puts), at(2, 3), at(4, 3)))).toEqual(["wN 1,3", "wP 2,4", "wP 4,2", "wcar 4,3"]);
    expect(all(go(game([car({ all: true })], puts), at(2, 3), at(4, 3)))).toEqual(["wN 1,3", "wP 4,2", "wP 4,4", "wcar 4,3"]);
    expect(all(go(game([car({ all: true, pieces: undefined })], puts), at(2, 3), at(4, 3)))).toEqual(["wN 3,3", "wP 4,2", "wP 4,4", "wcar 4,3"]);
  });
  test("the move says where each of them went", () => {
    const s = game([car({ all: true })], [["u:car", "w", 2, 3], ["P", "w", 2, 2], ["P", "w", 2, 4]]), after = go(s, at(2, 3), at(4, 3));
    const said = moveLine(after, after.history.at(-1)!).said;
    expect(said.match(/, and the piece from \w\d goes along to \w\d/g)?.length).toBe(2);
    expect(movesInWords(car(EVERYONE)).join(" ")).toContain("One with no room on its side gets off on the nearest free square beside it.");
  });
  test("they set off together, so one may land where another stood, and one that stays is in the way", () => {
    const s = game([car({ all: true }, { options: [way("any-orth")] })], [["u:car", "w", 3, 3], ["P", "w", 2, 2], ["P", "w", 3, 2], ["P", "w", 4, 2]]);
    expect(all(go(s, at(3, 3), at(2, 3)))).toEqual(["wP 1,2", "wP 2,2", "wP 3,2", "wcar 2,3"]);
    const shut = game([car({ all: true }, { options: [way("any-orth")] })], [["u:car", "w", 3, 3], ["P", "w", 2, 2], ["P", "w", 3, 2], ["P", "w", 4, 2], ["R", "b", 1, 2]]);
    expect(all(go(shut, at(3, 3), at(2, 3)))).toEqual(["bR 1,2", "wP 2,2", "wP 3,2", "wP 4,2", "wcar 2,3"]);
  });
  test("with no room on its side one stays behind, or gets off close by, and never where a pawn is stuck", () => {
    const puts: Put[] = [["u:car", "w", 2, 3], ["P", "w", 2, 2], ["R", "b", 5, 2]];
    expect(all(go(game([car()], puts), at(2, 3), at(5, 3)))).toEqual(["bR 5,2", "wP 2,2", "wcar 5,3"]);
    const near = go(game([car({ near: true })], puts), at(2, 3), at(5, 3)).history.at(-1)!.mate!.to;
    expect([at(4, 2), at(6, 2)]).toContainEqual(near);
    // To the last row: everyone gets off before it.
    const s = go(game([car(EVERYONE)], [["u:car", "w", 2, 3], ["P", "w", 2, 2], ["P", "w", 2, 4], ["P", "w", 1, 3]]), at(2, 3), at(7, 3));
    expect(all(s)).toEqual(["wP 6,2", "wP 6,3", "wP 6,4", "wcar 7,3"]);
  });
  test("one that's still beside it stays where it is", () => {
    const s = game([car(EVERYONE, { options: [way("any-orth")] })], [["u:car", "w", 3, 3], ["P", "w", 4, 2], ["R", "b", 5, 2]]);
    expect(all(go(s, at(3, 3), at(4, 3)))).toEqual(["bR 5,2", "wP 4,2", "wcar 4,3"]);
  });
  test("a frozen piece doesn't come, and a rest and a shield go along as they are", () => {
    const s = game([car({ ...EVERYONE, pieces: undefined }), ball()], [["u:car", "w", 3, 3], ["u:ball", "w", 3, 2], ["R", "w", 3, 4], ["B", "w", 2, 2]]);
    s.board[3][4] = { ...s.board[3][4]!, frozen: 2 };
    s.board[2][2] = { ...s.board[2][2]!, shield: 2 };
    const wait = s.board[3][2]!.wait, after = go(s, at(3, 3), at(5, 3));
    expect(after.board[3][4]?.id).toBe("R");
    expect(after.board[4][2]).toMatchObject({ id: "B" });
    expect(after.board[4][2]!.shield).toBeGreaterThan(0);
    expect(after.board[5][2]).toMatchObject({ id: "u:ball", wait: wait! - 1 });
  });
  test("one level only: a friend that carries too doesn't bring its own", () => {
    const s = game([car({ all: true, pieces: ["u:van"] }), car({ all: true }, { id: "u:van", name: "Van" })], [["u:car", "w", 3, 3], ["u:van", "w", 3, 2], ["P", "w", 3, 1]]);
    expect(all(go(s, at(3, 3), at(5, 3)))).toEqual(["wP 3,1", "wcar 5,3", "wvan 5,2"]);
  });
  test("a King, a Prism and a Juggernaut never ride along", () => {
    const s = game([car({ ...EVERYONE, pieces: undefined })], [["u:car", "w", 1, 6], ["S", "w", 1, 5]]);
    const after = go(s, at(1, 6), at(4, 6));
    expect(after.board[0][7]?.id).toBe("K");
  });
  test("it's a choice under Come along, and one that was there already says what it said", () => {
    const old = line("team", { then: "along", who: "P" }), full = line("team", { then: "along", who: "P", many: "all", room: "near" });
    expect(plainLine(old)).toBe("When it moves, a Pawn beside it comes along.");
    expect(build([...START_WAYS.R, old], false).abilities).toEqual([{ does: "along", reach: "next", every: 1, pieces: ["P"] }]);
    const def = { ...car(), ...build([...START_WAYS.R, full], false) } as PieceDef;
    expect(def.abilities).toEqual([{ does: "along", reach: "next", every: 1, pieces: ["P"], all: true, near: true }]);
    expect(linesOf(def).lines.at(-1)).toEqual(full);
    expect(plainLine(full)).toBe("When it moves, a Pawn beside it comes along. It brings all of them, and one with no room gets off on the nearest free square beside it.");
    expect(estimatePiecePoints(def)).toBeGreaterThan(estimatePiecePoints(car({}, { options: def.options })));
    expect(sceneFor(def, [...START_WAYS.R, full], START_WAYS.R.length).lit.length).toBe(3);
  });
  test("the Wizard's words and the plain reader know it", () => {
    const said = (t: string) => readWish(t)?.lines.find((l) => l.k === "team")?.v;
    expect(said("a car that moves like a rook and carries a pawn along")).toMatchObject({ then: "along", who: "P" });
    expect(said("a car that moves like a rook and carries a pawn along")!.many).toBeUndefined();
    expect(said("a car that moves like a rook and carries all pieces beside it and drops them off")).toMatchObject({ then: "along", many: "all", room: "near" });
    expect(vocabulary()).toContain("all of them");
  });
});

test("the Wizard can add a second ability to a piece with a way that rests", () => {
  const was = [{ k: "own", v: { does: "both", far: "L" } }, { k: "own", v: { does: "both", far: "any", dir: "all", when: "3" } }, { k: "place", v: { when: "hit", far: "each", dir: "orth", what: "P" } }];
  const all = { k: "team", v: { then: "along", who: "", many: "all", room: "near" } };
  const s = checkSpell({ lines: [...was, all] })!;
  expect(s.missing).toBeUndefined();
  expect(s.lines.map((l) => l.k)).toEqual(["own", "own", "place", "team"]);
  // It has its three now, so a fourth doesn't go in.
  expect(checkSpell({ lines: [...was, all, { k: "guard", v: {} }] })!.lines).toHaveLength(4);
});
