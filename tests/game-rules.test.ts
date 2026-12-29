import { expect, test } from "bun:test";
import { validateDesign } from "../src/game/design";
import { designKey } from "../src/game/design-key";
import { moveNote, rulesInWords, waysToWin } from "../src/game/explain";
import { canBeKing, KNOWN_RULES, rulesProblem, withRules } from "../src/game/game-rules";
import { gameAnswered } from "../src/game/game-talk";
import { checkGame, gameAsAnswer } from "../src/game/game-wish";
import { allLegalMoves, takes } from "../src/game/moves";
import { buildRegistry, PIECE_LIBRARY } from "../src/game/pieces";
import { applyMove, gameStatus, initialStateFromDesign, outcomeOf, replayMoves, startProblem } from "../src/game/rules";
import { isStandardChess, standardDesign } from "../src/game/standard";
import { goalSquares, markGoals, squaresProblem } from "../src/game/squares";
import { swapPiece } from "../src/game/templates";
import { Thinker, levelFor } from "../src/game/ai/think";
import { designProblem, refereeMove } from "../src/lib/match-rules";
import type { Color, Design, GameRules, GameState, PieceId } from "../src/game/types";

/** A board from a picture, White at the bottom. Capitals are White's. */
const board = (picture: string, rules?: GameRules, more: Partial<Design> = {}): Design => {
  const lines = picture.trim().split(/\s+/), rows = lines.length;
  return withRules({
    rows, cols: lines[0].length, customPieces: [], reserves: { w: {}, b: {} },
    placements: lines.flatMap((l, i) => [...l].flatMap((x, c) => (x === "." ? [] : [{ r: rows - 1 - i, c, pieceId: x.toUpperCase() as PieceId, color: (x === x.toUpperCase() ? "w" : "b") as Color }]))), ...more,
  }, rules);
};
const at = (s: string) => ({ r: Number(s[1]) - 1, c: s.charCodeAt(0) - 97 });
const go = (s: GameState, ...moves: string[]) => moves.reduce((x, m) => {
  const [a, b] = [at(m.slice(0, 2)), at(m.slice(2))];
  const it = allLegalMoves(x).find((y) => y.from?.r === a.r && y.from.c === a.c && y.to.r === b.r && y.to.c === b.c);
  if (!it) throw new Error(`${m} isn't possible`);
  return applyMove(x, it);
}, s);
const start = (d: Design) => initialStateFromDesign(d);
const std = (r: GameRules) => withRules(standardDesign(), r);

