import { describe, expect, test } from "bun:test";
import type { MoveOption } from "@/game/customMovement";
import { isChoice, moveFor } from "@/game/choose";
import { movesInWords } from "@/game/explain";
import { legalMovesFrom, moveTargetsFrom, powerMovesFrom } from "@/game/moves";
import { buildRegistry } from "@/game/pieces";
import { estimatePiecePoints, materialDiff } from "@/game/pieceValue";
import { isPowerMove, readyLine, SELF, type Power } from "@/game/powers";
import { applyMove, gameStatus, initialStateFromDesign, positionKey, replayMoves } from "@/game/rules";
import { boardCode } from "@/game/ai/training";
import { draftId } from "@/game/design";
import type { Design, GameState, Move, PieceDef, PieceId, Square } from "@/game/types";
import { currentState, refereeMove } from "@/lib/match-rules";

type Put = [PieceId, "w" | "b", number, number];
const STEP: MoveOption = { kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: 1, jumps: false, captures: true }] };
const piece = (more: Partial<PieceDef>): PieceDef => ({ id: "u:it", name: "It", glyph: "i", facesForward: true, options: [STEP], ...more });
const withPower = (power: Power) => piece({ power });
const design = (def: PieceDef, puts: Put[]): Design => ({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [def],
  placements: [["K", "w", 0, 4], ["K", "b", 7, 4], ...puts].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number]),
});
const game = (def: PieceDef, puts: Put[]) => initialStateFromDesign(design(def, puts));
const at = (r: number, c: number): Square => ({ r, c });
const play = (s: GameState, from: Square, to: Square, power = false, pick?: PieceId) => {
  const m = moveFor(s, from, to, power ? 0 : undefined, pick);
  if (!m || isChoice(m)) throw new Error(`no such move ${JSON.stringify([from, to, power, pick])}`);
  return applyMove(s, m);
};
/** Both kings step back and forth, so that turns go by. */
const wait = (s: GameState, turns: number) => {
  for (let i = 0; i < turns * 2; i++) {
    const [home, out] = s.turn === "w" ? [at(0, 4), at(0, 3)] : [at(7, 4), at(7, 3)];
    s = s.board[home.r][home.c]?.id === "K" ? play(s, home, out) : play(s, out, home);
  }
  return s;
};

describe("take any piece once a game", () => {
  const def = withPower({ does: "take", reach: "anywhere", every: 0 });
  const puts: Put[] = [["u:it", "w", 1, 0], ["u:it", "b", 6, 7], ["Q", "b", 7, 3], ["P", "b", 6, 0], ["J", "b", 7, 0], ["J", "b", 7, 1]];
  const s = game(def, puts);
  test("it can take any of them but the king, its own kind, and what armour protects", () => {
    expect(powerMovesFrom(s, at(1, 0)).map((m) => m.captured!.id).sort()).toEqual(["P", "Q"]);
  });
  test("it stays where it is, that's the whole turn, and it works only once", () => {
    const next = play(s, at(1, 0), at(7, 3), true);
    expect(next.board[7][3]).toBeNull();
    expect(next.board[1][0]).toMatchObject({ id: "u:it", wait: -1 });
    expect(next.turn).toBe("b");
    expect(next.captured.w.map((p) => p.id)).toEqual(["Q"]);
    expect(powerMovesFrom(wait(play(next, at(7, 4), at(7, 3)), 0), at(1, 0))).toEqual([]);
    expect(readyLine(next.board[1][0]!, def)).toBe("Power used");
  });
  test("a tap without the power never uses it, and it threatens nothing", () => {
    expect(moveFor(s, at(1, 0), at(7, 3))).toBeNull();
    expect(moveTargetsFrom(s, at(1, 0)).some((t) => t.square.r === 7)).toBe(false);
    expect(gameStatus(game(def, [["u:it", "w", 1, 0]]))).toEqual({ kind: "playing", check: false });
  });
  test("it can save its king from checkmate", () => {
    const mated: Put[] = [["R", "b", 0, 0], ["R", "b", 1, 7]];
    expect(gameStatus(game(piece({}), [...mated, ["u:it", "w", 5, 5]])).kind).toBe("checkmate");
    const saved = game(def, [...mated, ["u:it", "w", 5, 5]]);
    expect(gameStatus(saved)).toEqual({ kind: "playing", check: true });
    expect(powerMovesFrom(saved, at(5, 5)).map((m) => m.to)).toEqual([at(0, 0)]);
  });
});

