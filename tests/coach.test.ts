import { expect, test } from "bun:test";
import { keepToFacts, plainReview, factsInWords, piecesInWords } from "../src/game/ai/coach-facts";
import { lookBack, sameMove } from "../src/game/ai/look-back";
import { fromReview } from "../src/game/chess/look-back";
import type { GameReview } from "../src/game/chess/review";
import { describePiece } from "../src/game/describe-piece";
import { BUILTIN_GAMES } from "../src/game/library";
import { PIECE_LIBRARY } from "../src/game/pieces";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { GameState, Move, PieceDef } from "../src/game/types";

/** Plays named moves, "e2e4". */
function play(game: number, names: string[]): { states: GameState[]; moves: Move[] } {
  const states = [initialStateFromDesign(BUILTIN_GAMES[game].build())];
  const moves: Move[] = [];
  for (const n of names) {
    const sq = (s: string) => ({ c: s.charCodeAt(0) - 97, r: Number(s[1]) - 1 });
    const s = states[states.length - 1];
    const m = allLegalMoves(s).find(
      (x) =>
        x.from &&
        x.from.c === sq(n).c &&
        x.from.r === sq(n).r &&
        x.to.c === sq(n.slice(2)).c &&
        x.to.r === sq(n.slice(2)).r,
    )!;
    moves.push(m);
    states.push(applyMove(s, m));
  }
  return { states, moves };
}

test("it finds the move the game turned on, and a better one that is allowed", () => {
  // The shortest checkmate there is: 2. g4 lets the queen in.
  const { states, moves } = play(0, ["f2f3", "e7e5", "g2g4", "d8h4"]);
  const look = lookBack(states[0], moves, { nodes: 4000 });
  expect(look.chances).toHaveLength(5);
  expect(look.chances[4]).toBe(0);
  expect(look.turning?.ply).toBe(2);
  expect(look.turning?.allowedLoss).toBe(1);
  expect(allLegalMoves(states[2]).some((m) => sameMove(m, look.turning!.better))).toBe(true);
  const said = plainReview(look, states[4], "w");
  expect(said).toContain("The game turned on move 3.");
  expect(said).toContain("Pawn g2 to g4");
  expect(factsInWords(look, states[4], "Black won by checkmate.")).toContain(
    "allowed checkmate in 1",
  );
});

test("the coach is told how every piece in the game moves", () => {
  for (const g of BUILTIN_GAMES) {
    const s = initialStateFromDesign(g.build());
    const words = piecesInWords(s);
    for (const id of s.startingPieceIds!) expect(words).toContain(`${s.registry[id].name}: `);
    for (const line of words.split("\n")) expect(line.length).toBeGreaterThan(20);
  }
  expect(PIECE_LIBRARY.N && describePiece(PIECE_LIBRARY.N)).toBeTruthy();
});

test("custom pieces are described from their rules, for both sides", () => {
  const zebra: PieceDef = {
    id: "u:z",
    name: "Z",
    glyph: "z",
    movement: {
      leaps: [
        [3, 2],
        [3, -2],
        [-3, 2],
        [-3, -2],
        [2, 3],
        [2, -3],
        [-2, 3],
        [-2, -3],
      ].map(([dr, dc]) => ({ dr, dc })),
    },
  };
  expect(describePiece(zebra)).toBe(
    "To move or capture: goes 3 squares one way and 2 to the side, in any direction, jumping over anything between.",
  );
  const odd: PieceDef = {
    id: "u:o",
    name: "O",
    glyph: "o",
    facesForward: true,
    options: [
      {
        kind: "move-only",
        condition: "none",
        steps: [
          { direction: { kind: "absolute", dir: "N" }, distance: 2, jumps: true, captures: true },
        ],
      },
      {
        kind: "capture-only",
        condition: "none",
        steps: [
          {
            direction: { kind: "absolute", dir: "any-diag" },
            distance: "unlimited",
            jumps: false,
            captures: true,
          },
        ],
      },
    ],
  };
  expect(describePiece(odd)).toBe(
    "To move only: goes 2 ahead, jumping over anything between. To capture only: slides any distance diagonally, stopping at the first piece.",
  );
  const exact: PieceDef = {
    ...odd,
    movement: { slides: [{ dr: -1, dc: 0, max: 3, exact: true }] },
    capture: undefined,
    options: undefined,
  };
  expect(describePiece(exact)).toBe(
    "To move or capture: slides exactly 3 squares ahead, only if nothing is in between.",
  );
  // "Ahead" is what the rules really do, for White and for Black.
  for (const color of ["w", "b"] as const) {
    const d = {
      rows: 8,
      cols: 8,
      customPieces: [odd],
      reserves: { w: {}, b: {} },
      placements: [
        { pieceId: "u:o", color, r: 4, c: 4 },
        { pieceId: "K", color: "w" as const, r: 0, c: 1 },
        { pieceId: "K", color: "b" as const, r: 7, c: 6 },
      ],
    };
    const s = { ...initialStateFromDesign(d), turn: color };
    expect(legalMovesFrom(s, { r: 4, c: 4 }).map((m) => m.to)).toEqual([
      { r: color === "w" ? 6 : 2, c: 4 },
    ]);
  }
  // Before pieces faced forward, "up" in the builder was down the board for both sides.
  expect(describePiece({ ...odd, facesForward: undefined })).toContain("2 down the board");
});

test("made-up squares, moves, numbers and big claims are dropped", () => {
  const known =
    "Move 23, Black: Archer c3 to d4. Better: Wizard c1 to g5. chances at 62 in 100. The better move led to checkmate in 2.";
  const cut = (t: string) => keepToFacts(t, known);
  const good =
    "Your Archer went from c3 to d4, and that let me in. **Better was Wizard c1 to g5**, with checkmate in 2.";
  expect(cut(good)).toEqual({ text: good, dropped: 0 });
  expect(cut("Good try. The Dragon should go to h7. Look at g5 next time.")).toEqual({
    text: "Good try. Look at g5 next time.",
    dropped: 1,
  });
  expect(cut("Archer c3 to g5 wins.").text).toBe("");
  expect(cut("You had 80% there. You had 62 in 100 there.").text).toBe("You had 62 in 100 there.");
  expect(
    cut("This variant is balanced. It was a forced win. It was checkmate in 4. Play on.").text,
  ).toBe("Play on.");
  expect(cut("- Keep the Archer on c3.\n- Move it to b8.\n\nWell played!").text).toBe(
    "- Keep the Archer on c3.\n\nWell played!",
  );
});

test("normal chess gets its facts from the review, so both screens agree", () => {
  const { states, moves } = play(0, ["f2f3", "e7e5", "g2g4", "d8h4"]);
  const e4 = allLegalMoves(states[2]).find((m) => m.piece.id === "N")!;
  const chance = [0.5, 0.45, 0.44, 0, 0];
  const review = {
    standings: chance.map((c) => ({ chance: c, score: {} })),
    moves: moves.map((m, ply) => ({
      ply,
      color: ply % 2 ? "b" : "w",
      san: `m${ply}`,
      line: [],
      best: ply === 2 ? { move: e4, san: "Nh3" } : { move: m, san: `m${ply}` },
      allowsMate: ply === 2 ? 1 : undefined,
    })),
  } as unknown as GameReview;
  const look = fromReview(review, moves);
  expect(look.moments.map((m) => m.ply)).toEqual([2]);
  expect(look.turning?.better).toBe(e4);
  // After resigning, the board doesn't show who lost.
  expect(fromReview(review, moves.slice(0, 3), "w").turning?.ply).toBe(2);
  expect(factsInWords(look, states[4], "")).not.toContain("undefined");
});
