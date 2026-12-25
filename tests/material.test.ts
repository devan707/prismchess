import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { legalMovesFrom } from "../src/game/moves";
import { allLegalMoves } from "../src/game/moves";
import { materialDiff, pointsOnBoard } from "../src/game/pieceValue";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import { standardDesign } from "../src/game/standard";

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

test("in normal chess the points always match the pieces on the board, promotions too", () => {
  let seed = 11;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  let promoted = 0;
  for (let game = 0; game < 12; game++) {
    let s = initialStateFromDesign(standardDesign());
    for (let ply = 0; ply < 160 && gameStatus(s).kind === "playing"; ply++) {
      const moves = allLegalMoves(s);
      // Pawns run, so that some of them get there.
      const eager = moves.filter(
        (m) => m.promotion || m.captured?.id === "Q" || (m.piece.id === "P" && random(3)),
      );
      const from = eager.length ? eager : moves;
      const m = from[random(from.length)];
      if (m.promotion) promoted++;
      s = applyMove(s, m);
      expect(materialDiff(s, "w")).toBe(pointsOnBoard(s, "w") - pointsOnBoard(s, "b"));
      expect(materialDiff(s, "b")).toBe(-materialDiff(s, "w") || 0);
    }
  }
  expect(promoted).toBeGreaterThan(5);
});