describe("bring back a lost piece", () => {
  const def = withPower({ does: "return", reach: "next", every: 0 });
  const start = game(def, [["u:it", "w", 3, 3], ["Q", "w", 4, 7], ["P", "w", 1, 0], ["R", "b", 7, 7], ["R", "b", 7, 0]]);
  test("nothing to bring back until something is lost, then a choice, then never the same piece again", () => {
    expect(powerMovesFrom(start, at(3, 3))).toEqual([]);
    let s = play(start, at(0, 4), at(0, 3));
    s = play(s, at(7, 7), at(4, 7)); // takes the Queen
    s = play(s, at(0, 3), at(0, 4));
    s = play(s, at(7, 0), at(1, 0)); // and the Pawn
    const asked = moveFor(s, at(3, 3), at(2, 3), 0);
    expect(asked && isChoice(asked) ? asked.options.sort() : null).toEqual(["P", "Q"]);
    expect(materialDiff(s, "w")).toBe(-10);
    s = play(s, at(3, 3), at(2, 3), true, "Q");
    expect(s.board[2][3]).toEqual({ id: "Q", color: "w", raisedOnce: true });
    expect(s.captured.b.map((p) => p.id)).toEqual(["P"]);
    expect(materialDiff(s, "w")).toBe(-1);
  });
  test("only the pieces its maker names", () => {
    const only = { ...def, power: { ...def.power!, pieces: ["R"] } };
    const s = { ...game(only, [["u:it", "w", 3, 3]]), captured: { w: [], b: [{ id: "Q", color: "w" as const }, { id: "R", color: "w" as const }] } };
    expect(new Set(powerMovesFrom(s, at(3, 3)).map((m) => m.resurrectPieceId))).toEqual(new Set(["R"]));
  });
});

describe("summon every few turns", () => {
  const def = withPower({ does: "summon", reach: "next", every: 3, pieces: ["P", "N"] });
  test("ready on its third turn, and again three turns after it was used", () => {
    let s = game(def, [["u:it", "w", 3, 3]]);
    const ready = () => powerMovesFrom(s, at(3, 3)).length > 0;
    expect([ready(), readyLine(s.board[3][3]!, def)]).toEqual([false, "Power ready in 2 turns"]);
    s = wait(s, 1);
    expect([ready(), readyLine(s.board[3][3]!, def)]).toEqual([false, "Power ready next turn"]);
    s = wait(s, 1);
    expect([ready(), readyLine(s.board[3][3]!, def)]).toEqual([true, "Power ready"]);
    s = play(play(s, at(3, 3), at(3, 4), true, "N"), at(7, 4), at(7, 3));
    expect(s.board[3][4]).toEqual({ id: "N", color: "w", raisedOnce: true });
    expect(ready()).toBe(false);
    s = wait(s, 1);
    expect(ready()).toBe(false);
    s = wait(s, 1);
    expect(ready()).toBe(true);
    expect(materialDiff(s, "w")).toBe(3);
  });
  test("a waiting power makes it another position", () => {
    const s = game(def, [["u:it", "w", 3, 3]]);
    expect(positionKey(s)).not.toBe(positionKey({ ...s, board: wait(s, 2).board }));
  });
  test("a copy of itself has no power, and a pawn can't land on the far row", () => {
    const clone = withPower({ does: "summon", reach: "next", every: 1, pieces: [SELF, "P"] });
    let s = game(clone, [["u:it", "w", 6, 1]]);
    expect(powerMovesFrom(s, at(6, 1)).filter((m) => m.to.r === 7).map((m) => m.resurrectPieceId)).toEqual(["u:it", "u:it", "u:it"]);
    s = play(play(s, at(6, 1), at(5, 1), true, "u:it"), at(7, 4), at(7, 5));
    expect(powerMovesFrom(s, at(5, 1))).toEqual([]);
    expect(powerMovesFrom(s, at(6, 1)).length).toBeGreaterThan(0);
  });
});

