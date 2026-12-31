import type { Color, Design, PieceDef } from "@/game/types";
import { broad, partsOf, tall } from "@/game/big";
import { buildRegistry, STANDARD_PIECE_IDS } from "@/game/pieces";
import { goneAt, isShaped } from "@/game/squares";
import type { Drawing } from "@/looks/resolve";
import type { SideFinish, VariantArt } from "@/looks/types";

/**
 * Draws the 1200x630 pictures that show up when someone shares a game, a piece
 * or an invite. Plain JavaScript on purpose: the site runs on Cloudflare
 * Workers, which have no canvas and no fonts. The shapes come from
 * share-glyphs.server.ts.
 */
const W = 1200;
const H = 630;
type RGB = [number, number, number];
const INK: RGB = [24, 22, 34];
const PAPER: RGB = [250, 247, 239];
const SOFT: RGB = [188, 184, 202];
const LIGHT: RGB = [235, 229, 217];
const DARK: RGB = [82, 83, 111];
const RAINBOW: RGB[] = [[255, 59, 59], [255, 159, 28], [255, 225, 77], [74, 222, 128], [56, 189, 248], [167, 139, 250]];

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>));
  return new Uint8Array(await out.arrayBuffer());
}
const inflate = (b: Uint8Array) => pipe(b, new DecompressionStream("deflate"));
const deflate = (b: Uint8Array) => pipe(b, new CompressionStream("deflate"));

// ── Shapes ────────────────────────────────────────────────────────────────
type Pack = { index: typeof import("./share-glyphs.server").INDEX; blob: Uint8Array };
let packPromise: Promise<Pack> | null = null;
function pack(): Promise<Pack> {
  return (packPromise ??= import("./share-glyphs.server").then((m) => ({
    index: m.INDEX,
    blob: Uint8Array.from(atob(m.BLOB), (c) => c.charCodeAt(0)),
  })));
}
const shapeCache = new Map<number, Promise<Uint8Array>>();
function shape(p: Pack, at: number, len: number): Promise<Uint8Array> {
  let s = shapeCache.get(at);
  if (!s) { s = inflate(p.blob.subarray(at, at + len)); shapeCache.set(at, s); }
  return s;
}

/** A picture with its own colours, or a one-colour shape. */
type Art = { w: number; h: number; rgba: Uint8Array; flipForWhite?: boolean } | { w: number; h: number; mask: Uint8Array };

// ── Canvas ────────────────────────────────────────────────────────────────
class Canvas {
  px = new Uint8Array(W * H * 3);
  fill(x0: number, y0: number, w: number, h: number, [r, g, b]: RGB) {
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) {
      let i = (y * W + Math.max(0, x0)) * 3;
      for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) { this.px[i++] = r; this.px[i++] = g; this.px[i++] = b; }
    }
  }
  blend(x: number, y: number, [r, g, b]: RGB, a: number) {
    if (a <= 0 || x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.px[i] += (r - this.px[i]) * a;
    this.px[i + 1] += (g - this.px[i + 1]) * a;
    this.px[i + 2] += (b - this.px[i + 2]) * a;
  }
  oval(cx: number, cy: number, rx: number, ry: number, color: RGB) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
      // How far outside it this is, in pixels.
      const out = d ? ((d - 1) * d) / Math.hypot(dx / rx, dy / ry) : -1;
      this.blend(x, y, color, Math.max(0, Math.min(1, 0.5 - out)));
    }
  }
  /** Stamp a mask at its own size. */
  stamp(mask: Uint8Array, w: number, h: number, x: number, y: number, color: RGB) {
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) this.blend(x + c, y + r, color, mask[r * w + c] / 255);
  }
  /** Draw art into a square. One-colour shapes get the side's colour and an
   *  outline in the other, the way pieces look on the board. */
  piece(art: Art, x: number, y: number, size: number, side: Color, width = size) {
    const color = side === "w" ? ([255, 255, 255] as RGB) : ([12, 12, 16] as RGB);
    const edge = side === "w" ? ([12, 12, 16] as RGB) : ([255, 255, 255] as RGB);
    const k = Math.min(width / art.w, size / art.h);
    const w = Math.round(art.w * k), h = Math.round(art.h * k);
    const ox = x + ((width - w) >> 1), oy = y + ((size - h) >> 1);
    if ("rgba" in art) {
      const px = scaleRgba(art.rgba, art.w, art.h, w, h);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const i = (r * w + c) * 4;
        const rgb: RGB = art.flipForWhite && side === "w" ? [255 - px[i], 255 - px[i + 1], 255 - px[i + 2]] : [px[i], px[i + 1], px[i + 2]];
        this.blend(ox + c, oy + r, rgb, px[i + 3] / 255);
      }
      return;
    }
    const pad = Math.max(2, Math.round(size / 36));
    const mask = scaleMask(art.mask, art.w, art.h, w, h);
    const halo = spread(mask, w, h, pad);
    const hw = w + pad * 2;
    for (let r = 0; r < h + pad * 2; r++) for (let c = 0; c < hw; c++) this.blend(ox - pad + c, oy - pad + r, edge, (halo[r * hw + c] / 255) * 0.85);
    this.stamp(mask, w, h, ox, oy, color);
  }
}

