/**
 * Picture editing that runs entirely on the player's own device. Nothing is sent
 * anywhere until they press save, and it costs nothing per picture.
 */
const WORK_SIZE = 900;

export type Box = { x: number; y: number; w: number; h: number };

/** Read a photo or drawing and bring it down to a size a phone can work with. */
export async function openPicture(file: File, most = WORK_SIZE): Promise<HTMLCanvasElement> {
  if (file.size > 30_000_000) throw new Error("That picture is too big. Try one under 30 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("We couldn't open that picture. Try a JPG or PNG."));
      el.src = url;
    });
    if (img.naturalWidth < 40 || img.naturalHeight < 40) throw new Error("That picture is too small. Try a bigger one.");
    const k = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser can't edit pictures.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Pixel data only, so it can be tested without a browser. */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };

export function hasClearParts({ data }: Pixels): boolean {
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++;
  return clear > data.length / 4 / 100;
}

/** The background colours along the edge, and how even they are (0 to 1). */
export function edgeColours({ width, height, data }: Pixels): { even: number } {
  let n = 0, r = 0, g = 0, b = 0, rr = 0, gg = 0, bb = 0;
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    n++; r += data[i]; g += data[i + 1]; b += data[i + 2];
    rr += data[i] ** 2; gg += data[i + 1] ** 2; bb += data[i + 2] ** 2;
  };
  for (let x = 0; x < width; x++) { add(x, 0); add(x, height - 1); }
  for (let y = 0; y < height; y++) { add(0, y); add(width - 1, y); }
  const spread = Math.sqrt(Math.max(0, rr / n - (r / n) ** 2 + gg / n - (g / n) ** 2 + bb / n - (b / n) ** 2));
  return { even: Math.max(0, 1 - spread / 90) };
}

/**
 * Clears the background by starting at the edges and spreading inward for as
 * long as the colour changes only a little. Works well for a drawing on paper or
 * something held against a plain wall, not for a busy scene.
 * `strength` runs from 0 to 100.
 */
export function clearBackground(src: Pixels, strength: number): Pixels {
  const { width: w, height: h } = src;
  const data = new Uint8ClampedArray(src.data);
  // Next to its neighbour, and compared with where the spreading began.
  const step = 6 + strength * 0.35;
  const total = 20 + strength * 2;
  const gone = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const seed = new Int32Array(w * h);
  let head = 0, tail = 0;
  const start = (p: number) => { if (!gone[p]) { gone[p] = 1; seed[p] = p; queue[tail++] = p; } };
  for (let x = 0; x < w; x++) { start(x); start((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { start(y * w); start(y * w + w - 1); }
  const far = (a: number, b: number) => {
    const i = a * 4, j = b * 4;
    return Math.hypot(src.data[i] - src.data[j], src.data[i + 1] - src.data[j + 1], src.data[i + 2] - src.data[j + 2]);
  };
  const visit = (p: number, q: number) => {
    if (gone[q]) return;
    const see = src.data[q * 4 + 3] < 128 || (far(p, q) <= step && far(seed[p], q) <= total);
    if (see) { gone[q] = 1; seed[q] = seed[p]; queue[tail++] = q; }
  };
  while (head < tail) {
    const p = queue[head++], x = p % w;
    if (x > 0) visit(p, p - 1);
    if (x < w - 1) visit(p, p + 1);
    if (p >= w) visit(p, p - w);
    if (p < w * (h - 1)) visit(p, p + w);
  }
  // Soften the cut: a kept pixel beside cleared ones fades by how many there are.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (gone[p]) { data[p * 4 + 3] = 0; continue; }
    let near = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h && gone[Y * w + X]) near++;
    }
    if (near) data[p * 4 + 3] = Math.round(data[p * 4 + 3] * (1 - near / 10));
  }
  return { width: w, height: h, data };
}

/**
 * Clears a drawing that stands on one flat, bright color, also where that color shows between its arms
 * and legs. The color is the one along the edges, so nothing else in the drawing goes with it.
 */