describe("a hop that needs a piece to hop over, and a far side of its own", () => {
  const go = (dir: "N" | "NE" | "NW", kind: MoveOption["kind"], step: Partial<MoveOption["steps"][number]>): MoveOption =>
    ({ kind, condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance: 1, jumps: false, captures: true, ...step }] });
  const roo = piece({
    name: "Roo", promotes: ["N", "B"],
    options: [go("N", "move-only", { distance: 2, jumps: true, over: true }), go("NE", "capture-only", {}), go("NW", "capture-only", {})],
  });
  const to = (s: GameState, from: Square) => legalMovesFrom(s, from).map((m) => `${m.to.r}${m.to.c}${m.promotion ?? ""}`).sort();
  test("it hops over either side's piece, onto an empty square, and not otherwise", () => {
    expect(to(game(roo, [["u:it", "w", 1, 2]]), at(1, 2))).toEqual([]);
    for (const c of ["w", "b"] as const) expect(to(game(roo, [["u:it", "w", 1, 2], ["P", c, 2, 2]]), at(1, 2))).toEqual(["32"]);
    expect(to(game(roo, [["u:it", "w", 1, 2], ["P", "b", 2, 2], ["P", "b", 3, 2]]), at(1, 2))).toEqual([]);
    expect(to(game(roo, [["u:it", "w", 1, 2], ["P", "b", 2, 3]]), at(1, 2))).toEqual(["23"]);
  });
  test("at the far end it turns into a Knight or a Bishop, by hopping or by taking", () => {
    const s = game(roo, [["u:it", "w", 5, 0], ["P", "b", 6, 0], ["u:it", "w", 6, 6], ["R", "b", 7, 7]]);
    expect(to(s, at(5, 0))).toEqual(["70B", "70N"]);
    expect(to(s, at(6, 6))).toEqual(["77B", "77N"]);
    expect(play(s, at(5, 0), at(7, 0), false, "N").board[7][0]).toEqual({ id: "N", color: "w" });
  });
  test("Black goes the other way", () => {
    const s = { ...game(roo, [["u:it", "b", 2, 0], ["P", "w", 1, 0]]), turn: "b" as const };
    expect(to(s, at(2, 0))).toEqual(["00B", "00N"]);
  });
  test("in words", () => {
    expect(movesInWords(roo)).toEqual([
      "It hops exactly 2 squares straight forward, only when there's a piece to hop over, but it can't capture that way.",
      "It goes 1 square diagonally forward, but only to capture.",
      "When it gets to the far side, it turns into a Knight or a Bishop.",
    ]);
  });
});

