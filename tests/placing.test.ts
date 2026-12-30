import { expect, test } from "bun:test";
import { buildDefaultDesign } from "../src/game/design";
import { buildRegistry } from "../src/game/pieces";
import { mirrorSquare, pieceCount, refit, undoMirrored, writeSquare } from "../src/game/placing";
import { build, START_WAYS } from "../src/game/sentences";
import { putBack, slotsOf, swapPiece } from "../src/game/templates";
import type { PieceDef, Placement } from "../src/game/types";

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

// ── Pieces on more than one square ─────────────────────────────────────────

const big = (size: PieceDef["size"]): PieceDef => ({ id: "u:truck", name: "Truck", glyph: "T", facesForward: true, options: START_MOVES, ...(size ? { size } : {}) });
const START_MOVES = build(START_WAYS.R, false).options;
const at = (l: Placement[], id = "u:truck") => sorted(l.filter((x) => x.pieceId === id)).map((x) => `${x.color}${x.r}${x.c}`).join(" ");
const writeBig = (l: Placement[], size: PieceDef["size"], r: number, c: number, mirror = true, gone?: (r: number, c: number) => boolean) => writeSquare(l, 8, 8, { r, c }, "u:truck", "w", mirror, gone, buildRegistry([big(size)]));

test("a big piece is put down on all of its squares, and mirrored whole", () => {
  expect(at(writeBig([], "wide", 0, 2)!.placements)).toBe("w02 w03 b72 b73");
  expect(at(writeBig([], "long", 0, 2)!.placements)).toBe("w02 w12 b62 b72");
  expect(at(writeBig([], "square", 0, 2)!.placements)).toBe("w02 w03 w12 w13 b62 b63 b72 b73");
  // Where there's no room to the right, it goes to the left.
  expect(at(writeBig([], "wide", 0, 7)!.placements)).toBe("w06 w07 b76 b77");
  expect(at(writeBig([p(0, 3, "N", "w")], "wide", 0, 2, false)!.placements)).toBe("w01 w02");
  expect(writeBig([p(0, 3, "N", "w"), p(0, 1, "N", "w")], "wide", 0, 2, false)).toBeNull();
  expect(writeBig([], "long", 0, 2, false, (r) => r === 1)).toBeNull();
});
test("taking one square of it away takes all of it", () => {
  const on = writeBig([], "square", 0, 2)!.placements;
  expect(writeSquare(on, 8, 8, { r: 1, c: 3 }, null, "w", false, undefined, buildRegistry([big("square")]))!.placements.filter((x) => x.color === "w")).toEqual([]);
  const over = writeSquare(on, 8, 8, { r: 1, c: 3 }, "N", "w", true, undefined, buildRegistry([big("square")]))!.placements;
  expect(sorted(over)).toEqual([p(1, 3, "N", "w"), p(6, 3, "N", "b")]);
});

const chess = () => buildDefaultDesign(8, 8, "classic");
test("in the place of the Knights, it takes what's worth least beside them, and never a king", () => {
  const next = swapPiece(chess(), "N", big("wide"), chess());
  expect(at(next.placements)).toBe("w01 w02 w05 w06 b71 b72 b75 b76");
  expect(slotsOf(next, chess()).find((s) => s.id === "u:truck")!.each).toBe(2);
  // Everything that made room comes back with them.
  expect(sorted(putBack(next, "u:truck", chess()).placements)).toEqual(sorted(chess().placements));
  expect(at(swapPiece(chess(), "N", big("long"), chess()).placements)).toBe("w01 w06 w11 w16 b61 b66 b71 b76");
  expect(at(swapPiece(chess(), "Q", big("wide"), chess()).placements)).toBe("w02 w03 b72 b73");
  // Something small in its place again: the Bishops are back too.
  const small = swapPiece(next, "u:truck", { ...big(undefined), id: "u:small" }, chess());
  expect(at(small.placements, "u:small")).toBe("w01 w06 b71 b76");
  expect(at(small.placements, "B")).toBe("w02 w05 b72 b75");
});
test("a piece that becomes bigger or smaller stays on the board, once", () => {
  const with1 = swapPiece(chess(), "N", big(undefined)), with2 = refit({ ...with1, customPieces: [big("wide")] }, with1.customPieces);
  expect(at(with2.placements)).toBe("w01 w02 w05 w06 b71 b72 b75 b76");
  const back = refit({ ...with2, customPieces: [big(undefined)] }, with2.customPieces);
  expect(at(back.placements)).toBe("w01 w05 b71 b75");
  expect(refit(with2)).toBe(with2);
  expect(pieceCount(with2)).toBe(28);
});
test("half of one that lost its board moves over, or is gone", () => {
  const d = { ...chess(), placements: [p(3, 6, "u:truck", "w"), p(3, 5, "K", "w")], customPieces: [big("wide")] };
  expect(at(refit(d).placements)).toBe("w36 w37");
  expect(at(refit({ ...d, cols: 7 }).placements)).toBe("");
});
