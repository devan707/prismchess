import { expect, test } from "bun:test";
import { lastMoves, moveRows } from "../src/components/chess/moveText";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { applyMove, initialStateFromDesign, isOver, gameStatus, replayMoves } from "../src/game/rules";
import type { Color, GameState, Move, PieceId } from "../src/game/types";

const at = (n: string) => ({ c: n.charCodeAt(0) - 97, r: Number(n[1]) - 1 });
const board = (...pieces: string[]): GameState =>
  initialStateFromDesign({
    rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [],
    placements: pieces.map((p) => ({ color: p[0] as Color, pieceId: p[1] as PieceId, ...at(p.slice(2)) })),
  });
const play = (s: GameState, from: string, to: string) => {
  const m = legalMovesFrom(s, at(from)).find((x) => x.to.r === at(to).r && x.to.c === at(to).c);
  if (!m) throw new Error(`${from}-${to} isn't a move`);
  return applyMove(s, m);
};
const last = (s: GameState) => lastMoves(s, 1)[0];

test("a piece that stops beside a Prism reads as turned", () => {
  const s = play(board("wKa1", "wRa4", "wYe5", "bKh8"), "a4", "d4");
  expect(last(s)).toMatchObject({ did: "go", piece: { id: "R", color: "w" }, turned: [{ piece: { id: "R", color: "b" } }] });
  expect(last(s).said).toBe("White Rook a4 to d4, and the Prism turns it to Black");
});

test("so does one that only passed it", () => {
  const s = play(board("wKa1", "wRa4", "wYd5", "bKh8"), "a4", "h4");
  expect(last(s).said).toBe("White Rook a4 to h4, and the Prism turns it to Black");
});

test("another piece that stands beside it has its square", () => {
  const s = play(board("wKa1", "wPh2", "bNd4", "wYe5", "bKh8"), "h2", "h3");
  expect(last(s)).toMatchObject({ turned: [{ piece: { id: "N", color: "w" }, at: "d4" }] });
  expect(last(s).said).toBe("White Pawn h2 to h3, and the Prism turns Knight on d4 to White");
});

test("a turn that ends by staying keeps the sign, on the step before", () => {
  let s = play(board("wKa1", "wHa3", "bNd4", "wYe5", "bKh8", "bPh7"), "a3", "a4");
  expect(last(s).turned).toBeUndefined();
  s = play(s, "a4", "a4");
  expect(last(s).said).toBe("White King's Hand a3 to a4, and the Prism turns Knight on d4 to White");
  expect(moveRows(s)[0].w).toHaveLength(1);
  expect(moveRows(s)[0].w[0].turned).toHaveLength(1);
});

test("no Prism, no sign", () => {
  const s = play(board("wKa1", "wRa4", "bKh8"), "a4", "d4");
  expect(s.history[0].turned).toBeUndefined();
});

test("in practice games, the sign names just the pieces that changed sides, and a replay has the same", () => {
  let seed = 7, signs = 0, moves = 0;
  const pick = <T,>(xs: T[]) => xs[(seed = (seed * 48271) % 2147483647) % xs.length];
  const games = BUILTIN_GAMES.map((g) => g.build()).filter((d) => d.placements.some((p) => p.pieceId === "Y"));
  expect(games.length).toBeGreaterThan(0);
  for (const design of games)
    for (let n = 0; n < 4; n++) {
      const start = initialStateFromDesign(design);
      let s = start;
      for (let i = 0; i < 60 && !isOver(gameStatus(s)); i++) {
        const all = allLegalMoves(s, s.turn);
        if (!all.length) break;
        const before = s;
        s = applyMove(s, pick(all));
        const m = s.history[s.history.length - 1];
        moves++;
        if (m.turned) signs++;
        for (const t of m.turned ?? []) expect(s.board[t.square.r][t.square.c]).toEqual(t.piece);
        // Whatever stands where it stood and has the other color is in it.
        before.board.forEach((row, r) => row.forEach((p, c) => {
          const now = s.board[r][c];
          if (p && now && p.id === now.id && p.color !== now.color && !(m.to.r === r && m.to.c === c) && !m.juggTrampled && !m.partnerTo)
            expect(m.turned?.some((t) => t.square.r === r && t.square.c === c)).toBe(true);
        }));
      }
      const bare = s.history.map(({ turned: _, swappedWith: __, ...m }) => m as Move);
      expect(replayMoves(bare, start).history).toEqual(s.history);
    }
  console.log(games.length, `${signs} of ${moves} moves turned something`);
});