describe("freeze, turn, blow up, shield, swap places and teleport", () => {
  const frozen: Power = { does: "freeze", reach: "anywhere", every: 1 };
  const to = (s: GameState, from: Square) => powerMovesFrom(s, from).map((m) => `${m.to.r}${m.to.c}`).sort();
  const near: Put[] = [["u:it", "w", 3, 3], ["R", "b", 4, 4], ["P", "w", 3, 4], ["N", "w", 2, 2], ["Y", "b", 2, 4], ["X", "b", 4, 3]];

  test("a frozen piece can't move, take or give check for two of its turns, and then it can", () => {
    // The Rook gives check from the side of the board until it freezes.
    let s = game(withPower(frozen), [["u:it", "w", 2, 0], ["R", "b", 0, 7]]);
    expect(gameStatus(s)).toEqual({ kind: "playing", check: true });
    s = play(s, at(2, 0), at(0, 7), true);
    expect([s.board[0][7]!.frozen, readyLine(s.board[0][7]!, s.registry.R)]).toEqual([2, "Frozen for 2 turns"]);
    expect(legalMovesFrom(s, at(0, 7))).toEqual([]);
    expect(gameStatus({ ...s, turn: "w" })).toEqual({ kind: "playing", check: false });
    s = play(s, at(7, 4), at(7, 3));
    expect(readyLine(s.board[0][7]!, s.registry.R)).toBe("Frozen for one more turn");
    expect(to(s, at(2, 0))).toEqual([]); // not again while it lasts
    s = play(s, at(0, 4), at(1, 4)); // off the Rook's line before it thaws
    s = play(s, at(7, 3), at(7, 4));
    expect(s.board[0][7]).toEqual({ id: "R", color: "b" });
    expect(legalMovesFrom({ ...s, turn: "b" }, at(0, 7)).length).toBeGreaterThan(0);
  });
  test("a frozen Rook doesn't castle, and a frozen piece keeps its power for later", () => {
    const s = game(piece({}), [["R", "w", 0, 7], ["R", "w", 0, 0]]);
    s.board[0][7] = { ...s.board[0][7]!, frozen: 1 };
    expect(legalMovesFrom(s, at(0, 4)).filter((m) => m.kind === "castle").map((m) => m.to)).toEqual([at(0, 2)]);
    const f = game(withPower(frozen), [["u:it", "w", 3, 3], ["R", "b", 5, 0]]);
    f.board[3][3] = { ...f.board[3][3]!, frozen: 2 };
    expect(powerMovesFrom(f, at(3, 3))).toEqual([]);
  });
  test("a turned piece plays for the other side, without a power, and counts for both", () => {
    const s = game(withPower({ does: "turn", reach: "next", every: 0 }), [...near, ["u:it", "b", 3, 2]]);
    expect(to(s, at(3, 3))).toEqual(["44"]); // not its own kind, the Prism or the Barricade
    const next = play(s, at(3, 3), at(4, 4), true);
    expect(next.board[4][4]).toEqual({ id: "R", color: "w", raisedOnce: true });
    expect([materialDiff(next, "w"), materialDiff(next, "b")]).toEqual([10, -10]);
    // A pawn would be stuck on the far row.
    expect(to(game(withPower({ does: "turn", reach: "next", every: 0 }), [["u:it", "w", 6, 1], ["P", "b", 6, 0], ["P", "b", 6, 2]]), at(6, 1))).toEqual(["60", "62"]);
  });
  test("a blast takes both sides around it and the piece itself, but no King, Prism or shield", () => {
    const def = withPower({ does: "blast", reach: "next", every: 0 });
    const s = game(def, near);
    s.board[2][2] = { ...s.board[2][2]!, shield: 1 };
    const [m] = powerMovesFrom(s, at(3, 3));
    expect(m.blown!.map((b) => b.piece.id).sort()).toEqual(["P", "R", "X", "u:it"]);
    const next = applyMove(s, m);
    expect(next.board.flat().filter(Boolean).map((p) => p!.id).sort()).toEqual(["K", "K", "N", "Y"]);
    expect([next.captured.w.map((p) => p.id).sort(), next.captured.b.map((p) => p.id).sort()]).toEqual([["R", "X"], ["P", "u:it"]]);
    expect(next.taken!.length).toBe(4);
    // Beside a king, and not when it would open a line to its own.
    expect(powerMovesFrom(game(def, [["u:it", "w", 6, 4]]), at(6, 4))[0].blown!.length).toBe(1);
    expect(powerMovesFrom(game(def, [["u:it", "w", 3, 4], ["R", "b", 5, 4]]), at(3, 4))).toEqual([]);
  });
  test("both halves of a pair go, wherever the other one is", () => {
    const s = game(withPower({ does: "blast", reach: "next", every: 0 }), [["u:it", "w", 3, 1], ["V", "b", 4, 0], ["V", "b", 4, 7]]);
    expect(powerMovesFrom(s, at(3, 1))[0].blown!.map((b) => `${b.square.r}${b.square.c}`)).toEqual(["31", "40", "47"]);
  });
  test("nothing takes a shielded piece for two of the other side's turns", () => {
    const def = withPower({ does: "shield", reach: "next", every: 0 });
    let s = game(def, [["u:it", "w", 3, 5], ["Q", "w", 3, 6], ["N", "b", 5, 5]]);
    expect(to(s, at(3, 5))).toEqual(["35", "36"]); // itself as well
    s = play(s, at(3, 5), at(3, 6), true);
    const takes = () => legalMovesFrom({ ...s, turn: "b" }, at(5, 5)).some((m) => m.to.r === 3 && m.to.c === 6);
    expect([takes(), readyLine(s.board[3][6]!, s.registry.Q)]).toEqual([false, "Shielded for 2 turns"]);
    s = wait(s, 1);
    expect([takes(), readyLine(s.board[3][6]!, s.registry.Q)]).toEqual([false, "Shielded for one more turn"]);
    s = wait(s, 1);
    expect([takes(), s.board[3][6]]).toEqual([true, { id: "Q", color: "w" }]);
  });
  test("a shield goes along when the piece moves", () => {
    const s = game(withPower(frozen), [["R", "w", 3, 4], ["u:it", "w", 1, 0]]);
    s.board[3][4] = { ...s.board[3][4]!, shield: 2 };
    expect(play(s, at(3, 4), at(3, 7)).board[3][7]).toEqual({ id: "R", color: "w", shield: 1 });
  });
  test("two of its own trade places, and then its power waits where it now stands", () => {
    const s = game(withPower({ does: "swap", reach: "anywhere", every: 3 }), [["u:it", "w", 3, 3], ["Q", "w", 5, 5], ["P", "b", 6, 6]]);
    s.board[3][3] = { id: "u:it", color: "w" };
    expect(to(s, at(3, 3))).toEqual(["55"]); // not the King
    const next = play(s, at(3, 3), at(5, 5), true);
    expect([next.board[3][3], next.board[5][5]]).toEqual([{ id: "Q", color: "w" }, { id: "u:it", color: "w", wait: 2 }]);
  });
  test("it teleports to any empty square, and takes nothing there", () => {
    const s = game(withPower({ does: "teleport", reach: "anywhere", every: 0 }), [["u:it", "w", 3, 3], ["Q", "b", 5, 5]]);
    expect(to(s, at(3, 3)).length).toBe(60);
    const next = play(s, at(3, 3), at(6, 6), true);
    expect([next.board[3][3], next.board[6][6]]).toEqual([null, { id: "u:it", color: "w", wait: -1 }]);
  });
  test("in words", () => {
    const say = (does: Power["does"], reach: Power["reach"], more: Partial<Power> = {}) => movesInWords(withPower({ does, reach, every: 0, ...more }))![1];
    expect([say("freeze", "near"), say("turn", "next"), say("turn", "next", { pieces: ["P"] }), say("blast", "next"), say("shield", "next"), say("swap", "anywhere"), say("teleport", "line")]).toEqual([
      "Once a game, instead of moving, it can freeze any enemy piece up to 3 squares away.",
      "Once a game, instead of moving, it can turn any enemy piece next to it to your side.",
      "Once a game, instead of moving, it can turn a Pawn next to it to your side.",
      "Once a game, instead of moving, it can blow itself up.",
      "Once a game, instead of moving, it can shield itself or one of your pieces next to it.",
      "Once a game, instead of moving, it can swap places with any of your pieces anywhere on the board.",
      "Once a game, instead of moving, it can teleport to any empty square in a straight or diagonal line from it.",
    ]);
  });
  test("online, a blast and a freeze play back the same", () => {
    for (const [power, target] of [[{ does: "blast", reach: "next", every: 0 }, at(3, 3)], [frozen, at(4, 4)]] as [Power, Square][]) {
      const d = design(withPower(power), near);
      const start = initialStateFromDesign(d);
      const m = powerMovesFrom(start, at(3, 3)).find((x) => x.to.r === target.r && x.to.c === target.c)!;
      const sent = JSON.parse(JSON.stringify(m)) as Move;
      const ruled = refereeMove(d, [], sent, "w");
      expect(ruled.ok).toBe(true);
      expect(positionKey(currentState(d, [sent]))).toBe(positionKey(applyMove(start, m)));
      expect(refereeMove(d, [], { ...sent, to: at(0, 0) }, "w").ok).toBe(false);
    }
  });
});

