import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, isOver, replayMoves } from "../src/game/rules";
import type { Color, GameState, Move, PieceId } from "../src/game/types";
import { GAME } from "./fixtures/christmas";

const at = (n: string) => ({ c: n.charCodeAt(0) - 97, r: Number(n[1]) - 1 });
const nameOf = (s: { r: number; c: number }) => "abcdefghijkl"[s.c] + (s.r + 1);
const board = (...pieces: string[]): GameState =>
  initialStateFromDesign({
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [],
    placements: pieces.map((p) => ({ color: p[0] as Color, pieceId: p[1] as PieceId, ...at(p.slice(2)) })),
  });
const play = (s: GameState, from: string, to: string, kind?: Move["kind"]) => {
  const m = legalMovesFrom(s, at(from)).find((x) => x.to.r === at(to).r && x.to.c === at(to).c && (!kind || x.kind === kind));
  if (!m) throw new Error(`${from}-${to} isn't a move`);
  return applyMove(s, m);
};
const lit = (s: GameState) => (s.taken ?? []).map((t) => t.piece.color + t.piece.id + nameOf(t.square)).sort();
const lastLine = (s: GameState) => moveLine(s, s.history[s.history.length - 1]);

test("what was taken is there until the next move", () => {
  let s = board("wKa1", "wRd2", "bNd6", "bKh8");
  expect(lit(s)).toEqual([]);
  s = play(s, "d2", "d6");
  expect(lit(s)).toEqual(["bNd6"]);
  s = play(s, "h8", "h7");
  expect(lit(s)).toEqual([]);
});

test("a shot takes on the target's square, and reads as a shot", () => {
  const s = play(board("wKa1", "wAc3", "bNe5", "bKh8"), "c3", "e5");
  expect(lit(s)).toEqual(["bNe5"]);
  expect(lastLine(s)).toMatchObject({ did: "shoot", from: "c3", to: "e5", said: "White Archer c3 shoots Knight on e5" });
});

test("both steps of a two-step piece count as one turn", () => {
  let s = play(board("wKa1", "wHd2", "bPd3", "bPe4", "bKh8"), "d2", "d3");
  expect(lit(s)).toEqual(["bPd3"]);
  s = play(s, "d3", "e4");
  expect(lit(s)).toEqual(["bPd3", "bPe4"]);
  s = play(s, "h8", "h7");
  expect(lit(s)).toEqual([]);
});

test("taking in passing lights the square the pawn stood on", () => {
  let s = board("wKa1", "wPe5", "bPd7", "bKh8");
  s = { ...s, turn: "b" };
  s = play(play(s, "d7", "d5"), "e5", "d6");
  expect(lit(s)).toEqual(["bPd5"]);
  expect(lastLine(s).said).toBe("White Pawn e5 takes Pawn on d6, in passing");
});

test("a Portal's swap has the piece it traded with, and takes nothing", () => {
  const s = play(board("wKa1", "wTc3", "wNe3", "bKh8"), "c3", "e3");
  expect(lit(s)).toEqual([]);
  expect(lastLine(s)).toMatchObject({ did: "swap", others: [{ id: "N", color: "w" }], said: "White Portal c3 trades places with Knight on e3" });
  // A game saved before this, and an online one, get it as they are played again.
  const { swappedWith: _, ...old } = s.history[0];
  expect(replayMoves([old as Move], board("wKa1", "wTc3", "wNe3", "bKh8")).history[0].swappedWith?.id).toBe("N");
});

test("a raise has the raised piece, on the Necromancer's side", () => {
  let s = board("wKa1", "wMd4", "wRe1", "bNe5", "bKh8");
  for (const [a, b] of [["e1", "e5"], ["h8", "h7"], ["e5", "e2"], ["h7", "h8"], ["d4", "e5"]]) s = play(s, a, b);
  expect(lit(s)).toEqual([]);
  expect(lastLine(s)).toMatchObject({ did: "raise", others: [{ id: "N", color: "w", undead: true }], said: "White Necromancer d4 raises Knight on e5" });
});

test("in every game, exactly the pieces that go to the graveyard are lit, on the squares they stood on", () => {
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let several = 0;
  for (const design of [...BUILTIN_GAMES.map((g) => g.build()), GAME])
    for (let n = 0; n < 6; n++) {
      let s = initialStateFromDesign(design);
      let before = { w: 0, b: 0 };
      let boardThen = s.board;
      for (let ply = 0; ply < 90 && !isOver(gameStatus(s)); ply++) {
        const all = allLegalMoves(s);
        if (!all.length) break;
        const loud = all.filter((m) => m.captured || m.juggTrampled?.length || m.partnerCaptured);
        const pool = loud.length && rnd(2) ? loud : all;
        const m = pool[rnd(pool.length)];
        if (!s.pendingHand) {
          before = { w: s.captured.w.length, b: s.captured.b.length };
          boardThen = s.board;
        }
        const firstStep = !!s.pendingHand;
        const mover = m.piece.color;
        s = applyMove(s, m);
        const raised = m.kind === "necroRaise" || m.kind === "resurrect" ? 1 : 0;
        const grave = s.captured[mover].slice(before[mover] - (raised && s.captured[mover].length < before[mover] ? 1 : 0));
        // The graveyard counts a linked pair that falls to a linked pair twice, and both halves of a
        // Juggernaut whose other half is still standing. What is lit is what left the board.
        const miscounted = m.kind === "dragonAttack" ? m.captured?.id === "J" : !!m.partnerCaptured;
        if (miscounted) expect(s.taken!.length).toBeLessThanOrEqual(grave.length);
        else if (!raised) expect((s.taken ?? []).map((t) => t.piece.id).sort()).toEqual(grave.map((p) => p.id).sort());
        else expect(s.taken).toEqual([]);
        if (!firstStep) for (const t of s.taken ?? []) expect(boardThen[t.square.r][t.square.c]?.id).toBe(t.piece.id);
        if ((s.taken?.length ?? 0) > 1) several++;
        expect(moveLine(s, m).said).not.toContain("undefined");
      }
    }
  expect(several).toBeGreaterThan(5);
}, 90_000);
