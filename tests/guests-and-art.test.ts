// Run with: bun test
import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves } from "../src/game/moves";
import type { Color, Move } from "../src/game/types";
import { currentState, designProblem, refereeMove } from "../src/lib/match-rules";
import { checkImage } from "../src/lib/image-check";
import { cleanDesignArt, isOwnArtUrl } from "../src/lib/art-url";
import { clearBackground, clearFlat, contentBox, edgeColours, frameBox, hasClearParts, holdView, viewFor, type Pixels } from "../src/lib/image-edit";
import { decodePng, drawShareCard } from "../src/lib/share-image.server";

const finish = { line: "#111111", rim: "#888888", fill: "#ffffff" };
const kit = { loadArt: async () => null, looks: { drawing: () => ({ kind: "symbol" as const }), finish: () => finish, plain: () => true, board: () => null } };
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

test("the referee accepts every legal move of every built-in game and nothing else", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const g of BUILTIN_GAMES) {
    const design = g.build();
    expect(designProblem(design)).toBeNull();
    const played: Move[] = [];
    for (let ply = 0; ply < 24; ply++) {
      const state = currentState(design, played);
      const legal = allLegalMoves(state);
      if (!legal.length) break;
      const pick = legal[Math.floor(random() * legal.length)];
      const other: Color = state.turn === "w" ? "b" : "w";
      expect(refereeMove(design, played, pick, other).ok).toBe(false);
      const res = refereeMove(design, played, JSON.parse(JSON.stringify(pick)), state.turn);
      if (!res.ok) throw new Error(`${g.id} ply ${ply}: ${res.error} ${JSON.stringify(pick)}`);
      played.push(res.move);
      if (res.status.kind !== "ongoing" && res.status.kind !== "check") break;
    }
  }
});

test("made-up moves are refused", () => {
  const design = BUILTIN_GAMES[0].build();
  const [real] = allLegalMoves(currentState(design, []));
  expect(refereeMove(design, [], { ...real, to: { r: 7, c: 4 } }, "w").ok).toBe(false);
  expect(refereeMove(design, [], { ...real, from: { r: 99, c: -1 } }, "w").ok).toBe(false);
  expect(refereeMove(design, [], {} as Move, "w").ok).toBe(false);
});

test("pictures lose everything that isn't the picture", () => {
  const extra = new Uint8Array([0, 0, 0, 5, 0x74, 0x45, 0x58, 0x74, 104, 101, 108, 108, 111, 0, 0, 0, 0]);
  const at = 33;
  const padded = new Uint8Array([...PNG.slice(0, at), ...extra, ...PNG.slice(at), ...new TextEncoder().encode("<script>")]);
  const ok = checkImage(padded)!;
  expect([ok.width, ok.height, ok.type]).toEqual([1, 1, "image/png"]);
  expect(ok.bytes).toEqual(PNG);
  expect(checkImage(PNG.slice(0, 40))).toBeNull();
  expect(checkImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
});

test("only our own picture addresses survive in a design", () => {
  const mine = "/api/public/piece-img/00000000-0000-4000-8000-000000000000/piece-a.png";
  expect(isOwnArtUrl(mine)).toBe(true);
  for (const bad of ["https://x.test/a.png", "//x.test/a.png", "javascript:alert(1)", `${mine}/../../x`, `https://x.test${mine}`]) {
    expect(isOwnArtUrl(bad)).toBe(false);
  }
  const d = { ...BUILTIN_GAMES[0].build(), customPieces: [{ id: "u:1", name: "a", glyph: "a", imageUrl: "https://x.test/a.png" }] };
  expect(cleanDesignArt(d).customPieces[0].imageUrl).toBeUndefined();
  const looks = { K: { from: "upload" as const, white: "data:image/png;base64,xx" }, Q: { from: "upload" as const, white: mine }, R: { from: "library" as const, id: "animals/fox" } };
  expect(Object.keys(cleanDesignArt({ ...d, art: { looks } }).art!.looks!)).toEqual(["Q", "R"]);
});

/** A dark circle on slightly uneven paper, like a phone photo of a drawing. */
function drawing(): Pixels {
  const width = 200, height = 160, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, ink = Math.hypot(x - 100, y - 80) < 40;
    const paper = 225 - x * 0.25 + ((x * 7 + y * 13) % 5);
    data[i] = ink ? 40 : paper; data[i + 1] = ink ? 60 : paper - 5; data[i + 2] = ink ? 140 : paper - 15; data[i + 3] = 255;
  }
  return { width, height, data };
}