test("powers in words, one sentence for each thing to know", () => {
  const say = (p: Power) => movesInWords(withPower(p))!.slice(1);
  expect(say({ does: "take", reach: "anywhere", every: 0 })).toEqual([
    "Once a game, instead of moving, it can take any piece anywhere on the board.",
    "A King is safe from that, and so is a piece with the same power.",
  ]);
  expect(say({ does: "return", reach: "next", every: 2, pieces: ["Q"] })).toEqual([
    "Every 2 turns, instead of moving, it can bring back a Queen next to it.",
    "Each piece comes back only once.",
  ]);
  expect(say({ does: "summon", reach: "next", every: 5, pieces: ["P", "N"] })).toEqual(["Every 5 turns, instead of moving, it can summon a Pawn or a Knight next to it."]);
});

test("a power makes a piece worth more, and one the rules don't know is left out", () => {
  const plain = estimatePiecePoints(piece({}));
  for (const p of [{ does: "take", reach: "anywhere", every: 0 }, { does: "summon", reach: "next", every: 5, pieces: ["P"] }] as Power[])
    expect(estimatePiecePoints(withPower(p))).toBeGreaterThan(plain);
  const odd = { does: "explode", reach: "next", every: 0 } as unknown as Power;
  expect(buildRegistry([withPower(odd)])["u:it"].power).toBeUndefined();
  for (const every of [-1, 0.5, 500]) expect(buildRegistry([withPower({ does: "take", reach: "next", every })])["u:it"].power).toBeUndefined();
});