export function clearFlat(src: Pixels): Pixels {
  const out = clearBackground(src, 35), { width: w, height: h } = src, data = out.data;
  const back = [0, 1, 2].map((k) => {
    const all: number[] = [];
    for (let x = 0; x < w; x++) all.push(src.data[x * 4 + k], src.data[((h - 1) * w + x) * 4 + k]);
    return all.sort((a, b) => a - b)[all.length >> 1];
  });
  for (let i = 0; i < data.length; i += 4) {
    const far = Math.hypot(src.data[i] - back[0], src.data[i + 1] - back[1], src.data[i + 2] - back[2]);
    // All of it close by, and less and less of it where it mixes with the outline.
    if (far < 110) data[i + 3] = Math.min(data[i + 3], far < 60 ? 0 : Math.round(((far - 60) / 50) * 255));
  }
  return out;
}

/** New drawings are see-through already, and stay as they are. The ones from before stand on one flat, bright color. */
export const clearDrawing = (src: Pixels): Pixels => (hasClearParts(src) ? src : clearFlat(src));

/** A drawing the Wizard made, without what's behind it. */
export async function openDrawing(url: string, most?: number): Promise<HTMLCanvasElement> {
  const blob = await (await fetch(url)).blob(), canvas = await openPicture(new File([blob], "piece", { type: blob.type }), most);
  const ctx = canvas.getContext("2d")!, own = ctx.getImageData(0, 0, canvas.width, canvas.height);
  own.data.set(clearDrawing(own).data);
  ctx.putImageData(own, 0, 0);
  return canvas;
}

/** The part of the picture that isn't see-through. Null when nothing is left. */
export function contentBox({ width, height, data }: Pixels): Box | null {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 40) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Where the picture sits: `scale` source pixels to frame, centre in source pixels. */
export type View = { cx: number; cy: number; zoom: number };

/** The part of the source that lands in the frame. zoom 1 just covers it. */
export function frameBox(src: { width: number; height: number }, aspect: number, v: View): Box {
  const w = Math.min(src.width, src.height * aspect) / v.zoom;
  return { x: v.cx - w / 2, y: v.cy - w / aspect / 2, w, h: w / aspect };
}

/** A view that fits a box in the frame with a little air around it. */
export function viewFor(src: { width: number; height: number }, aspect: number, box: Box, air = 1.06): View {
  const need = Math.max(box.w, box.h * aspect) * air;
  return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, zoom: Math.min(src.width, src.height * aspect) / need };
}

/**
 * The same for a piece the Wizard drew, so they all look like one set: every one is as tall as the next
 * and stands on the same line. Only one that's wider than it's tall gets smaller, so it still fits.
 */
export const STAND = { height: 0.94, width: 0.94, line: 0.97 } as const;
export function standView(src: { width: number; height: number }, box: Box): View {
  const side = Math.max(box.h / STAND.height, box.w / STAND.width);
  return { cx: box.x + box.w / 2, cy: box.y + box.h - (STAND.line - 0.5) * side, zoom: Math.min(src.width, src.height) / side };
}

/** The view that puts a second drawing of the same figure exactly where the first one is. */
export function sameView(v: View, home: View, other: View): View {
  const k = other.zoom / home.zoom;
  return { zoom: v.zoom * k, cx: other.cx + (v.cx - home.cx) / k, cy: other.cy + (v.cy - home.cy) / k };
}

/** A thin light line around a black piece, so it stands out on a dark square. The sets have one too, see scripts/light-edge.py. */
export function lightEdge({ width: W, height: H, data }: Pixels, wide = 4): Pixels {
  const out = new Uint8ClampedArray(data), near: [number, number, number][] = [];
  for (let y = -wide; y <= wide; y++) for (let x = -wide; x <= wide; x++) {
    const far = Math.hypot(x, y);
    if (far > 0 && far <= wide) near.push([x, y, Math.min(1, wide + 0.5 - far)]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, own = data[i + 3];
    if (own > 250) continue;
    let edge = 0;
    for (const [dx, dy, much] of near) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < W && Y < H) edge = Math.max(edge, data[(Y * W + X) * 4 + 3] * much);
      if (edge >= 254) break;
    }
    if (!edge) continue;
    // The piece stays on top of its edge.
    const a = own / 255, b = (edge / 255) * (1 - a), all = a + b;
    [201, 209, 221].forEach((c, n) => { out[i + n] = Math.round((data[i + n] * a + c * b) / all); });
    out[i + 3] = Math.round(all * 255);
  }
  return { width: W, height: H, data: out };
}

