import { expect, test } from "bun:test";
import { mirrorSquare, undoMirrored, writeSquare } from "../src/game/placing";
import type { Placement } from "../src/game/types";

const p = (r: number, c: number, pieceId: string, color: "w" | "b"): Placement => ({ r, c, pieceId, color });
const sorted = (l: Placement[]) => [...l].sort((a, b) => a.r - b.r || a.c - b.c);
const write = (l: Placement[], r: number, c: number, id: string | null, color: "w" | "b" = "w", mirror = true, rows = 8, cols = 8) =>
  writeSquare(l, rows, cols, { r, c }, id, color, mirror)!;

test("a piece is copied to the other side in the other color, and only with mirroring on", () => {
  const on = write([], 3, 4, "P");
  expect(sorted(on.placements)).toEqual([p(3, 4, "P", "w"), p(4, 4, "P", "b")]);
  expect(on.mirrored).toHaveLength(1);
  const off = write([], 3, 4, "P", "w", false);
  expect(off.placements).toEqual([p(3, 4, "P", "w")]);
  expect(off.mirrored).toBeNull();
});

test("a wide board mirrors from the bottom to the top", () => {
  expect(mirrorSquare({ r: 2, c: 1 }, 6, 10)).toEqual({ r: 3, c: 1 });
  expect(sorted(write([], 2, 1, "N", "b", true, 6, 10).placements)).toEqual([p(2, 1, "N", "b"), p(3, 1, "N", "w")]);
});

test("the middle row has no other side: one piece, in the color that was picked", () => {
  const out = write([], 3, 3, "R", "w", true, 7, 7);
  expect(out.placements).toEqual([p(3, 3, "R", "w")]);
  expect(out.mirrored).toBeNull();
});

test("turning it off takes the copy away and puts back what it covered", () => {
  const before = [p(4, 4, "N", "w"), p(0, 0, "K", "w")];
  const one = write(before, 3, 4, "P");
  expect(sorted(undoMirrored(one.placements, [one.mirrored!]))).toEqual([p(0, 0, "K", "w"), p(3, 4, "P", "w"), p(4, 4, "N", "w")]);
});

test("it takes back every copy the note is about, but nothing the player changed since", () => {
  const a = write([], 2, 0, "P");
  const b = write(a.placements, 2, 1, "P");
  expect(sorted(undoMirrored(b.placements, [a.mirrored!, b.mirrored!]))).toEqual([p(2, 0, "P", "w"), p(2, 1, "P", "w")]);
  const changed = write(b.placements, 5, 0, "Q", "b", false);
  expect(sorted(undoMirrored(changed.placements, [a.mirrored!, b.mirrored!]))).toEqual([p(2, 0, "P", "w"), p(2, 1, "P", "w"), p(5, 0, "Q", "b")]);
});

test("the same square twice comes back as it was before the first time", () => {
  const start = [p(5, 0, "R", "b")];
  const a = write(start, 2, 0, "P");
  const b = write(a.placements, 2, 0, "N");
  expect(sorted(undoMirrored(b.placements, [a.mirrored!, b.mirrored!]))).toEqual([p(2, 0, "N", "w"), p(5, 0, "R", "b")]);
});

test("clearing a square clears its mirror, and that can come back too", () => {
  const start = [p(1, 0, "P", "w"), p(6, 0, "P", "b")];
  const out = write(start, 1, 0, null);
  expect(out.placements).toEqual([]);
  expect(undoMirrored(out.placements, [out.mirrored!])).toEqual([p(6, 0, "P", "b")]);
  expect(write([], 1, 0, null).mirrored).toBeNull();
});

test("a Juggernaut is copied as a pair, and needs room beside it", () => {
  const out = write([], 0, 3, "J");
  expect(sorted(out.placements)).toEqual([p(0, 3, "J", "w"), p(0, 4, "J", "w"), p(7, 3, "J", "b"), p(7, 4, "J", "b")]);
  expect(sorted(undoMirrored(out.placements, [out.mirrored!]))).toEqual([p(0, 3, "J", "w"), p(0, 4, "J", "w")]);
  expect(writeSquare([p(0, 1, "R", "w")], 8, 8, { r: 0, c: 0 }, "J", "w", true)).toBeNull();
});

test("a Juggernaut on the middle row stays one pair in one color", () => {
  expect(write([], 3, 3, "J", "w", true, 7, 7).placements).toEqual([p(3, 3, "J", "w"), p(3, 4, "J", "w")]);
});
