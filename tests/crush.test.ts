import { describe, expect, test } from "bun:test";
import { planMove } from "../src/fx/plan";
import { captureFx, CAPTURE_CHOICES, FX, SHEETS } from "../src/fx/catalog";
import { allLegalMoves, applyMoveToState } from "../src/game/moves";
import { pieceLines } from "../src/game/explain";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import { build, line, linesOf, plainLine, START_WAYS } from "../src/game/sentences";
import { readWish } from "../src/game/wish";
import type { Design, PieceDef } from "../src/game/types";

const push = (v: Record<string, string> = {}) => line("team", { then: "throw", whose: "foes", who: "", far: "1", often: "1", ...v });
const hole = (v?: Record<string, string>): PieceDef => ({ id: "u:hole", name: "White Hole", glyph: "W", ...build([...START_WAYS.Q, push(v)], false) }) as unknown as PieceDef;
/** The White Hole on c1 (row 0, column 2), with what's beside it. */
function board(def: PieceDef, put: [string, "w" | "b", number, number][]) {
  const placements = [["K", "w", 5, 5], ["K", "b", 5, 0], ...put].map(([pieceId, color, r, c]) => ({ pieceId, color, r, c }));
  return initialStateFromDesign({ rows: 6, cols: 6, reserves: { w: {}, b: {} }, customPieces: [def], placements } as unknown as Design);
}

describe("pushed into the edge of the board", () => {
  test("an enemy with no board left behind it is taken", () => {
    const s = board(hole({ wall: "crush" }), [["u:hole", "w", 2, 1], ["R", "b", 2, 0]]);
    const m = allLegalMoves(s).find((x) => x.kind === "powerTake");
    expect(m?.to).toEqual({ r: 2, c: 0 });
    const next = applyMoveToState(s, m!);
    expect(next.board[2]![0]).toBeNull();
    // The one that pushes stays where it is.
    expect(next.board[2]![1]?.id).toBe("u:hole");
  });
  test("with room behind it, it's only pushed", () => {
    const s = board(hole({ wall: "crush" }), [["u:hole", "w", 2, 3], ["R", "b", 2, 2]]);
    const uses = allLegalMoves(s).filter((x) => x.ability !== undefined);
    expect(uses.map((m) => m.kind)).toEqual(["teamThrow"]);
  });
  test("a King is never crushed, and neither is a piece of your own", () => {
    const s = board(hole({ wall: "crush", whose: "both" }), [["u:hole", "w", 5, 1], ["R", "w", 4, 0]]);
    expect(allLegalMoves(s).some((m) => m.kind === "powerTake")).toBe(false);
  });
  test("without the setting nothing changes", () => {
    const s = board(hole(), [["u:hole", "w", 2, 1], ["R", "b", 2, 0]]);
    expect(allLegalMoves(s).some((m) => m.kind === "powerTake")).toBe(false);
  });
  test("it's said on the card and kept when the piece is opened again", () => {
    const def = hole({ wall: "crush" });
    expect(pieceLines(def).join(" ")).toContain("crushed");
    expect(linesOf(def).lines.some((l) => l.v.wall === "crush")).toBe(true);
    expect(plainLine(push({ wall: "crush" }))).toContain("hits the edge of the board is crushed");
  });
  test("plain words are enough without the Wizard", () => {
    const made = readWish("moves like a queen and pushes enemies into the wall where they burst");
    expect(made?.lines.some((l) => l.v.then === "throw" && l.v.wall === "crush")).toBe(true);
  });
});

test("a sword swing can be picked and plays over the piece it takes", () => {
  expect(CAPTURE_CHOICES).toContain("slash");
  const def = { ...hole(), fx: { capture: "slash" as const } };
  expect(captureFx(def)).toBe("slash");
  expect(FX.slash.hit!.gone).toBeLessThan(SHEETS.slash.ms);
  const s = board(def, [["u:hole", "w", 2, 1], ["R", "b", 2, 4]]);
  const m = allLegalMoves(s).find((x) => x.captured?.id === "R")!;
  const plan = planMove(s, applyMove(s, m));
  expect(plan?.cues.some((c) => c.t === "sprite" && c.sheet === "slash")).toBe(true);
});
