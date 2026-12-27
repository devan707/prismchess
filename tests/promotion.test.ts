import { expect, test } from "bun:test";
import { isChoice, moveFor } from "@/game/choose";
import { BUILTIN_GAMES } from "@/game/library";
import { legalMovesFrom, promotionOptionsFor } from "@/game/moves";
import { initialStateFromDesign } from "@/game/rules";
import type { Design } from "@/game/types";

/** What the box offers once a pawn gets there: White's pawn, one step from the far row and nothing in its way. */
function offered(design: Design): string[] {
  const s = initialStateFromDesign(design);
  const wide = s.cols > s.rows;
  const [from, to] = wide ? [{ r: 0, c: s.cols - 2 }, { r: 0, c: s.cols - 1 }] : [{ r: s.rows - 2, c: 0 }, { r: s.rows - 1, c: 0 }];
  s.board[from.r][from.c] = { id: "P", color: "w" };
  s.board[to.r][to.c] = null;
  const asked = moveFor(s, from, to);
  return asked && isChoice(asked) ? asked.options : [];
}

test("a game with only pawns and a king offers the usual pieces, and each one can be played", () => {
  const design: Design = {
    rows: 8, cols: 8, reserves: { w: {}, b: {} },
    placements: [
      { r: 0, c: 4, pieceId: "K", color: "w" },
      { r: 6, c: 0, pieceId: "P", color: "w" },
      { r: 7, c: 7, pieceId: "K", color: "b" },
      { r: 6, c: 7, pieceId: "P", color: "b" },
    ],
  };
  const legal = legalMovesFrom(initialStateFromDesign(design), { r: 6, c: 0 }).map((m) => m.promotion);
  expect([...offered(design)].sort()).toEqual(["B", "N", "Q", "R"]);
  expect([...legal].sort()).toEqual(["B", "N", "Q", "R"]);
});

test("no built-in game opens an empty box, and the box offers what the rules allow", () => {
  for (const g of BUILTIN_GAMES) {
    const design = g.build();
    const options = offered(design);
    expect(options.length, g.name).toBeGreaterThan(0);
    expect(options, g.name).toEqual(promotionOptionsFor(initialStateFromDesign(design)));
  }
});

test("online games take the list from the rules too, and the box can be closed", async () => {
  const read = (file: string) => Bun.file(new URL(`../src/${file}`, import.meta.url)).text();
  for (const hook of ["hooks/useGame.ts", "hooks/useMultiplayerGame.ts"]) expect(await read(hook)).toContain("moveFor(state, from, to, power, pick)");
  for (const page of ["routes/play.tsx", "routes/_authenticated/multiplayer.$matchId.tsx"]) {
    expect(await read(page)).toContain("onCancel={cancelPromotion}");
  }
});
