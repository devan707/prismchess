import { expect, test } from "bun:test";
import { designKey } from "../src/game/design-key";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Design } from "../src/game/types";

const custom = (over: object = {}) =>
  ({ ...BUILTIN_GAMES[1].build(), customPieces: [{ id: "X9", name: "Ram", glyph: "R", royal: false, ...over }] }) as unknown as Design;

test("the same game has the same key, however the database hands it back", () => {
  for (const g of BUILTIN_GAMES) {
    const d = g.build();
    const back = JSON.parse(JSON.stringify({ customPieces: d.customPieces, reserves: { b: d.reserves.b, w: d.reserves.w }, placements: [...d.placements].reverse(), cols: d.cols, rows: d.rows }));
    expect(designKey(back)).toBe(designKey(d));
  }
});

test("different games have different keys, and pictures don't count", () => {
  expect(new Set(BUILTIN_GAMES.map((g) => designKey(g.build()))).size).toBe(BUILTIN_GAMES.length);
  expect(designKey(custom({ glyph: "Q", imageUrl: "https://x/y.png" }))).toBe(designKey(custom()));
  expect(designKey(custom({ royal: true }))).not.toBe(designKey(custom()));
});
