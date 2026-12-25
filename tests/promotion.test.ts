import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BUILTIN_GAMES } from "@/game/library";
import { legalMovesFrom, promotionOptionsFor } from "@/game/moves";
import { initialStateFromDesign } from "@/game/rules";
import type { Design } from "@/game/types";
import { useGame } from "@/hooks/useGame";

/** What the box offers in a game against the computer. */
function offered(design: Design): string[] {
  let options: string[] = [];
  const Game = () => { options = useGame({ humanColor: "w", difficulty: "easy", design }).promotionOptions; return null; };
  renderToStaticMarkup(createElement(Game));
  return options;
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
  expect(await read("hooks/useMultiplayerGame.ts")).toContain("promotionOptionsFor({");
  for (const page of ["routes/play.tsx", "routes/_authenticated/multiplayer.$matchId.tsx"]) {
    expect(await read(page)).toContain("onCancel={cancelPromotion}");
  }
});