/** Average when shrinking, smooth and re-sharpen when growing. */
function scaleMask(src: Uint8Array, sw: number, sh: number, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const kx = sw / w, ky = sh / h;
  if (kx >= 1) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.min(sw, Math.ceil((x + 1) * kx)));
      const y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.min(sh, Math.ceil((y + 1) * ky)));
      let sum = 0;
      for (let r = y0; r < y1; r++) for (let c = x0; c < x1; c++) sum += src[r * sw + c];
      out[y * w + x] = sum / ((x1 - x0) * (y1 - y0));
    }
    return out;
  }
  const at = (c: number, r: number) => (c < 0 || r < 0 || c >= sw || r >= sh ? 0 : src[r * sw + c]);
  const sharpen = Math.max(1, 0.8 / kx);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = (x + 0.5) * kx - 0.5, fy = (y + 0.5) * ky - 0.5;
    const cx = Math.floor(fx), cy = Math.floor(fy), tx = fx - cx, ty = fy - cy;
    const v = (at(cx, cy) * (1 - tx) + at(cx + 1, cy) * tx) * (1 - ty) + (at(cx, cy + 1) * (1 - tx) + at(cx + 1, cy + 1) * tx) * ty;
    out[y * w + x] = Math.max(0, Math.min(255, (v - 127.5) * sharpen + 127.5));
  }
  return out;
}

function scaleRgba(src: Uint8Array, sw: number, sh: number, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  const kx = sw / w, ky = sh / h;
  // Growing: blend the four nearest pixels, so edges stay smooth.
  if (kx < 1) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(sw - 1, (x + 0.5) * kx - 0.5)), fy = Math.max(0, Math.min(sh - 1, (y + 0.5) * ky - 0.5));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0, o = (y * w + x) * 4;
      const corners = [[x0, y0, (1 - tx) * (1 - ty)], [x1, y0, tx * (1 - ty)], [x0, y1, (1 - tx) * ty], [x1, y1, tx * ty]];
      let r = 0, g = 0, b = 0, a = 0;
      for (const [cx, cy, k] of corners) {
        const i = (cy * sw + cx) * 4, al = src[i + 3] * k;
        r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al; a += al;
      }
      if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
      out[o + 3] = a;
    }
    return out;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * kx), x1 = Math.max(x0 + 1, Math.min(sw, Math.ceil((x + 1) * kx)));
    const y0 = Math.floor(y * ky), y1 = Math.max(y0 + 1, Math.min(sh, Math.ceil((y + 1) * ky)));
    let r = 0, g = 0, b = 0, a = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * sw + xx) * 4, al = src[i + 3];
      r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al; a += al;
    }
    const o = (y * w + x) * 4;
    if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
    out[o + 3] = a / ((x1 - x0) * (y1 - y0));
  }
  return out;
}

/** Grow a mask by `pad` pixels on every side (two quick passes). */
function spread(mask: Uint8Array, w: number, h: number, pad: number): Uint8Array {
  const W2 = w + pad * 2, H2 = h + pad * 2;
  const a = new Uint8Array(W2 * h), out = new Uint8Array(W2 * H2);
  for (let y = 0; y < h; y++) for (let x = 0; x < W2; x++) {
    let m = 0;
    for (let c = Math.max(0, x - pad * 2); c <= Math.min(w - 1, x); c++) if (mask[y * w + c] > m) m = mask[y * w + c];
    a[y * W2 + x] = m;
  }
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    let m = 0;
    for (let r = Math.max(0, y - pad * 2); r <= Math.min(h - 1, y); r++) if (a[r * W2 + x] > m) m = a[r * W2 + x];
    out[y * W2 + x] = m;
  }
  return out;
}

