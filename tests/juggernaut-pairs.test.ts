import { expect, test } from "bun:test";
import { juggernautPairs } from "@/game/juggernautPairs";
import type { Color } from "@/game/types";

const from = (rows: string[]) => (r: number, c: number): Color | null => {
  const ch = rows[r]?.[c];
  return ch === "w" || ch === "b" ? ch : null;
};
const show = (m: Map<string, { r: number; c: number }>) =>
  Object.fromEntries([...m].map(([k, v]) => [k, `${v.r},${v.c}`]));

test("side by side halves pair in order, and never across colors", () => {
  const g = ["wwwwb.", "......", "......", "......", "......", "b.bb.."];
  expect(show(juggernautPairs(6, 6, from(g)))).toEqual({
    "0,0": "0,1", "0,1": "0,0", "0,2": "0,3", "0,3": "0,2", "5,2": "5,3", "5,3": "5,2",
  });
});

test("one above the other is no pair, on a wide board either", () => {
  expect(show(juggernautPairs(3, 6, from(["w.....", "w.....", "ww...."])))).toEqual({ "2,0": "2,1", "2,1": "2,0" });
});
