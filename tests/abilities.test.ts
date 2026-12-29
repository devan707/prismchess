import { describe, expect, test } from "bun:test";
import type { MoveOption } from "@/game/customMovement";
import { choiceTitle, isChoice, moveFor } from "@/game/choose";
import { movesInWords } from "@/game/explain";
import { allLegalMoves, legalMovesFrom, mayStay, moveTargetsFrom, powerMovesFrom, secondStepLine } from "@/game/moves";
import { buildRegistry } from "@/game/pieces";
import { estimatePiecePoints } from "@/game/pieceValue";
import { abilitiesOf, readyLine, SELF, TOOK, type Power } from "@/game/powers";
import { applyMove, gameStatus, initialStateFromDesign } from "@/game/rules";
import type { Design, GameState, PieceDef, PieceId, Square } from "@/game/types";

type Put = [PieceId, "w" | "b", number, number];
const way = (dir: string, distance: number | "unlimited" = 1, more: Partial<MoveOption> = {}): MoveOption =>
  ({ kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true }], ...more }) as MoveOption;
const piece = (abilities: Power[], more: Partial<PieceDef> = {}): PieceDef => ({ id: "u:it", name: "It", glyph: "i", facesForward: true, options: [way("any-8")], abilities, ...more });
const design = (defs: PieceDef | PieceDef[], puts: Put[]): Design => ({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [defs].flat(),
  placements: [["K", "w", 0, 4], ["K", "b", 7, 4], ...puts].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }) as Design["placements"][number]),
});
const game = (defs: PieceDef | PieceDef[], puts: Put[]) => initialStateFromDesign(design(defs, puts));
const at = (r: number, c: number): Square => ({ r, c });
const play = (s: GameState, from: Square, to: Square, power?: number, pick?: PieceId) => {
  const m = moveFor(s, from, to, power, pick);
  if (!m || isChoice(m)) throw new Error(`no such move ${JSON.stringify([from, to, power, pick, m])}`);
  return applyMove(s, m);
};
const on = (s: GameState, r: number, c: number) => { const p = s.board[r][c]; return p ? `${p.color}${p.id}` : null; };
const BASE = { reach: "next", every: 1 } as const;
const FIRE: Power = { does: "fire", reach: "line", every: 3, dir: "orth", min: 1, hits: "line" };

