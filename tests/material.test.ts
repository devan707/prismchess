import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { legalMovesFrom } from "../src/game/moves";
import { materialDiff } from "../src/game/pieceValue";
import { applyMove, initialStateFromDesign } from "../src/game/rules";

test("taking a piece puts you ahead, not behind", () => {
  let s = initialStateFromDesign(BUILTIN_GAMES.find((g) => g.id === "classic-8")!.build());
  const play = (r: number, c: number, tr: number, tc: number) => {
    s = applyMove(s, legalMovesFrom(s, { r, c }).find((m) => m.to.r === tr && m.to.c === tc)!);
  };
  play(1, 4, 3, 4); // e4
  play(6, 3, 4, 3); // d5
  play(3, 4, 4, 3); // exd5
  expect(materialDiff(s, "w")).toBeGreaterThan(0);
  expect(materialDiff(s, "b")).toBeLessThan(0);
});