test("the background goes and the drawing stays", () => {
  const src = drawing();
  expect(hasClearParts(src)).toBe(false);
  expect(edgeColours(src).even).toBeGreaterThan(0.55);
  const cut = clearBackground(src, 35);
  const alpha = (x: number, y: number) => cut.data[(y * 200 + x) * 4 + 3];
  expect([alpha(0, 0), alpha(199, 159), alpha(100, 10)]).toEqual([0, 0, 0]);
  expect(alpha(100, 80)).toBe(255);
  const box = contentBox(cut)!;
  expect(Math.abs(box.w - 80)).toBeLessThan(5);
  expect(hasClearParts(cut)).toBe(true);
  const frame = frameBox(cut, 1, viewFor(cut, 1, box));
  expect(frame.x < box.x && frame.x + frame.w > box.x + box.w).toBe(true);
});

test("a cover always fills its frame", () => {
  const src = { width: 400, height: 900 };
  const f = frameBox(src, 1200 / 630, holdView(src, 1200 / 630, { cx: -500, cy: 5000, zoom: 0.1 }, true));
  expect(f.x).toBeGreaterThanOrEqual(-0.001);
  expect(f.y + f.h).toBeLessThanOrEqual(900.001);
});

test("share pictures come out as real 1200x630 PNGs, whatever the name", async () => {
  for (const name of ["Menagerie", "مرحبا 你好", "A".repeat(200), ""]) {
    const png = await drawShareCard({ name, below: ["x"], design: BUILTIN_GAMES[0].build() }, kit);
    const ok = checkImage(png)!;
    expect([ok.width, ok.height]).toEqual([1200, 630]);
  }
  expect((await decodePng(PNG))?.w).toBe(1);
});

test("the Wizard's drawing loses its bright background, also between its legs", () => {
  const w = 40, h = 40, data = new Uint8ClampedArray(w * h * 4);
  const at = (x: number, y: number, c: number[]) => data.set([...c, 255], (y * w + x) * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inside = x >= 10 && x < 30 && y >= 10 && y < 30, gap = x >= 17 && x < 23 && y >= 17 && y < 23;
    at(x, y, inside && !gap ? (x < 20 ? [200, 30, 40] : [120, 40, 140]) : [240, 20, 150]);
  }
  const out = clearFlat({ width: w, height: h, data }).data, alpha = (x: number, y: number) => out[(y * w + x) * 4 + 3];
  expect(alpha(2, 2)).toBe(0);
  expect(alpha(20, 20)).toBe(0);
  expect(alpha(13, 20)).toBe(255);
  expect(alpha(27, 20)).toBe(255);
});

test("a piece with one picture for both sides stands on a light base for White and a dark one for Black in a share picture", async () => {
  const { deflateSync, inflateSync, crc32 } = await import("node:zlib");
  // A pale picture, the same for both sides.
  const chunk = (type: string, data: Uint8Array) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(40, 0); head.writeUInt32BE(40, 4); head.set([8, 6, 0, 0, 0], 8);
  const pale = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.alloc(40 * 161, 235).map((v, i) => (i % 161 ? v : 0)))), chunk("IEND", new Uint8Array())]);
  const side = { w: { line: "#0b3d2e", rim: "#d9a441", fill: "#fdf6e3" }, b: { line: "#dfb35f", rim: "#1f7a55", fill: "#12211d" } };
  const looks = { ...kit.looks, drawing: () => ({ kind: "shared" as const, src: "x" }), finish: (_: unknown, c: Color) => side[c], plain: () => false };
  const design = { rows: 1, cols: 2, customPieces: [{ id: "u:a", name: "A", glyph: "?", moves: [], value: 1 }], placements: [{ r: 0, c: 0, pieceId: "u:a", color: "w" }, { r: 0, c: 1, pieceId: "u:a", color: "b" }] };
  const png = await drawShareCard({ name: "x", below: [], design: design as never }, { looks, loadArt: async () => new Uint8Array(pale) });
  // The card is too big for our own reader. Each row is one byte, then red, green and blue, plain or as the change from the row above.
  const data: Buffer[] = [];
  for (let at = 8; at < png.length; at += 12 + Buffer.from(png).readUInt32BE(at)) if (Buffer.from(png.subarray(at + 4, at + 8)).toString() === "IDAT") data.push(Buffer.from(png.subarray(at + 8, at + 8 + Buffer.from(png).readUInt32BE(at))));
  const raw = inflateSync(Buffer.concat(data)), stride = 1200 * 3 + 1;
  expect(raw.length).toBe(stride * 630);
  for (let y = 0; y < 630; y++) {
    expect([0, 2]).toContain(raw[y * stride]);
    if (raw[y * stride] === 2) for (let i = 1; i < stride; i++) raw[y * stride + i] += raw[(y - 1) * stride + i];
  }
  const has = (x0: number, hex: number) => { for (let y = 0; y < 630; y++) for (let x = x0; x < x0 + 268; x++) { const i = y * stride + 1 + x * 3; if (((raw[i] << 16) | (raw[i + 1] << 8) | raw[i + 2]) === hex) return true; } return false; };
  expect([has(616, 0xfdf6e3), has(616, 0x12211d), has(884, 0x12211d), has(884, 0xfdf6e3)]).toEqual([true, false, true, false]);
});