describe("what players asked for", () => {
  test("a dragon whose fire takes a whole row or column, and then rests", () => {
    const def = piece([FIRE]);
    const s = game(def, [["u:it", "w", 3, 0], ["P", "b", 3, 2], ["N", "w", 3, 3], ["R", "b", 3, 5], ["B", "b", 5, 0]]);
    // It's first ready on its third turn.
    expect(readyLine(s.board[3][0]!, def)).toBe("Power ready in 2 turns");
    const ready = { ...s, board: s.board.map((row) => row.map((p) => (p?.id === "u:it" ? { id: p.id, color: p.color } : p))) } as GameState;
    expect(powerMovesFrom(ready, at(3, 0)).map((m) => `${m.to.r}${m.to.c}`).sort()).toEqual(["32", "35", "50"]);
    const next = play(ready, at(3, 0), at(3, 5), 0);
    expect([on(next, 3, 0), on(next, 3, 2), on(next, 3, 3), on(next, 3, 5), on(next, 5, 0)]).toEqual(["wu:it", null, "wN", null, "bB"]);
    expect(next.captured.w.map((p) => p.id).sort()).toEqual(["P", "R"]);
    expect(next.board[3][0]!.wait).toBe(2);
    expect(movesInWords(def)!.slice(-3)).toEqual(["Every 3 turns, instead of moving, it can hit every enemy in the line at once, any distance away in a straight line. It stays where it is.", "It goes over other pieces.", "A King is safe from that."]);
  });
  test("a shapeshifter becomes what it takes, and a king takes without changing", () => {
    const def = piece([{ does: "grow", ...BASE, pieces: [TOOK] }]);
    const s = play(game(def, [["u:it", "w", 3, 3], ["Q", "b", 4, 4]]), at(3, 3), at(4, 4));
    expect(on(s, 4, 4)).toBe("wQ");
  });
  test("back to a Pawn after taking, and any piece at the far end, a player's own as well", () => {
    const own = piece([], { id: "u:own", name: "Own" });
    const def = piece([{ does: "grow", ...BASE, pieces: ["P"] }], { promotes: ["Q", "u:own"] });
    const s = game([def, own], [["u:it", "w", 3, 3], ["u:it", "w", 6, 0], ["B", "b", 4, 4]]);
    expect(on(play(s, at(3, 3), at(4, 4)), 4, 4)).toBe("wP");
    const ask = moveFor(s, at(6, 0), at(7, 0))!;
    expect(isChoice(ask) && ask.options).toEqual(["Q", "u:own"]);
    expect(on(play(s, at(6, 0), at(7, 0), undefined, "u:own"), 7, 0)).toBe("wu:own");
    expect(movesInWords(def)!.at(-1)).toBe("When it gets to the far side, it turns into a Queen or an Own.");
  });
  test("a zombie's bite: the victim is a zombie now, and the biter stays", () => {
    const def = piece([{ does: "bite", ...BASE, pieces: [SELF] }], { name: "Zombie" });
    const s = play(game(def, [["u:it", "w", 3, 3], ["R", "b", 4, 4]]), at(3, 3), at(4, 4));
    expect([on(s, 3, 3), on(s, 4, 4), s.turn]).toEqual(["wu:it", "wu:it", "b"]);
    expect(s.captured.w.map((p) => p.id)).toEqual(["R"]);
  });
  test("a bitten king is just taken: nothing turns it", () => {
    const def = piece([{ does: "bite", ...BASE, pieces: [SELF] }]);
    expect(gameStatus(game(def, [["u:it", "b", 1, 4]]))).toMatchObject({ check: true });
  });
  test("an archer that builds a tower and brings a piece back", () => {
    const tower: PieceDef = { id: "u:tower", name: "Tower", glyph: "t", immobile: true, falls: "any", abilities: [{ does: "boost", ...BASE, gain: "far" }] };
    const def = piece([{ does: "summon", reach: "next", every: 0, pieces: ["u:tower"] }, { does: "return", reach: "next", every: 0 }], { rangedCapture: { spec: { leaps: [{ dr: -1, dc: 0 }, { dr: -2, dc: 0 }] }, timing: "before" } as PieceDef["rangedCapture"] });
    const s = game([def, tower], [["u:it", "w", 3, 3], ["P", "b", 6, 3]]);
    expect(moveFor(s, at(3, 3), at(6, 3))).toBeNull();
    const next = play(s, at(3, 3), at(3, 2), 0);
    expect(on(next, 3, 2)).toBe("wu:tower");
    const back = applyMove(next, legalMovesFrom(next, at(7, 4))[0]);
    // Beside the tower it shoots one square further.
    expect(on(play(back, at(3, 3), at(6, 3)), 6, 3)).toBeNull();
  });
});