test("online, the referee allows a ready power, refuses a used one, and a saved game plays back the same", () => {
  const def = withPower({ does: "summon", reach: "next", every: 0, pieces: ["P", "N"] });
  const d = design(def, [["u:it", "w", 3, 3]]);
  // As it comes over the line and out of the database.
  const sent = (m: Move) => JSON.parse(JSON.stringify(m)) as Move;
  const start = initialStateFromDesign(d);
  const summon = powerMovesFrom(start, at(3, 3)).find((m) => m.resurrectPieceId === "N")!;
  const first = refereeMove(d, [], sent(summon), "w");
  expect(first.ok && first.move.resurrectPieceId).toBe("N");
  const reply = legalMovesFrom(applyMove(start, summon), at(7, 4))[0];
  const history = [summon, reply].map(sent);
  expect(refereeMove(d, history, sent(summon), "w").ok).toBe(false);
  const s = currentState(d, history);
  expect(positionKey(s)).toBe(positionKey(replayMoves([summon, reply], start)));
  expect(legalMovesFrom(s, at(3, 3)).some(isPowerMove)).toBe(false);
});

test("the computer starts learning anew when a piece's power changes", () => {
  const ids = (def: PieceDef) => { const d = design(def, [["u:it", "w", 0, 0]]); return [draftId(d), boardCode(d)]; };
  const [plain, once, twice] = [ids(piece({})), ids(withPower({ does: "take", reach: "anywhere", every: 0 })), ids(withPower({ does: "take", reach: "anywhere", every: 2 }))];
  for (const i of [0, 1]) expect(new Set([plain[i], once[i], twice[i]]).size).toBe(3);
});
