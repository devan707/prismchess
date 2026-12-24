import { describe, expect, test } from "bun:test";
import { currentState, outcomeOf, refereeMove } from "../src/lib/match-rules";
import { BUILTIN_GAMES } from "../src/game/library";
import { legalMovesFrom } from "../src/game/moves";
import type { Design, Move } from "../src/game/types";

const game = (id: string) => BUILTIN_GAMES.find((g) => g.id === id)!.build();
const pawn = (fr: number, fc: number, tr: number, tc: number, kind?: Move["kind"]): Move => ({
  from: { r: fr, c: fc }, to: { r: tr, c: tc }, piece: { id: "P", color: "w" }, kind,
});

describe("online moves", () => {
  test("moving out of turn is refused", () => {
    expect(refereeMove(game("classic-8"), [], pawn(1, 4, 2, 4), "b")).toEqual({ ok: false, error: "Not your turn." });
  });
  test("extra details sent with a move are ignored", () => {
    const r = refereeMove(game("classic-8"), [], { ...pawn(1, 4, 2, 4), captured: { id: "K", color: "b" } }, "w");
    expect(r.ok && r.move.captured).toBeFalsy();
  });
  test("a two-step royal keeps the turn after its first step", () => {
    const design: Design = {
      rows: 6, cols: 6, reserves: { w: {}, b: {} }, customPieces: [],
      placements: [
        { r: 0, c: 0, pieceId: "G", color: "w" },
        { r: 5, c: 5, pieceId: "K", color: "b" },
        { r: 4, c: 4, pieceId: "P", color: "b" },
      ],
    };
    const step = legalMovesFrom(currentState(design, []), { r: 0, c: 0 }).find((m) => m.kind !== "handDouble")!;
    const one = refereeMove(design, [], step, "w");
    if (!one.ok) throw new Error(one.error);
    expect(one.nextTurn).toBe("w");
    const two = refereeMove(design, [one.move], legalMovesFrom(currentState(design, [one.move]), step.to)[0], "w");
    expect(two.ok && two.nextTurn).toBe("b");
  });
  test("fool's mate is recorded as a win for black", () => {
    const d = game("classic-8"), moves: Move[] = [];
    for (const [i, [fr, fc, tr, tc]] of [[1, 5, 2, 5], [6, 4, 4, 4], [1, 6, 3, 6], [7, 3, 3, 7]].entries()) {
      const m = legalMovesFrom(currentState(d, moves), { r: fr, c: fc }).find((x) => x.to.r === tr && x.to.c === tc)!;
      const r = refereeMove(d, moves, m, i % 2 ? "b" : "w");
      if (!r.ok) throw new Error(r.error);
      moves.push(r.move);
      expect(outcomeOf(r.status)).toEqual(i === 3 ? { result: "b", reason: "checkmate" } : null);
    }
  });
});