describe("attacks", () => {
  test("one that never rests gives check, needs no button, and is a normal tap", () => {
    const def = piece([{ does: "fire", reach: "line", every: 1, dir: "orth", min: 1, max: 4, hits: "one", blocked: true }]);
    const s = game(def, [["u:it", "b", 4, 4]]);
    expect(gameStatus(s)).toMatchObject({ kind: "playing", check: true });
    const t = game(def, [["u:it", "w", 3, 3], ["R", "b", 6, 3], ["R", "b", 3, 6], ["P", "w", 3, 5]]);
    expect(powerMovesFrom(t, at(3, 3))).toEqual([]);
    expect(moveTargetsFrom(t, at(3, 3)).filter((x) => x.kind === "rangedCapture").map((x) => x.square)).toEqual([at(6, 3)]);
    expect(on(play(t, at(3, 3), at(6, 3)), 3, 3)).toBe("wu:it");
  });
  test("a blast takes the enemy and those beside it, never its own side or a king", () => {
    const def = piece([{ does: "fire", reach: "line", every: 0, dir: "all", hits: "blast" }]);
    const s = play(game(def, [["u:it", "w", 3, 3], ["R", "b", 6, 3], ["P", "b", 6, 2], ["N", "w", 5, 3]]), at(3, 3), at(6, 3), 0);
    expect([on(s, 6, 3), on(s, 6, 2), on(s, 5, 3), on(s, 7, 4)]).toEqual([null, null, "wN", "bK"]);
  });
  test("after a move the turn waits for it, and nobody has to use it", () => {
    const def = piece([{ does: "fire", reach: "line", every: 1, when: "after", dir: "orth", max: 2, hits: "one" }]);
    const s = play(game(def, [["u:it", "w", 3, 3], ["R", "b", 6, 3]]), at(3, 3), at(4, 3));
    expect([s.turn, s.pendingUse, mayStay(s)]).toEqual(["w", 0, true]);
    expect(secondStepLine(s)).toBe("Tap an enemy to hit it, or end your turn");
    const hit = play(s, at(4, 3), at(6, 3), 0);
    expect([on(hit, 6, 3), hit.turn]).toEqual([null, "b"]);
    const left = play(s, at(4, 3), at(4, 3));
    expect([on(left, 6, 3), left.turn]).toEqual(["bR", "b"]);
    // With nothing in reach the turn is simply over.
    expect(play(game(def, [["u:it", "w", 0, 0], ["R", "b", 6, 3]]), at(0, 0), at(1, 0)).turn).toBe("b");
  });
});

describe("changing", () => {
  test("into something by choice", () => {
    const def = piece([{ does: "become", ...BASE, pieces: ["Q", "N"] }]);
    const s = game(def, [["u:it", "w", 3, 3]]);
    const ask = moveFor(s, at(3, 3), at(3, 3), 0)!;
    expect(isChoice(ask) && [ask.options, choiceTitle(s, ask)]).toEqual([["Q", "N"], "What does it turn into?"]);
    expect(on(play(s, at(3, 3), at(3, 3), 0, "N"), 3, 3)).toBe("wN");
  });
  test("it leaves something behind when it's taken, and that piece leaves nothing", () => {
    const def = piece([{ does: "leave", ...BASE, pieces: [SELF] }]);
    const s = play(game(def, [["R", "w", 3, 0], ["u:it", "b", 3, 5]]), at(3, 0), at(3, 5));
    expect(on(s, 3, 5)).toBe("wR");
    // Right behind it, as Black sees it.
    expect(on(s, 4, 5)).toBe("bu:it");
    const t = applyMove(s, legalMovesFrom(s, at(7, 4)).find((m) => m.to.c === 5 || m.to.c === 3)!);
    const u = play(t, at(3, 5), at(4, 5));
    expect(u.board.flat().filter((p) => p?.id === "u:it")).toEqual([]);
  });
});