// ── Letters ───────────────────────────────────────────────────────────────
type Face = "title" | "body";
/** Letters we can't draw lose their accent or drop out. */
function drawable(p: Pack, face: Face, text: string): string {
  const has = (c: string) => c in p.index[face];
  return Array.from(text.replace(/\s+/g, " ").trim())
    .map((c) => (has(c) ? c : Array.from(c.normalize("NFD")).filter(has).join("")))
    .join("").replace(/ +/g, " ").trim();
}
function widthOf(p: Pack, face: Face, text: string): number {
  let w = 0;
  for (const c of text) w += p.index[face][c][0];
  return w;
}
function wrap(p: Pack, face: Face, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = "";
  for (let word of drawable(p, face, text).split(" ")) {
    while (widthOf(p, face, word) > max) {
      let cut = word.length - 1;
      while (cut > 1 && widthOf(p, face, word.slice(0, cut)) > max) cut--;
      if (line) { out.push(line); line = ""; }
      out.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (widthOf(p, face, next) > max) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  if (out.length > lines) {
    let last = out[lines - 1];
    while (last && widthOf(p, face, `${last}…`) > max) last = last.slice(0, -1);
    return [...out.slice(0, lines - 1), `${last.trimEnd()}…`];
  }
  return out;
}
async function write(p: Pack, cv: Canvas, face: Face, text: string, x: number, y: number, color: RGB) {
  let pen = x;
  for (const c of text) {
    const g = p.index[face][c];
    if (g.length > 1) cv.stamp(await shape(p, g[5], g[6]), g[3], g[4], Math.round(pen + g[1]), y + g[2], color);
    pen += g[0];
  }
}

// ── Pieces ────────────────────────────────────────────────────────────────
/** Reads one approved picture. Null when it can't be shown. */
export type LoadArt = (url: string) => Promise<Uint8Array | null>;

/** The look rules of the game, handed in so this file stays free of page code.
 *  See src/lib/share-looks.server.ts. */
export type Wardrobe = {
  drawing: (piece: { id: string; color: Color }, def: PieceDef | undefined, art?: VariantArt | null) => Drawing;
  finish: (art: VariantArt | null | undefined, side: Color) => SideFinish;
  /** Built-in pieces, and everything in the classic set, draw as plain symbols. */
  plain: (id: string, art?: VariantArt | null) => boolean;
  board: (art?: VariantArt | null) => string | null;
};
type Kit = { loadArt: LoadArt; looks: Wardrobe };

type Packed = [w: number, h: number, colours: number, at: number, len: number];
async function sprite(p: Pack, s: Packed | undefined): Promise<Art | null> {
  if (!s) return null;
  const [w, h, n, at, len] = s;
  const raw = await shape(p, at, len);
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set(raw.subarray(raw[n * 4 + i] * 4, raw[n * 4 + i] * 4 + 4), i * 4);
  return { w, h, rgba };
}
const asMask = (a: Art): Art =>
  "mask" in a ? a : { w: a.w, h: a.h, mask: Uint8Array.from({ length: a.w * a.h }, (_, i) => a.rgba[i * 4 + 3]) };

async function pictureAt(p: Pack, src: string, kit: Kit): Promise<Art | null> {
  if (src.startsWith("art:")) return sprite(p, p.index.art[src]);
  const png = await kit.loadArt(src).catch(() => null);
  return png ? decodePng(png).catch(() => null) : null;
}

/** What one piece looks like, ready to draw. `base` is what it stands on when one picture serves both sides.
 *  `fromAbove` marks the game's own Juggernaut, drawn with its face at the bottom. */
type Outfit = { art: Art; base?: SideFinish; fromAbove?: boolean };

function halfTurn(art: Art): Art {
  if (!("rgba" in art)) return art;
  const { rgba } = art, out = new Uint8Array(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) out.set(rgba.subarray(i, i + 4), rgba.length - 4 - i);
  return { ...art, rgba: out };
}

async function outfit(p: Pack, id: string, side: Color, def: PieceDef | undefined, va: VariantArt | null | undefined, kit: Kit): Promise<Outfit> {
  const d = kit.looks.drawing({ id, color: side }, def, va);
  const fromAbove = def?.special === "juggernaut" && !va?.looks?.[id];
  if (d.kind !== "symbol") {
    const art = await pictureAt(p, d.src, kit);
    if (art) return { art, base: d.kind === "shared" ? kit.looks.finish(va, side) : undefined, fromAbove };
    // A maker's picture that hasn't passed the check yet: the piece as it was before.
    if (va?.looks?.[id]) {
      const { [id]: _unchecked, ...looks } = va.looks;
      return outfit(p, id, side, def, { ...va, looks }, kit);
    }
  }
  const plain = kit.looks.plain((d.kind === "symbol" && d.piece) || id, va);
  const glyph = Array.from(def?.glyph ?? "").find((c) => c in p.index.piece || c in p.index.emoji) ?? "♟";
  if (plain && def?.special === "juggernaut") {
    const art = (await sprite(p, p.index.juggernaut))!;
    return { art: { ...art, flipForWhite: true } as Art, fromAbove };
  }
  if (plain && def?.special === "prism") return { art: prismArt() };
  const symbol: Art = glyph in p.index.piece
    ? { w: p.index.box, h: p.index.box, mask: await shape(p, p.index.piece[glyph][0], p.index.piece[glyph][1]) }
    : (await sprite(p, p.index.emoji[glyph]))!;
  return plain ? { art: asMask(symbol) } : { art: symbol, base: kit.looks.finish(va, side) };
}

/** First colour in a CSS colour or gradient. */
function cssColour(css: string): RGB {
  const m = /#([0-9a-f]{6})/i.exec(css);
  const n = parseInt(m?.[1] ?? "808080", 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

/** The same as `Stand` on the board: the picture with a thin outline, on a base in the side's colors. */
function drawOutfit(cv: Canvas, o: Outfit, x: number, y: number, size: number, side: Color, onPlate = false) {
  if (!o.base) { cv.piece(o.art, x, y, size, side); return; }
  const line = cssColour(o.base.line), rim = cssColour(o.base.rim), edge = Math.max(1.2, size * 0.026);
  const cx = x + size / 2, rx = size * 0.45, ry = size * 0.15;
  if (!onPlate) {
    cv.oval(cx, y + size * 0.84, rx, ry, line);
    cv.oval(cx, y + size * 0.84, rx - edge, ry - edge, rim);
    cv.oval(cx, y + size * 0.785, rx, ry, line);
    cv.oval(cx, y + size * 0.785, rx - edge, ry - edge, rim);
    cv.oval(cx, y + size * 0.785, rx - edge * 1.7, ry - edge * 1.7, cssColour(o.base.fill));
  }
  const inner = Math.round(size * 0.81), left = Math.round(x + (size - inner) / 2), top = Math.round(y + size * (onPlate ? 0.095 : 0.01));
  // A chess sign has no color of its own. It takes the side's, with an outline.
  if ("mask" in o.art) { cv.piece(o.art, left, top, inner, side); return; }
  const k = Math.min(inner / o.art.w, inner / o.art.h), w = Math.round(o.art.w * k), h = Math.round(o.art.h * k), pad = Math.max(1, Math.round(edge * 0.6));
  const ox = left + ((inner - w) >> 1), oy = top + inner - h, px = scaleRgba(o.art.rgba, o.art.w, o.art.h, w, h);
  // As on the board, the bottom is a little round, so a square photo doesn't hide the base.
  const round = (i: number) => Math.hypot(((i % w) + 0.5) / (w / 2) - 1, Math.max(0, (Math.floor(i / w) + 0.5 - h) / (h * 0.09) + 1)) <= 1 || Math.floor(i / w) < h * 0.91 ? 1 : 0;
  // What is see-through gets a light backing, so the outline doesn't color it.
  const mask = Uint8Array.from({ length: w * h }, (_, i) => round(i) * Math.min(255, px[i * 4 + 3] * 12));
  cv.stamp(spread(mask, w, h, pad), w + pad * 2, h + pad * 2, ox - pad, oy - pad, line);
  cv.stamp(mask, w, h, ox, oy, [237, 237, 237]);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const i = (r * w + c) * 4;
    cv.blend(ox + c, oy + r, [px[i], px[i + 1], px[i + 2]], (px[i + 3] / 255) * round(i / 4));
  }
}

function prismArt(): Art {
  const n = 96, rgba = new Uint8Array(n * n * 4);
  for (let y = 12; y < 80; y++) {
    const half = ((y - 10) / 70) * 40;
    for (let x = Math.ceil(48 - half); x <= 48 + half; x++) {
      const t = Math.min(0.999, (x + y) / (2 * n) + 0.05) * (RAINBOW.length - 1);
      const a = RAINBOW[Math.floor(t)], b = RAINBOW[Math.floor(t) + 1], f = t % 1, i = (y * n + x) * 4;
      for (let k = 0; k < 3; k++) rgba[i + k] = a[k] + (b[k] - a[k]) * f;
      rgba[i + 3] = 255;
    }
  }
  return { w: n, h: n, rgba };
}

/** The two squares of the board this variant uses, at one square's size. */
async function squares(p: Pack, kit: Kit, art: VariantArt | null | undefined, cell: number) {
  const theme = kit.looks.board(art);
  const tile = async (part: "light" | "dark") => {
    const t = theme ? await sprite(p, p.index.board[`${theme}_${part}`]) : null;
    return t && "rgba" in t ? scaleRgba(t.rgba, t.w, t.h, cell, cell) : null;
  };
  const [light, dark] = await Promise.all([tile("light"), tile("dark")]);
  return (cv: Canvas, x: number, y: number, isDark: boolean) => {
    cv.fill(x, y, cell, cell, isDark ? DARK : LIGHT);
    const px = isDark ? dark : light;
    if (!px) return;
    for (let r = 0; r < cell; r++) for (let c = 0; c < cell; c++) {
      const i = (r * cell + c) * 4;
      cv.blend(x + c, y + r, [px[i], px[i + 1], px[i + 2]], px[i + 3] / 255);
    }
  };
}

async function drawBoard(p: Pack, cv: Canvas, design: Design, x: number, y: number, box: number, kit: Kit) {
  const rows = Math.max(1, Math.min(16, design.rows | 0)), cols = Math.max(1, Math.min(16, design.cols | 0));
  const cell = Math.floor(box / Math.max(rows, cols));
  const bw = cell * cols, bh = cell * rows;
  const ox = x + ((box - bw) >> 1), oy = y + ((box - bh) >> 1);
  const gone = goneAt(design);
  // The pale edge goes around each square, so it follows a board with squares cut out.
  if (!isShaped(design)) cv.fill(ox - 5, oy - 5, bw + 10, bh + 10, PAPER);
  else for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!gone(r, c)) cv.fill(ox + c * cell - 5, oy + (rows - 1 - r) * cell - 5, cell + 10, cell + 10, PAPER);
  const square = await squares(p, kit, design.art, cell);
  // White at the bottom, like the board looks to the player who opens it.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!gone(r, c)) square(cv, ox + c * cell, oy + (rows - 1 - r) * cell, (r + c) % 2 === 0);
  const registry = buildRegistry(design.customPieces ?? []);
  const outfits = new Map<string, Promise<Outfit>>();
  const inset = Math.max(1, Math.round(cell * 0.04));
  const placements = (design.placements ?? []).slice(0, 256).filter((q) => q.r >= 0 && q.c >= 0 && q.r < rows && q.c < cols);
  const halves = new Set<string>(), parts = partsOf({ rows, cols, placements }, registry);
  for (const pl of placements) {
    const part = parts.get(`${pl.r},${pl.c}`) ?? 0;
    if (halves.has(`${pl.r},${pl.c}`) || part & 3) continue;
    const key = `${pl.pieceId}:${pl.color}`;
    if (!outfits.has(key)) outfits.set(key, outfit(p, pl.pieceId, pl.color, registry[pl.pieceId], design.art, kit));
    const o = await outfits.get(key)!;
    // A big piece as `BigGlyph` draws it, from the lowest square on its left.
    if (part) {
      const w = broad(part >> 2), h = tall(part >> 2), left = ox + pl.c * cell, top = oy + (rows - h - pl.r) * cell;
      if (w * h === 4) { drawOutfit(cv, o, left + inset * 2, top + inset * 2, cell * 2 - inset * 4, pl.color); continue; }
      const { fill, line } = kit.looks.finish(design.art, pl.color), edge = Math.max(1, Math.round(cell * 0.05));
      cv.fill(left + inset, top + inset, cell * w - inset * 2, cell * h - inset * 2, cssColour(line));
      cv.fill(left + inset + edge, top + inset + edge, cell * w - (inset + edge) * 2, cell * h - (inset + edge) * 2, cssColour(fill));
      // White is at the bottom, so its front is at the top.
      const small = cell - (inset + edge) * 2, front = pl.color === "w" ? 0 : cell;
      drawOutfit(cv, o, left + (w === 2 ? cell >> 1 : 0) + inset + edge, top + (h === 2 ? front : 0) + inset + edge, small, pl.color, true);
      continue;
    }
    // A Juggernaut stands on two squares.
    const wide = registry[pl.pieceId]?.special === "juggernaut"
      && placements.some((q) => q.pieceId === pl.pieceId && q.color === pl.color && q.r === pl.r && q.c === pl.c + 1);
    if (wide) halves.add(`${pl.r},${pl.c + 1}`);
    const size = cell - inset * 2, left = ox + pl.c * cell + inset, top = oy + (rows - 1 - pl.r) * cell + inset;
    // White is at the bottom, so its Juggernauts turn to face up the board.
    if (wide && !o.base) cv.piece(pl.color === "w" && o.fromAbove ? halfTurn(o.art) : o.art, left, top, size, pl.color, cell * 2 - inset * 2);
    else drawOutfit(cv, o, left, top, size, pl.color);
  }
}

// ── Pictures ──────────────────────────────────────────────────────────────
export type ShareCard = {
  /** Small line above the name, e.g. "Sam challenged you to". */
  lead?: string;
  name: string;
  /** Lines under the name. */
  below: string[];
} & ({ design: Design } | { piece: PieceDef });

export async function drawShareCard(card: ShareCard, kit: Kit): Promise<Uint8Array> {
  const p = await pack();
  const cv = new Canvas();
  cv.fill(0, 0, W, H, INK);
  for (let x = 0; x < W; x++) {
    const t = (x / (W - 1)) * (RAINBOW.length - 1), i = Math.min(RAINBOW.length - 2, Math.floor(t)), f = t - i;
    cv.fill(x, H - 10, 1, 10, [0, 1, 2].map((k) => RAINBOW[i][k] + (RAINBOW[i + 1][k] - RAINBOW[i][k]) * f) as RGB);
  }

  const left = 56, textWidth = 510;
  cv.piece((await sprite(p, p.index.logo))!, left, 44, 64, "w");
  await write(p, cv, "body", "Prism Chess", left + 80, 58, PAPER);

  const title = wrap(p, "title", card.name, textWidth, 3);
  if (title.length === 0) title.push("Prism Chess");
  const lead = card.lead ? wrap(p, "body", card.lead, textWidth, 2) : [];
  const below = card.below.flatMap((l) => wrap(p, "body", l, textWidth, 2)).slice(0, 4);
  const tall = lead.length * 42 + title.length * 76 + 16 + below.length * 42;
  let y = Math.max(136, 340 - (tall >> 1));
  for (const l of lead) { await write(p, cv, "body", l, left, y, SOFT); y += 42; }
  for (const l of title) { await write(p, cv, "title", l, left, y, PAPER); y += 76; }
  y += 16;
  for (const l of below) { await write(p, cv, "body", l, left, y, SOFT); y += 42; }

  if ("design" in card) {
    await drawBoard(p, cv, card.design, 616, 40, 536, kit);
  } else {
    cv.fill(616, 40, 536, 536, PAPER);
    const square = await squares(p, kit, null, 263);
    for (const [c, r] of [[0, 0], [1, 0], [0, 1], [1, 1]]) square(cv, 621 + c * 263, 45 + r * 263, (c + r) % 2 === 1);
    drawOutfit(cv, await outfit(p, card.piece.id, "w", card.piece, null, kit), 704, 128, 360, "w");
  }
  return encodePng(cv.px);
}

/** The game's own pieces, for the Wizard to put on its cover: the most seen first, and after them the ordinary
 *  ones that wear something else in this game, the king first. `there` is false for one that isn't on the board
 *  at the start. A picture that isn't approved yet stays out: then only the name goes along. */
export async function coverPieces(design: Design, kit: Kit): Promise<{ name: string; there: boolean; load: () => Promise<Uint8Array | undefined> }[]> {
  const p = await pack(), own = design.customPieces ?? [], registry = buildRegistry(own), seen = new Map<string, number>();
  for (const { pieceId } of (design.placements ?? []).slice(0, 256)) seen.set(pieceId, (seen.get(pieceId) ?? 0) + 1);
  const ordinary = (id: string) => STANDARD_PIECE_IDS.includes(id), times = (id: string) => seen.get(id) ?? 0;
  const ids = [
    ...[...new Set([...seen.keys(), ...own.map((d) => d.id)])].filter((id) => registry[id] && !ordinary(id)).sort((a, b) => times(b) - times(a)),
    ...STANDARD_PIECE_IDS.filter((id) => seen.has(id) && design.art?.looks?.[id]),
  ];
  return ids.map((id) => ({
    name: registry[id].name, there: seen.has(id),
    load: async () => {
      const d = kit.looks.drawing({ id, color: "w" }, registry[id], design.art);
      const art = d.kind === "symbol" ? null : await pictureAt(p, d.src, kit);
      return art && "rgba" in art ? encodePng(art.rgba, art.w, art.h, 4) : undefined;
    },
  }));
}

// ── PNG ───────────────────────────────────────────────────────────────────
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = CRC[(c ^ out[i]) & 255] ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}
async function encodePng(px: Uint8Array, w = W, h = H, channels: 3 | 4 = 3): Promise<Uint8Array> {
  const row = w * channels, raw = new Uint8Array((row + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (row + 1), s = y * row;
    // Rows that repeat the one above (squares, background) pack to almost nothing.
    raw[o] = y ? 2 : 0;
    for (let i = 0; i < row; i++) raw[o + 1 + i] = y ? px[s + i] - px[s + i - row] : px[s + i];
  }
  const head = new Uint8Array(13);
  const v = new DataView(head.buffer);
  v.setUint32(0, w); v.setUint32(4, h); head[8] = 8; head[9] = channels === 4 ? 6 : 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of parts) { out.set(c, at); at += c.length; }
  return out;
}

/** Reads the plain PNGs our own upload makes (8 bits, not interlaced, small). */
export async function decodePng(b: Uint8Array): Promise<{ w: number; h: number; rgba: Uint8Array } | null> {
  if (b.length < 45 || b[0] !== 137 || b[1] !== 80) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const w = view.getUint32(16), h = view.getUint32(20), type = b[25];
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type];
  if (b[24] !== 8 || b[28] !== 0 || !channels || w < 1 || h < 1 || w > 600 || h > 600) return null;
  let palette: Uint8Array | null = null, clear: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  for (let at = 8; at + 12 <= b.length; ) {
    const len = view.getUint32(at), kind = String.fromCharCode(b[at + 4], b[at + 5], b[at + 6], b[at + 7]);
    const data = b.subarray(at + 8, at + 8 + len);
    if (kind === "PLTE") palette = data;
    else if (kind === "tRNS") clear = data;
    else if (kind === "IDAT") idat.push(data);
    else if (kind === "IEND") break;
    at += 12 + len;
  }
  const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of idat) { joined.set(c, o); o += c.length; }
  const raw = await inflate(joined);
  const stride = w * channels;
  if (raw.length < (stride + 1) * h) return null;
  const rgba = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride), row = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const a = i >= channels ? row[i - channels] : 0, up = prev[i], c = i >= channels ? prev[i - channels] : 0;
      let add = 0;
      if (f === 1) add = a;
      else if (f === 2) add = up;
      else if (f === 3) add = (a + up) >> 1;
      else if (f === 4) {
        const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      row[i] = x + add;
    }
    for (let x = 0; x < w; x++) {
      const i = x * channels, d = (y * w + x) * 4;
      if (type === 3) {
        const n = row[i];
        rgba[d] = palette?.[n * 3] ?? 0; rgba[d + 1] = palette?.[n * 3 + 1] ?? 0; rgba[d + 2] = palette?.[n * 3 + 2] ?? 0;
        rgba[d + 3] = clear?.[n] ?? 255;
      } else {
        const grey = type === 0 || type === 4;
        rgba[d] = row[i]; rgba[d + 1] = row[grey ? i : i + 1]; rgba[d + 2] = row[grey ? i : i + 2];
        rgba[d + 3] = type === 6 ? row[i + 3] : type === 4 ? row[i + 1] : 255;
      }
    }
    [prev, row] = [row, prev];
  }
  return { w, h, rgba };
}