/** Keep the picture in reach. Covers and faces must fill the frame, pieces may float. */
export function holdView(src: { width: number; height: number }, aspect: number, v: View, mustFill: boolean): View {
  const zoom = Math.min(8, Math.max(mustFill ? 1 : 0.4, v.zoom));
  const f = frameBox(src, aspect, { ...v, zoom });
  const hold = (c: number, half: number, size: number) =>
    mustFill ? Math.min(size - half, Math.max(half, c)) : Math.min(size, Math.max(0, c));
  return { zoom, cx: hold(v.cx, f.w / 2, src.width), cy: hold(v.cy, f.h / 2, src.height) };
}

export function drawView(
  target: HTMLCanvasElement, src: HTMLCanvasElement, v: View, o: { round?: boolean; fill?: string; edge?: boolean } = {},
): void {
  const { width: W, height: H } = target;
  const ctx = target.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (o.fill) { ctx.fillStyle = o.fill; ctx.fillRect(0, 0, W, H); }
  ctx.save();
  if (o.round) { ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.min(W, H) / 2 - 1, 0, Math.PI * 2); ctx.clip(); }
  const f = frameBox(src, W / H, v);
  ctx.imageSmoothingQuality = "high";
  const k = W / f.w;
  ctx.drawImage(src, -f.x * k, -f.y * k, src.width * k, src.height * k);
  ctx.restore();
  if (o.edge) {
    const px = ctx.getImageData(0, 0, W, H);
    px.data.set(lightEdge(px, Math.max(1, Math.round(W / 75))).data);
    ctx.putImageData(px, 0, 0);
  }
}

/** The whole picture, brought down to `most` on its longest side, as a JPEG light enough to send. */
export async function wholePicture(file: File, most: number): Promise<Blob> {
  const src = await openPicture(file, most);
  const out = document.createElement("canvas");
  out.width = src.width; out.height = src.height;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Your browser can't edit pictures.");
  // A JPEG has no see-through parts, so those turn white.
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(src, 0, 0);
  for (const quality of [0.86, 0.7, 0.5, 0.3]) {
    const blob = await new Promise<Blob | null>((done) => out.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= 950_000) return blob;
  }
  throw new Error("That picture is too big. Try a smaller one.");
}

/** Load a picture by URL and turn it into a small JPEG data URL (e.g. a library look for the Wizard). */
export async function pictureUrlAsJpeg(url: string, most = 512): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("We couldn't open that picture.");
  const blob = await res.blob();
  const jpeg = await wholePicture(new File([blob], "look.webp", { type: blob.type || "image/webp" }), most);
  return new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error("We couldn't open that picture."));
    r.readAsDataURL(jpeg);
  });
}

export async function exportView(
  src: HTMLCanvasElement, v: View, size: { width: number; height: number }, type: "image/png" | "image/jpeg", round?: boolean, edge?: boolean,
): Promise<Blob> {
  const out = document.createElement("canvas");
  out.width = size.width; out.height = size.height;
  drawView(out, src, v, { round, edge, fill: type === "image/jpeg" ? "#ffffff" : undefined });
  const make = (q?: number) => new Promise<Blob>((resolve, reject) =>
    out.toBlob((b) => (b ? resolve(b) : reject(new Error("We couldn't save that picture."))), type, q));
  let blob = await make(0.86);
  if (type === "image/jpeg" && blob.size > 900_000) blob = await make(0.7);
  return blob;
}
