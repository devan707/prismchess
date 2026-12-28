import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { allLegalMoves } from "../src/game/moves";
import { bestMoment, clipStart, judge, statesOf, type Why } from "../src/game/moments";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import type { Design, Move } from "../src/game/types";
import { momentTitle, whyLine } from "../src/lib/moment-words";

const design = (list: string): Design => ({
  rows: 8, cols: 8, reserves: { w: {}, b: {} }, customPieces: [],
  placements: list.split(" ").map((p) => ({ color: p[0], pieceId: p[1], c: p.charCodeAt(2) - 97, r: Number(p[3]) - 1 })),
}) as unknown as Design;

/** The board after every move, from squares: "e4d5 g8f8". */
function play(list: string, moves: string) {
  const d = design(list);
  let s = initialStateFromDesign(d);
  const done: Move[] = [];
  for (const m of moves.split(" ")) {
    const [a, b, c, e] = [m.charCodeAt(0) - 97, Number(m[1]) - 1, m.charCodeAt(2) - 97, Number(m[3]) - 1];
    const move = allLegalMoves(s).find((x) => x.from.c === a && x.from.r === b && x.to.c === c && x.to.r === e);
    if (!move) throw new Error(`${m} isn't a move here`);
    s = applyMove(s, move);
    done.push(move);
  }
  return statesOf(d, done);
}
const why = (list: string, moves: string) => judge(play(list, moves))?.why ?? null;

const FELL = ["wKg1 wQd2 wRd1 wPh2 bKh8 bPg7 bPh7 bRb8", "d2d8 b8d8 d1d8"] as const;
const BEHIND = ["wKg1 wQa4 wRd1 wPf2 wPg2 wPh2 bKg8 bPf7 bPg7 bPh7 bRa8 bNb6 bQb7", "h2h3 b6a4 h3h4 g8f8 h4h5 f8g8 g2g3 a8a7 d1d8"] as const;

describe("awesome moments", () => {
  test("a small piece takes a far bigger one", () => {
    expect(why("wKg1 wPe4 bKg8 bQd5 bPa7", "e4d5")).toEqual({ kind: "took", by: "P", what: "Q" });
    // Taken back, it still won far more than a pawn.
    expect(why("wKg1 wPe4 bKg8 bQd5 bPe6", "e4d5")).toEqual({ kind: "took", by: "P", what: "Q" });
  });
  test("a trade isn't one", () => {
    expect(why("wKa1 wQd4 wPc3 bKh8 bQd8", "a1b1 d8d4 c3d4")).toBeNull();
    expect(why("wKg1 wQd1 bKg8 bQd8 bPa7", "d1d8")).toBeNull();
  });
  test("nor is a move that loses at once", () => {
    expect(why("wKh1 wPg2 wPh2 wPe4 bKh8 bQd5 bRe8", "e4d5")).toBeNull();
  });
  test("nor a king taking what stands beside it, a stalemate, or an ordinary move", () => {
    expect(why("wKd4 wPa2 bKg8 bQd5 bPa7", "d4d5")).toBeNull();
    expect(why("wKg1 wPe4 bKg8 bPa7", "e4e5")).toBeNull();
    const still = play("wKf7 wPh4 wPh6 bKh8 bQg5 bPh7", "h4g5");
    expect(gameStatus(still.at(-1)!).kind).toBe("stalemate");
    expect(judge(still)).toBeNull();
  });
  test("several pieces in one turn, counted once the turn is over", () => {
    const states = play("wKa1 wHd4 bKh8 bQd5 bRd6", "d4d5 d5d6");
    expect(judge(states, 1)).toBeNull();
    expect(judge(states)?.why).toEqual({ kind: "many", by: "H", n: 2 });
  });
  test("losing a big piece and winning right after", () => {
    const states = play(...FELL);
    expect("winner" in gameStatus(states.at(-1)!)).toBe(true);
    expect(judge(states)?.why).toEqual({ kind: "fell", what: "Q", turns: 1 });
    // The clip shows how it was lost.
    expect(clipStart(states, judge(states)!)).toBe(0);
  });
  test("winning from far behind", () => {
    expect(why(...BEHIND)).toEqual({ kind: "behind", points: 9 });
  });
  test("the win comes before a capture, and the other side gets none", () => {
    const states = play(...BEHIND);
    expect(bestMoment(states, "w")?.ply).toBe(9);
    // The Knight took the Queen seven moves before the end. Any later, and it wouldn't count.
    expect(bestMoment(states, "b")?.why ?? null).toEqual({ kind: "took", by: "N", what: "Q" });
    expect(bestMoment(play(...FELL), "b")).toBeNull();
  });
  test("a clip starts two turns earlier, or at the first move", () => {
    const states = play(...BEHIND);
    expect(clipStart(states, { ply: 9, why: { kind: "behind", points: 9 } })).toBe(6);
    expect(clipStart(states, { ply: 2, why: { kind: "took", by: "N", what: "Q" } })).toBe(0);
  });
});

describe("the words for a moment", () => {
  const pieces = { ...initialStateFromDesign(design("wKa1 bKh8")).registry, "u:1": { name: "Rude Word" } } as never;
  const took: Why = { kind: "took", by: "P", what: "Q" };
  test("say what happened", () => {
    expect(whyLine(took, pieces)).toBe("Your Pawn took a Queen.");
    expect(whyLine({ kind: "fell", what: "Q", turns: 1 }, pieces)).toBe("You lost your Queen, then won on your next move.");
    expect(whyLine({ kind: "behind", points: 9 }, pieces)).toBe("You were 9 points behind, and you won.");
    expect(momentTitle(took, pieces, "Menagerie")).toBe("My Pawn took a Queen in Menagerie");
    expect(momentTitle(took, pieces, null)).toBe("My Pawn took a Queen");
  });
  test("a piece nobody checked goes unnamed", () => {
    expect(momentTitle({ kind: "took", by: "u:1", what: "u:1" }, pieces, null)).toBe("My piece took a much bigger piece");
  });
  test("a title always fits", () => {
    expect(momentTitle(took, pieces, "x".repeat(200)).length).toBeLessThanOrEqual(140);
  });
});

test("the cheer is gone when it's taken off the board", () => {
  const stays = Number(/const STAYS = (\d+)/.exec(readFileSync("src/hooks/useMoments.ts", "utf8"))![1]);
  expect(readFileSync("src/styles.css", "utf8")).toContain(`animation: cheer ${stays / 1000}s`);
});

test("an awesome moment on a big board with squares cut out", () => {
  const d = { ...design("wKa1 bKh8"), rows: 16, cols: 16, squares: [{ r: 13, c: 14, is: "gone" }, { r: 0, c: 5, is: "gone" }] } as Design;
  d.placements = [
    { pieceId: "K", color: "w", r: 0, c: 0 }, { pieceId: "P", color: "w", r: 11, c: 13 },
    { pieceId: "K", color: "b", r: 15, c: 0 }, { pieceId: "Q", color: "b", r: 12, c: 14 },
  ];
  const take = allLegalMoves(initialStateFromDesign(d)).find((m) => m.to.r === 12 && m.to.c === 14)!;
  const states = statesOf(d, [take]);
  const it = judge(states)!;
  expect(it.why).toEqual({ kind: "took", by: "P", what: "Q" });
  expect(clipStart(states, it)).toBe(0);
  // The gaps are still gaps in every board of the clip.
  for (const s of states) expect([s.board[13][14], s.board[0][5]]).toEqual([undefined, undefined]);
});
