/**
 * Armor that breaks after one hit. What's expected here is worked out by hand from the rules, one test for
 * each thing it can meet.
 */
import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { planMove } from "../src/fx/plan";
import { sheetsFor, soundsFor } from "../src/fx/catalog";
import { sayMove } from "../src/game/ai/coach-facts";
import { Thinker } from "../src/game/ai/think";
import { isChoice, moveFor } from "../src/game/choose";
import type { MoveOption } from "../src/game/customMovement";
import { armorOf, crackedOf, legalMovesFrom, moveTargetsFrom } from "../src/game/moves";
import type { Power } from "../src/game/powers";
import { applyMove, gameStatus, initialStateFromDesign, positionKey } from "../src/game/rules";
import type { Design, GameState, PieceDef } from "../src/game/types";

type Dir = Extract<MoveOption["steps"][number]["direction"], { kind: "absolute" }>["dir"];
const way = (dir: Dir, distance: number | "unlimited" = 1): MoveOption =>
  ({ steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true }], kind: "move-or-capture", condition: "none" });
const does = (p: Partial<Power>): Power => ({ reach: "next", every: 0, ...p }) as Power;
const ARMOR = does({ does: "boost", whose: "self", gain: "front", sides: "F,R,B,L", breaks: true });
const piece = (id: string, more: Partial<PieceDef>): PieceDef => ({ id, name: id.slice(2), glyph: "T", facesForward: true, options: [way("any-orth")], ...more }) as PieceDef;
type Put = [string, "w" | "b", ...[number, number][]];
const game = (put: Put[], turn: "w" | "b" = "w", defs: PieceDef[] = [], more: Partial<Design> = {}): GameState => ({
  ...initialStateFromDesign({
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [piece("u:Tank", { abilities: [ARMOR] }), ...defs],
    placements: [["K", "w", [0, 0]], ["K", "b", [7, 7]], ...put].flatMap(([pieceId, color, ...at]) => (at as [number, number][]).map(([r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number])), ...more,
  } as Design), turn,
});
const go = (s: GameState, from: [number, number], to: [number, number], power?: number) => {
  const m = moveFor(s, { r: from[0], c: from[1] }, { r: to[0], c: to[1] }, power);
  if (!m || isChoice(m)) throw new Error(`no move from ${from} to ${to}`);
  return applyMove(s, m);
};
const kinds = (s: GameState, from: [number, number], to: [number, number]) => legalMovesFrom(s, { r: from[0], c: from[1] }).filter((m) => m.to.r === to[0] && m.to.c === to[1]).map((m) => m.kind ?? "goes");
const on = (s: GameState, r: number, c: number) => s.board[r][c];

test("the first hit breaks it: nobody moves, nothing is taken, and it's the other side's move", () => {
  const s = game([["R", "w", [4, 1]], ["u:Tank", "b", [4, 5]]]);
  expect(kinds(s, [4, 1], [4, 5])).toEqual(["crack"]);
  const hit = go(s, [4, 1], [4, 5]);
  expect(on(hit, 4, 1)?.id).toBe("R");
  expect(on(hit, 4, 5)).toMatchObject({ id: "u:Tank", color: "b", cracked: true });
  expect(hit.captured.w).toEqual([]);
  expect(hit.turn).toBe("b");
  // The second one takes it.
  const after = go({ ...hit, turn: "w" }, [4, 1], [4, 5]);
  expect(on(after, 4, 5)?.id).toBe("R");
  expect(after.captured.w.map((p) => p.id)).toEqual(["u:Tank"]);
});
test("from an open side it's taken at once, armor or not", () => {
  const front = piece("u:Front", { abilities: [{ ...ARMOR, sides: undefined }] });
  // Black's front is toward White, so the rook on d8's row comes from behind and the one below from the front.
  const s = game([["R", "w", [7, 3]], ["R", "w", [1, 3]], ["u:Front", "b", [4, 3]]], "w", [front]);
  expect(kinds(s, [7, 3], [4, 3])).toEqual(["goes"]);
  expect(kinds(s, [1, 3], [4, 3])).toEqual(["crack"]);
  // Broken from the front, it's gone on every side it was on.
  const hit = go(s, [1, 3], [4, 3]);
  expect(armorOf(hit, { r: 4, c: 3 })).toEqual([]);
  expect(crackedOf(hit, { r: 4, c: 3 })).toEqual([0]);
});
test("a Knight goes through it", () => {
  const s = game([["N", "w", [2, 4]], ["u:Tank", "b", [4, 5]]]);
  expect(kinds(s, [2, 4], [4, 5])).toEqual(["goes"]);
});
test("a shot breaks it, and one that can't be shot isn't hit at all", () => {
  const safe = piece("u:Safe", { abilities: [ARMOR, does({ does: "boost", whose: "self", gain: "shot" })] });
  const s = game([["A", "w", [2, 3]], ["u:Tank", "b", [4, 5]]]), t = game([["A", "w", [2, 3]], ["u:Safe", "b", [4, 5]]], "w", [safe]);
  expect(kinds(s, [2, 3], [4, 5])).toEqual(["crack"]);
  expect(kinds(t, [2, 3], [4, 5])).toEqual([]);
});
test("hitting several at once, the armored one stays and the others go", () => {
  const cannon = piece("u:Cannon", { abilities: [does({ does: "fire", reach: "line", dir: "orth", min: 1, hits: "line" })] });
  const s = game([["u:Cannon", "w", [1, 3]], ["P", "b", [3, 3]], ["u:Tank", "b", [5, 3]], ["R", "b", [6, 3]]], "w", [cannon]);
  const m = legalMovesFrom(s, { r: 1, c: 3 }).find((x) => x.kind === "powerFire");
  if (!m) throw new Error("it doesn't fire");
  const after = applyMove(s, m), said = moveLine(after, after.history[0]).said;
  expect([on(after, 3, 3), on(after, 6, 3)]).toEqual([null, null]);
  expect(on(after, 5, 3)).toMatchObject({ id: "u:Tank", cracked: true });
  expect(after.captured.w.map((p) => p.id).sort()).toEqual(["P", "R"]);
  expect(said).toContain("Pawn and Rook");
  expect(said).toEndWith("and breaks the armor of Tank on d6");
});
test("a hit doesn't end a check, and a king may hit too", () => {
  // The Tank on e2 checks the king on e1. Hitting it isn't enough, and the queen can't take it at once.
  const s = game([["Q", "w", [1, 0]], ["u:Tank", "b", [1, 4]]], "w", []);
  const near = { ...s, board: s.board.map((row) => row.slice()) };
  near.board[0][4] = near.board[0][0]; near.board[0][0] = null;
  expect(kinds(near, [1, 0], [1, 4])).toEqual([]);
  expect(kinds(near, [0, 4], [1, 4])).toEqual([]);
  expect(gameStatus(near).kind).toBe("playing");
  // One that doesn't attack the king can be hit by the king, who stays. It only goes away from him.
  const stone = piece("u:Stone", { abilities: [ARMOR], options: [way("S")] });
  const t = go(game([["u:Stone", "b", [1, 0]]], "w", [stone]), [0, 0], [1, 0]);
  expect(on(t, 0, 0)?.id).toBe("K");
  expect(on(t, 1, 0)?.cracked).toBe(true);
});
test("where you must take, a hit doesn't count as taking", () => {
  const s = game([["R", "w", [4, 1]], ["u:Tank", "b", [4, 5]], ["P", "b", [6, 1]]], "w", [], { rules: { mustTake: true } } as Partial<Design>);
  expect(kinds(s, [4, 1], [6, 1])).toEqual(["goes"]);
});
test("broken stays broken when it moves, and it's another position", () => {
  const s = go(game([["R", "w", [4, 1]], ["u:Tank", "b", [4, 5]]]), [4, 1], [4, 5]), moved = go(s, [4, 5], [5, 5]);
  expect(on(moved, 5, 5)?.cracked).toBe(true);
  const back = { ...s, board: s.board.map((row) => row.map((p) => (p?.cracked ? { id: p.id, color: p.color } : p))) };
  expect(positionKey(s)).not.toBe(positionKey(back));
});
test("a big piece has one armor for all of it", () => {
  const cart = piece("u:Cart", { abilities: [ARMOR], size: "square" } as Partial<PieceDef>);
  const s = game([["R", "w", [4, 1]], ["u:Cart", "b", [4, 5], [4, 6], [5, 5], [5, 6]]], "w", [cart]);
  const hit = go(s, [4, 1], [4, 5]);
  for (const [r, c] of [[4, 5], [4, 6], [5, 5], [5, 6]]) expect(on(hit, r, c)?.cracked).toBe(true);
  expect(hit.board.flat().filter((p) => p?.id === "u:Cart").length).toBe(4);
  const plan = planMove(s, hit)!;
  // The bits fly off its middle.
  expect(plan.cues.filter((c) => c.t === "sprite" && c.sheet === "glass")).toMatchObject([{ at: { r: 4.5, c: 5.5 } }]);
});
test("the board marks it, says it and shows it", () => {
  const s = game([["R", "w", [4, 1]], ["u:Tank", "b", [4, 5]]]), hit = go(s, [4, 1], [4, 5]);
  expect(moveTargetsFrom(s, { r: 4, c: 1 }).find((t) => t.square.c === 5 && t.square.r === 4)?.kind).toBe("rangedCapture");
  expect(armorOf(s, { r: 4, c: 5 })).toEqual([0, 1, 2, 3]);
  expect(moveLine(hit, hit.history[0])).toMatchObject({ did: "shoot", said: "White Rook b5 breaks the armor of Tank on f5" });
  expect(sayMove(hit.history[0], hit.registry)).toBe("Rook b5 breaks the armor of the Tank on f5");
  const plan = planMove(s, hit)!;
  expect(plan.motion["4,1"]).toMatchObject({ kind: "bump" });
  expect(plan.sounds.map((x) => x.name)).toEqual(["shatter"]);
  expect(sheetsFor(s.registry["u:Tank"])).toContain("glass");
  expect(soundsFor(s.registry["u:Tank"])).toContain("shatter");
  // A shot flies there first.
  const shot = game([["A", "w", [2, 3]], ["u:Tank", "b", [4, 5]]]), p = planMove(shot, go(shot, [2, 3], [4, 5]))!;
  expect(p.cues.some((c) => c.t === "fly")).toBe(true);
  expect(p.motion["2,3"]?.kind).not.toBe("bump");
});
test("the computer breaks the armor of what can't get away, and then takes it", () => {
  // On its last row there's nowhere behind it to go.
  const stone = piece("u:Stone", { abilities: [ARMOR], options: ["S", "SE", "SW"].map((d) => way(d as Dir, "unlimited")) });
  const think = (g: GameState) => new Thinker().choose(g, { ms: 400, depth: 5, random: 0, wobble: 0, openingSpread: 0 })!.move!;
  const s = game([["R", "w", [4, 0]], ["u:Stone", "b", [7, 0]], ["P", "b", [6, 7]], ["P", "b", [6, 6]]], "w", [stone]), first = think(s);
  expect(first).toMatchObject({ kind: "crack", to: { r: 7, c: 0 } });
  const second = think(go(applyMove(s, first), [6, 6], [5, 6]));
  expect(second.captured?.id).toBe("u:Stone");
});

test("what goes through armor, as a Knight does, takes at once from any side", () => {
  const pike = piece("u:Pike", { options: [way("any-orth", "unlimited")], abilities: [does({ does: "boost", whose: "self", gain: "pierce" })] });
  const front = piece("u:Front", { abilities: [does({ does: "boost", whose: "self", gain: "front" })] });
  const s = game([["u:Pike", "w", [4, 1]], ["u:Tank", "b", [4, 5]], ["R", "w", [1, 3]], ["u:Front", "b", [5, 3]], ["J", "b", [6, 1], [6, 2]]], "w", [pike, front]);
  expect(kinds(s, [4, 1], [4, 5])).toEqual(["goes"]);
  // A Juggernaut's front as well, though a Rook is stopped by any of them.
  expect(kinds(s, [4, 1], [6, 1])).toEqual(["goes"]);
  expect(kinds(s, [1, 3], [5, 3])).toEqual([]);
  expect(kinds(go({ ...s }, [4, 1], [4, 3]), [1, 3], [5, 3])).toEqual([]);
});
test("a Prism can't turn what's safe from it, on the way past it or beside it", () => {
  const rook = { options: [way("any-orth", "unlimited")] }, safe = piece("u:Safe", { ...rook, abilities: [does({ does: "boost", whose: "self", gain: "prism" })] }), plain = piece("u:Plain", rook);
  for (const [id, color] of [["u:Safe", "w"], ["u:Plain", "b"]] as const) {
    const s = game([["Y", "w", [4, 4]], [id, "w", [3, 0]]], "w", [safe, plain]);
    // It stops beside the Prism, and goes past it.
    expect(on(go(s, [3, 0], [3, 3]), 3, 3)?.color).toBe(color);
    expect(on(go(s, [3, 0], [3, 7]), 3, 7)?.color).toBe(color);
  }
});
