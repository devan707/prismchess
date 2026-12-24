import { describe, expect, test } from "bun:test";
import { finishedAs, matchState, playMatchMove } from "../src/game/match";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves, legalMovesFrom } from "../src/game/moves";
import { gameStatus } from "../src/game/rules";
import type { Design, Move } from "../src/game/types";

const game = (id: string) => BUILTIN_GAMES.find((g) => g.id === id)!.build();
const pawn = (fr: number, fc: number, tr: number, tc: number, kind?: Move["kind"]): Move => ({
  from: { r: fr, c: fc }, to: { r: tr, c: tc }, piece: { id: "P", color: "w" }, kind,
});

describe("online moves", () => {
  test("a legal move is played and passes the turn", () => {
    const r = playMatchMove(game("classic-8"), [], "w", pawn(1, 4, 3, 4, "double"));
    expect(r.ok && r.state.turn).toBe("b");
  });
  test("a move the rules don't allow is refused", () => {
    expect(playMatchMove(game("classic-8"), [], "w", pawn(1, 4, 5, 4))).toEqual({ ok: false, reason: "illegal" });
  });
  test("moving out of turn is refused", () => {
    expect(playMatchMove(game("classic-8"), [], "b", pawn(1, 4, 2, 4))).toEqual({ ok: false, reason: "not-your-turn" });
  });
  test("extra details sent with a move are ignored", () => {
    const cheat = { ...pawn(1, 4, 2, 4), captured: { id: "K", color: "b" } } as Move;
    const r = playMatchMove(game("classic-8"), [], "w", cheat);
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
    const step = legalMovesFrom(matchState(design, []), { r: 0, c: 0 }).find((m) => m.kind !== "handDouble")!;
    const one = playMatchMove(design, [], "w", step);
    if (!one.ok) throw new Error(one.reason);
    expect(one.state.turn).toBe("w");
    const second = legalMovesFrom(one.state, step.to)[0];
    const two = playMatchMove(design, [one.move], "w", second);
    expect(two.ok && two.state.turn).toBe("b");
  });
});

test("fool's mate is recorded as a win for black", () => {
  const d = game("classic-8");
  const wanted: Array<[number, number, number, number]> = [[1, 5, 2, 5], [6, 4, 4, 4], [1, 6, 3, 6], [7, 3, 3, 7]];
  const moves: Move[] = [];
  for (const [i, [fr, fc, tr, tc]] of wanted.entries()) {
    const state = matchState(d, moves);
    const m = legalMovesFrom(state, { r: fr, c: fc }).find((x) => x.to.r === tr && x.to.c === tc)!;
    const r = playMatchMove(d, moves, i % 2 ? "b" : "w", m);
    if (!r.ok) throw new Error(r.reason);
    moves.push(r.move);
    if (i === 3) expect(finishedAs(r.status)).toEqual({ result: "b", result_reason: "checkmate" });
    else expect(finishedAs(r.status)).toBeNull();
  }
});

describe("every built-in game plays through online", () => {
  for (const g of BUILTIN_GAMES) {
    test(g.name, () => {
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const d = g.build();
      let state = matchState(d, []);
      for (let i = 0; i < 40; i++) {
        if (gameStatus(state).kind !== "playing") break;
        const all = allLegalMoves(state);
        // What the browser sends is JSON, so test it that way.
        const wanted = JSON.parse(JSON.stringify(all[Math.floor(rnd() * all.length)])) as Move;
        const r = playMatchMove(d, state.history, state.turn, wanted);
        if (!r.ok) throw new Error(`${r.reason}: ${JSON.stringify(wanted)}`);
        state = r.state;
      }
      expect(state.history.length).toBeGreaterThan(10);
    });
  }
});