describe("moving together", () => {
  test("castling: over to the other side, once, never in danger", () => {
    const def = piece([{ does: "castle", reach: "line", every: 1, pieces: ["R"], far: 2, first: true }]);
    const s = game(def, [["u:it", "w", 3, 3], ["R", "w", 3, 7]]);
    const next = play(s, at(3, 3), at(3, 5), 0);
    expect([on(next, 3, 5), on(next, 3, 4), on(next, 3, 7)]).toEqual(["wu:it", "wR", null]);
    expect(powerMovesFrom(game(def, [["u:it", "w", 3, 3], ["R", "w", 3, 7], ["R", "b", 6, 4]]), at(3, 3))).toEqual([]);
    expect(powerMovesFrom(game(def, [["u:it", "w", 3, 3], ["R", "w", 3, 7], ["N", "w", 3, 6]]), at(3, 3))).toEqual([]);
  });
  test("a pawn comes along when there's room, and stays when there isn't", () => {
    const def = piece([{ does: "along", ...BASE, pieces: ["P"] }]);
    const s = play(game(def, [["u:it", "w", 3, 3], ["P", "w", 3, 2]]), at(3, 3), at(4, 3));
    expect([on(s, 4, 3), on(s, 4, 2), on(s, 3, 2)]).toEqual(["wu:it", "wP", null]);
    const t = play(game(def, [["u:it", "w", 3, 3], ["P", "w", 3, 2], ["N", "b", 4, 2]]), at(3, 3), at(4, 3));
    expect([on(t, 3, 2), on(t, 4, 2)]).toEqual(["wP", "bN"]);
  });
  test("a throw goes over anything onto an empty square", () => {
    const def = piece([{ does: "throw", ...BASE, pieces: ["P"], far: 3 }]);
    const s = game(def, [["u:it", "w", 3, 3], ["P", "w", 4, 3], ["R", "b", 5, 3]]);
    expect(powerMovesFrom(s, at(3, 3)).map((m) => m.to)).toEqual([at(6, 3)]);
    const next = play(s, at(3, 3), at(6, 3), 0);
    expect([on(next, 6, 3), on(next, 5, 3), on(next, 4, 3), on(next, 3, 3)]).toEqual(["wP", "bR", null, "wu:it"]);
  });
  test("the mirror makes the same move", () => {
    const def = piece([{ does: "mirror", ...BASE, pieces: [SELF] }]);
    const s = play(game(def, [["u:it", "w", 3, 1], ["u:it", "w", 3, 6]]), at(3, 1), at(4, 0));
    expect([on(s, 4, 0), on(s, 4, 7)]).toEqual(["wu:it", "wu:it"]);
  });
});

describe("structures", () => {
  const thing = (more: Partial<PieceDef>): PieceDef => ({ id: "u:wall", name: "Wall", glyph: "w", immobile: true, falls: "any", ...more });
  test("a gate lets its own side past and stops the other", () => {
    const gate = thing({ abilities: [{ does: "door", ...BASE }] });
    const s = game(gate, [["u:wall", "w", 3, 3], ["R", "w", 3, 0], ["R", "b", 5, 3]]);
    expect(legalMovesFrom(s, at(3, 0)).some((m) => m.to.r === 3 && m.to.c === 6)).toBe(true);
    expect(legalMovesFrom(s, at(3, 0)).some((m) => m.to.r === 3 && m.to.c === 3)).toBe(false);
    const b = applyMove(s, legalMovesFrom(s, at(0, 4))[0]);
    expect(legalMovesFrom(b, at(5, 3)).filter((m) => m.to.c === 3 && m.to.r < 5).map((m) => m.to.r).sort()).toEqual([3, 4]);
  });
  test("how it can be taken", () => {
    const tries = (falls: PieceDef["falls"]) => legalMovesFrom(game(thing({ falls }), [["u:wall", "b", 5, 3], ["R", "w", 3, 3], ["R", "w", 5, 0]]), at(3, 3)).some((m) => m.captured);
    expect([tries("any"), tries(undefined), tries("never")]).toEqual([true, false, false]);
  });
  test("beside a shelter a piece can't be shot", () => {
    const shelter = thing({ abilities: [{ does: "boost", ...BASE, gain: "shot" }] });
    const def = piece([{ does: "fire", reach: "line", every: 1, dir: "orth", max: 5, hits: "one" }]);
    const s = game([shelter, def], [["u:it", "w", 1, 3], ["N", "b", 5, 3], ["u:wall", "b", 5, 4]]);
    expect(moveFor(s, at(1, 3), at(5, 3))).toBeNull();
  });
  test("a lamp that turns only the other side", () => {
    const lamp = thing({ special: "prism", falls: "never", turnsOnly: "foes" });
    const s = game(lamp, [["u:wall", "w", 3, 3], ["N", "w", 1, 1], ["R", "b", 5, 0]]);
    const own = play(s, at(1, 1), at(3, 2));
    expect(on(own, 3, 2)).toBe("wN");
    const theirs = play(own, at(5, 0), at(3, 0));
    expect(on(theirs, 3, 0)).toBe("bR");
    const s2 = applyMove(game(lamp, [["u:wall", "w", 3, 3], ["R", "b", 5, 2]]), legalMovesFrom(game(lamp, [["u:wall", "w", 3, 3], ["R", "b", 5, 2]]), at(0, 4))[0]);
    expect(on(play(s2, at(5, 2), at(4, 2)), 4, 2)).toBe("wR");
  });
});