test("a game without rules of its own is what it always was", () => {
  const d = standardDesign(), s = start(d);
  expect([s.rules, s.left, s.checks, s.goals, s.kingless]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  expect(withRules(d, { open: undefined, turns: { w: 1, b: 1 } })).toEqual(d);
  expect(isStandardChess(d)).toBe(true);
  expect(isStandardChess(std({ checks: 3 }))).toBe(false);
  expect(designKey(std({ checks: 3 }))).not.toBe(designKey(d));
  expect(rulesInWords(d)[0]).toBe("Trap the other side's King so it can't get away, and you win. That's checkmate.");
});

test("getting somewhere first wins", () => {
  const hill = go(start(board("k.... ..... ..... .K... .....", { goal: { who: "king", where: "middle" } })), "b2c3");
  expect(gameStatus(hill)).toEqual({ kind: "won", winner: "w", how: "goal" });
  expect(outcomeOf(gameStatus(hill))).toEqual({ result: "w", reason: "goal" });
  // Any piece, to the far side.
  const race = board("..... P.... ..... ....p .....", { royals: [], goal: { who: "any", where: "far" } });
  expect(gameStatus(go(start(race), "a4a5"))).toMatchObject({ winner: "w", how: "goal" });
  // Squares of its own for each side.
  let marked = board("k.... ..... ..... ..... K...R", { goal: { who: "R", where: "marked" } });
  expect(validateDesign(marked, buildRegistry([]))).toContain("Mark the squares");
  marked = markGoals(markGoals(marked, [at("e3")], true, "b"), [at("e4")], true, "w");
  expect(validateDesign(marked, buildRegistry([]))).toBeNull();
  expect(gameStatus(go(start(marked), "e1e3")).kind).toBe("playing");
  expect(gameStatus(go(start(marked), "e1e4"))).toMatchObject({ winner: "w", how: "goal" });
  expect(startProblem(markGoals(marked, [at("e1")], true))).toContain("already stands");
});

test("checks are counted, and the third one wins", () => {
  let s = start(board("k...... ....... ....... ....... ....... ....... K.....R", { checks: 2 }));
  s = go(s, "g1g7", "a7b6");
  expect(s.checks).toEqual({ w: 1, b: 0 });
  s = go(s, "g7g6");
  expect(gameStatus(s)).toEqual({ kind: "won", winner: "w", how: "checks" });
});

test("a king can be taken where nobody has to answer a check", () => {
  let s = start(board("k.... ..... ..... ..... K...R", { open: true }));
  s = go(s, "e1e5");
  expect(gameStatus(s)).toEqual({ kind: "playing", check: false });
  s = go(s, "a5a4", "e5e4", "a4a3", "e4e3", "a3a2");
  expect(gameStatus(go(s, "a1a2"))).toMatchObject({ kind: "royal-loss", winner: "w" });
});

test("without kings the last one with pieces wins, or the first without", () => {
  const all = board("p.... ..... ..... ..... R....", { royals: [] }), lose = board("p.... ..... ..... ..... R....", { royals: [], lose: true });
  expect(gameStatus(go(start(all), "a1a5"))).toMatchObject({ winner: "w", how: "no-pieces" });
  expect(gameStatus(go(start(lose), "a1a5"))).toMatchObject({ winner: "b", how: "lost-all" });
  // One side only.
  const horde = board("k.... ..... ..... PPPPP .....", { royals: ["K"] });
  expect(validateDesign(horde, buildRegistry([]))).toBeNull();
  expect(waysToWin(horde)).toContain("White has no king. Black wins by taking all of White's pieces.");
  expect(validateDesign(withRules(horde, undefined), buildRegistry([]))).toBe("White has no king. Add one, or pick another way to win.");
});

test("another piece can be the king, and there can be two", () => {
  const d = board("n...k ..... ..... ..... N...K", { royals: ["N"] });
  const s = start(d);
  expect(s.registry.N.royal).toBe(true);
  expect(s.registry.K.royal).toBe(false);
  expect(waysToWin(d)[0]).toContain("Knight");
  const two = board("k...k ..... ..... ..... K..RK");
  expect(validateDesign(two, buildRegistry([]))).toBeNull();
  // Both of them have to stay safe.
  expect(gameStatus(go(start(two), "d1d5"))).toEqual({ kind: "playing", check: true });
  expect(canBeKing(PIECE_LIBRARY.J)).toBe(false);
  expect(canBeKing(PIECE_LIBRARY.Q)).toBe(true);
});

test("a turn can be more than one move, and a check ends it", () => {
  let s = start(std({ turns: { w: 2, b: 2, first: 1 } }));
  expect(s.left).toBe(1);
  s = go(s, "e2e4");
  expect([s.turn, s.left]).toEqual(["b", 2]);
  expect(moveNote(s)).toBe(", 2 left this turn");
  s = go(s, "e7e5");
  expect([s.turn, s.left]).toEqual(["b", 1]);
  s = go(s, "f7f6");
  expect([s.turn, s.left]).toEqual(["w", 2]);
  s = go(s, "d1h5");
  expect([s.turn, s.left]).toEqual(["b", 2]);
  // Played again from its moves, it's the same position.
  const again = replayMoves(s.history, start(std({ turns: { w: 2, b: 2, first: 1 } })));
  expect([again.turn, again.left, again.repeats]).toEqual([s.turn, s.left, s.repeats]);
});

test("whoever can take has to", () => {
  const s = go(start(std({ royals: [], lose: true, mustTake: true, stuck: "wins" })), "e2e4", "d7d5");
  const moves = allLegalMoves(s);
  expect(moves.length).toBe(1);
  expect(moves.every(takes)).toBe(true);
  expect(moveNote(s)).toBe(", and you have to take");
});

test("a taken piece goes to the hand of who took it, or blows up", () => {
  let s = go(start(std({ keep: true })), "e2e4", "d7d5", "e4d5");
  expect(s.reserves.w.P).toBe(1);
  s = go(s, "d8d5");
  const drops = allLegalMoves(go(s, "a2a3")).filter((m) => m.kind === "drop");
  expect(drops.length).toBeGreaterThan(20);
  // Never where a pawn couldn't move any more.
  expect(drops.some((m) => m.to.r === 0)).toBe(false);
  const boom = go(start(std({ open: true, blast: true })), "g1f3", "a7a6", "f3g5", "a6a5", "g5f7");
  expect(gameStatus(boom)).toMatchObject({ kind: "royal-loss", winner: "w" });
  // The pawns beside it are still there, as in Atomic chess.
  expect([boom.board[6][4]?.id, boom.board[6][6]?.id, boom.board[7][5]]).toEqual(["P", "P", null]);
});

test("no move left can win or lose", () => {
  const stale = (stuck?: "loses" | "wins") => gameStatus(go(start(board("k... ..Q. .... ...K", stuck && { stuck })), "d1d2"));
  expect(stale().kind).toBe("stalemate");
  expect(stale("loses")).toEqual({ kind: "won", winner: "w", how: "stuck" });
  expect(stale("wins")).toEqual({ kind: "won", winner: "b", how: "stuck" });
});

test("rules from someone else are looked at first", () => {
  expect(rulesProblem(std({ checks: 3 }))).toBeNull();
  for (const bad of [{ checks: 99 }, { turns: { w: 50, b: 1 } }, { nonsense: true }, { goal: { who: "king", where: "moon" } }, []]) expect(rulesProblem({ rules: bad as never })).not.toBeNull();
  expect(designProblem({ ...standardDesign(), rules: { turns: { w: 0, b: 1 } } })).not.toBeNull();
  expect(designProblem(std({ checks: 3 }))).toBeNull();
  expect(squaresProblem({ rows: 8, cols: 8, squares: [{ r: 1, c: 1, is: "goal", for: "x" as never }] })).not.toBeNull();
  // The referee of an online game keeps the turn where it belongs.
  const d = std({ turns: { w: 2, b: 2 } }), first = allLegalMoves(start(d))[0], said = refereeMove(d, [], first, "w");
  expect(said.ok && said.nextTurn).toBe("w");
});

test("a piece that takes a king's place takes its rules along", () => {
  const d = swapPiece(std({ royals: ["K"], goal: { who: "K", where: "far" } }), "K", PIECE_LIBRARY.N);
  expect(d.rules).toEqual({ royals: ["N"], goal: { who: "N", where: "far" } });
});

test("the computer plays by all of them", () => {
  for (const { name, rules } of KNOWN_RULES) {
    const s = start(std(rules)), got = new Thinker().choose(s, { ...levelFor(s, "easy"), ms: 300 });
    expect([name, !!got?.move]).toEqual([name, true]);
  }
  // It takes the way that wins at once.
  const near = start(board("..k.. ..... .K... ..... rr...", { goal: { who: "king", where: "middle" } }));
  expect(gameStatus(applyMove(near, new Thinker().choose(near, { ...levelFor(near, "medium"), wobble: 0 })!.move))).toMatchObject({ how: "goal", winner: "w" });
});

test("the Wizard writes the same rules, and reads them back", () => {
  const P8 = Array(8).fill("P"), rows = [["R", "N", "B", "Q", "K", "B", "N", "R"], P8];
  const wish = (rules: unknown, more = {}) => { const g = checkGame({ name: "x", size: [8, 8], rows, black: null, rules, pieces: [], ...more }); if (typeof g === "string") throw new Error(g); return g.design; };
  expect(wish({ goal: { who: "king", where: "middle" } }).rules).toEqual({ goal: { who: "king", where: "middle" } });
  expect(wish({ win: "lose", mustTake: true, stuck: "wins" }).rules).toEqual({ royals: [], lose: true, mustTake: true, stuck: "wins" });
  expect(wish({ win: "take", blast: true }).rules).toEqual({ open: true, blast: true });
  expect(wish({ turns: [2, 1] }).rules).toEqual({ turns: { w: 2, b: 1 } });
  expect(wish({ checks: 3, nonsense: 4, stuck: "maybe" }).rules).toEqual({ checks: 3 });
  const stars = wish({ goal: { who: "any", where: { white: [[8, 4]], black: [[1, 4]] } } }, { rows: [["", "", "", "", "K", "", "", ""], P8] });
  expect(goalSquares(stars).map((s) => [s.r, s.c, s.for])).toEqual([[0, 3, "b"], [7, 3, "w"]]);
  const horde = wish({ kings: "black" }, { rows: [P8, P8, P8], black: rows });
  expect(horde.placements.filter((p) => p.pieceId === "K").length).toBe(1);
  expect(horde.rules).toEqual({ royals: ["K"] });
  expect(wish({ kings: "many" }, { rows: [["R", "N", "B", "K", "K", "B", "N", "R"], P8] }).placements.filter((p) => p.pieceId === "K").length).toBe(4);
  for (const d of [stars, horde, ...KNOWN_RULES.map((k) => std(k.rules))]) {
    const back = checkGame(gameAsAnswer(d, "x"), d);
    expect(typeof back === "string" ? back : back.design.rules).toEqual(d.rules!);
    expect(typeof back === "string" ? back : back.design.squares).toEqual(d.squares!);
  }
  // An answer to what he asked changes one of them and leaves the others.
  const got = gameAnswered(std({ checks: 3, turns: { w: 2, b: 2 } }), "x", undefined, { say: "Five", rules: { checks: 5 } });
  expect(typeof got === "string" ? got : got.design.rules).toEqual({ checks: 5, turns: { w: 2, b: 2 } });
  const off = gameAnswered(std({ checks: 3 }), "x", undefined, { say: "None", rules: { checks: null } });
  expect(typeof off === "string" ? off : off.design.rules).toBeUndefined();
});
