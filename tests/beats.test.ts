import { describe, expect, test } from "bun:test";
import { beatsFor, endingBeat, menOf, type Beat } from "../src/board3d/beats";
import { fromUci } from "../src/game/chess/notation";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";
import type { GameState } from "../src/game/types";

function play(uci: string) {
  let before = initialStateFromDesign(standardDesign());
  let after = before;
  for (const u of uci.split(" ").filter(Boolean)) {
    const m = fromUci(after, u);
    if (!m) throw new Error(`not legal: ${u}`);
    before = after;
    after = applyMove(after, m);
  }
  return { before, after };
}
const beats = (uci: string) => {
  const { before, after } = play(uci);
  const list = beatsFor(before, after);
  // Whatever happens on the way, everyone ends up where the game says.
  expect(list.at(-1)!.after).toEqual(menOf(after.board));
  return list;
};
const names = (b: Beat[]) => b.map((x) => x.do).join(" ");

describe("what the 3D board plays", () => {
  test("a move, a capture and a check", () => {
    expect(names(beats("e2e4"))).toBe("move");
    expect(names(beats("e2e4 d7d5 e4d5"))).toBe("take");
    const list = beats("e2e4 f7f6 d1h5");
    expect(names(list)).toBe("move check");
    expect(list[1]).toMatchObject({ king: { f: 4, r: 7 }, by: [{ f: 7, r: 4 }] });
  });
  test("castling on both sides", () => {
    expect(beats("e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1")[0]).toMatchObject({
      do: "castle",
      rookFrom: { f: 7, r: 0 },
      rookTo: { f: 5, r: 0 },
    });
    expect(beats("d2d4 d7d5 b1c3 b8c6 c1f4 c8f5 d1d2 d8d7 e1c1")[0]).toMatchObject({
      rookFrom: { f: 0, r: 0 },
      rookTo: { f: 3, r: 0 },
    });
  });
  test("en passant names the pawn that goes", () => {
    expect(beats("e2e4 a7a6 e4e5 d7d5 e5d6")[0]).toMatchObject({
      do: "passant",
      to: { f: 3, r: 5 },
      taken: { f: 3, r: 4 },
    });
  });
  test("a pawn that captures and promotes does both, in order", () => {
    const list = beats("a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8q");
    expect(names(list)).toBe("take promote");
    expect(list[1]).toMatchObject({ from: { f: 0, r: 7 }, to: { f: 0, r: 7 }, become: "queen" });
    expect(list[0].after.find((m) => m.f === 0 && m.r === 7)?.type).toBe("pawn");
  });
  test("the winning move is part of the checkmate", () => {
    const list = beats("e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7");
    expect(names(list)).toBe("mate");
    expect(list[0]).toMatchObject({ from: { f: 7, r: 4 }, to: { f: 5, r: 6 } });
  });
  test("a check uncovered by another piece comes from the right one", () => {
    // The knight moves away and the queen behind it gives check.
    const list = beats("e2e4 e7e5 g1f3 g8f6 f3e5 f6e4 d1e2 e4f6 e5c6");
    expect(names(list)).toBe("move check");
    expect(list[1]).toMatchObject({ by: [{ f: 4, r: 1 }] });
  });
  test("how a game ends", () => {
    const { after }: { after: GameState } = play("e2e4");
    expect(endingBeat(after, { result: "w", reason: "resign" })).toMatchObject({
      do: "resign",
      side: "dark",
    });
    expect(endingBeat(after, { result: "b", reason: "timeout" })).toMatchObject({ side: "white" });
    expect(endingBeat(after, { result: "draw", reason: "draw_agreed" })).toMatchObject({
      do: "draw",
      why: "By agreement",
    });
    expect(endingBeat(after, { result: "w", reason: "checkmate" })).toBeNull();
  });
});