describe("several at once, and old pieces", () => {
  test("three abilities, each with its own rest", () => {
    const def = piece([{ does: "freeze", reach: "anywhere", every: 1 }, { does: "teleport", reach: "anywhere", every: 0 }, { does: "summon", reach: "next", every: 1, times: 2, pieces: ["P"] }]);
    let s = game(def, [["u:it", "w", 3, 3], ["R", "b", 7, 0]]);
    expect(readyLine(s.board[3][3]!, def)).toBe("Freeze ready. Teleport ready. Summon ready");
    s = play(s, at(3, 3), at(3, 4), 2);
    expect(readyLine(s.board[3][3]!, def)).toBe("Freeze ready. Teleport ready. Summon ready, 1 left");
    s = applyMove(s, allLegalMoves(s)[0]);
    s = play(s, at(3, 3), at(3, 2), 2);
    expect(readyLine(s.board[3][3]!, def)).toBe("Freeze ready. Teleport ready. Summon used");
    s = applyMove(s, allLegalMoves(s)[0]);
    s = play(s, at(3, 3), at(5, 5), 1);
    expect(readyLine(s.board[5][5]!, def)).toBe("Freeze ready. Teleport used. Summon used");
  });
  test("an old piece's one power is its first ability", () => {
    const def = piece([], { abilities: undefined, power: { does: "take", reach: "anywhere", every: 0 } });
    expect(abilitiesOf(def)).toEqual([def.power!]);
    expect(powerMovesFrom(game(def, [["u:it", "w", 3, 3], ["R", "b", 7, 0]]), at(3, 3))[0].ability).toBe(0);
  });
  test("one the rules don't know is left out, and four are three", () => {
    const bad = { does: "nuke", ...BASE } as never;
    expect(abilitiesOf(piece([bad, FIRE]))).toEqual([FIRE]);
    expect(abilitiesOf(piece([FIRE, FIRE, FIRE, FIRE]))).toHaveLength(3);
  });
  test("each one makes it worth more, except turning into less", () => {
    const base = estimatePiecePoints(piece([]));
    for (const p of [FIRE, { does: "bite", ...BASE }, { does: "throw", ...BASE, far: 3 }, { does: "castle", ...BASE, far: 2 }, { does: "leave", ...BASE, pieces: ["P"] }] as Power[])
      expect(estimatePiecePoints(piece([p]))).toBeGreaterThan(base);
    expect(estimatePiecePoints(piece([{ does: "grow", ...BASE, pieces: ["P"] }], { options: [way("any-8", "unlimited")] }))).toBeLessThan(estimatePiecePoints(piece([], { options: [way("any-8", "unlimited")] })));
  });
  test("every one has words, and none of them trips", () => {
    buildRegistry([piece([], { id: "u:own", name: "Wolf" })]);
    const all: Power[] = [FIRE, { ...FIRE, times: 2, when: "take" }, { ...FIRE, dir: "any", hits: "blast" }, { does: "grow", ...BASE, pieces: [TOOK, "u:own"] }, { does: "bite", ...BASE }, { does: "leave", ...BASE, pieces: ["u:own"] }, { does: "along", ...BASE }, { does: "mirror", ...BASE, pieces: [SELF] }, { does: "castle", ...BASE, far: 2, pieces: ["R"] }, { does: "throw", ...BASE, far: 1 }, { does: "become", ...BASE, pieces: ["Q"] }, { does: "swap", reach: "near", every: 2, whose: "both" }];
    const lines = all.flatMap((p) => movesInWords(piece([p]))!.slice(1));
    for (const l of lines) expect(l).toMatch(/^[A-Z].*\.$/);
    expect(lines.join(" ")).not.toMatch(/undefined|null|—/);
    expect(lines).toContain("When it takes a piece, it turns into that piece or a Wolf. The player picks.");
  });
});
