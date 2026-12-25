import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom, moveTargetsFrom, pseudoMovesFrom } from "../src/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, isOver } from "../src/game/rules";
import type { Color, GameState, PieceId } from "../src/game/types";

let seed = 11;
const rnd = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const key = (s: { r: number; c: number }) => `${s.r},${s.c}`;

/** Positions along a few random games of every built-in game. */
function* positions(): Generator<GameState> {
  for (const game of BUILTIN_GAMES)
    for (let n = 0; n < 2; n++) {
      let s = initialStateFromDesign(game.build());
      for (let ply = 0; ply < 60 && !isOver(gameStatus(s)); ply++) {
        const all = allLegalMoves(s);
        const loud = all.filter((m) => m.captured);
        const from = loud.length && rnd() < 0.4 ? loud : all;
        s = applyMove(s, from[Math.floor(rnd() * from.length)]);
        if (ply % 12 === 0) yield s;
      }
    }
}

test("a ring round a piece means it can really be taken", () => {
  let rings = 0;
  for (const s of positions())
    s.board.forEach((row, r) =>
      row.forEach((p, c) => {
        if (!p) return;
        const from = { r, c };
        const mine = p.color === s.turn;
        const taken = new Set<string>();
        for (const m of mine ? legalMovesFrom(s, from) : pseudoMovesFrom(s, from)) {
          if (m.captured) taken.add(key(m.to));
          if (m.partnerCaptured && m.partnerTo) taken.add(key(m.partnerTo));
        }
        const ringed = moveTargetsFrom(s, from, mine).filter((t) => t.kind === "capture" || t.kind === "rangedCapture");
        rings += ringed.length;
        for (const t of ringed) expect(taken.has(key(t.square))).toBe(true);
        if (mine) expect(ringed).toHaveLength(taken.size);
      }),
    );
  expect(rings).toBeGreaterThan(100);
}, 60_000);

function board(...pieces: string[]): GameState {
  const placements = pieces.map((p) => ({
    color: p[0] as Color,
    pieceId: p[1] as PieceId,
    c: p.charCodeAt(2) - 97,
    r: Number(p[3]) - 1,
  }));
  return initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: [] });
}
const at = (name: string) => ({ c: name.charCodeAt(0) - 97, r: Number(name[1]) - 1 });
const kindAt = (s: GameState, from: string, to: string, legal = true) =>
  moveTargetsFrom(s, at(from), legal).find((t) => key(t.square) === key(at(to)))?.kind;

test("no ring on a barricade or a Juggernaut from the front, one from behind", () => {
  // Black faces down the board: a rook below is in front, one above is behind.
  const front = board("wKa1", "wRd2", "wNe3", "bXd5", "bKh8");
  expect(kindAt(front, "d2", "d5")).toBeUndefined();
  expect(kindAt(front, "d2", "d4")).toBeDefined();
  expect(kindAt(front, "e3", "d5")).toBe("capture"); // knights jump in
  expect(kindAt(board("wKa1", "wRd8", "bXd5", "bKh7"), "d8", "d5")).toBe("capture");
  const jugg = board("wKa1", "wRd2", "bJd5", "bJe5", "bKh8");
  expect(kindAt(jugg, "d2", "d5")).toBeUndefined();
  // The same when you look at what the other side's piece can do.
  expect(kindAt({ ...front, turn: "b" }, "d2", "d5", false)).toBeUndefined();
});
