/**
 * Checks a picture a player sent, byte by byte, and throws away everything that
 * isn't the picture itself: camera details, where a photo was taken, comments,
 * and anything tacked on the end. Never trusts the file name or the type the
 * browser claims.
 */
export type CheckedImage = { bytes: Uint8Array; type: "image/png" | "image/jpeg"; ext: "png" | "jpg"; width: number; height: number };

export function checkImage(b: Uint8Array): CheckedImage | null {
  try {
    if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50) return checkPng(b);
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) return checkJpeg(b);
  } catch {
    /* cut off or broken */
  }
  return null;
}

function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function checkPng(b: Uint8Array): CheckedImage | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (sig.some((v, i) => b[i] !== v)) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const parts = [b.subarray(0, 8)];
  let width = 0, height = 0, data = false;
  for (let at = 8; ; ) {
    if (at + 12 > b.length) return null;
    const len = view.getUint32(at);
    const end = at + 12 + len;
    if (end > b.length) return null;
    const kind = String.fromCharCode(b[at + 4], b[at + 5], b[at + 6], b[at + 7]);
    if (at === 8) {
      if (kind !== "IHDR" || len !== 13) return null;
      width = view.getUint32(16); height = view.getUint32(20);
    }
    if (kind === "IDAT") data = true;
    if (["IHDR", "PLTE", "tRNS", "IDAT", "IEND"].includes(kind)) parts.push(b.subarray(at, end));
    if (kind === "IEND") break;
    at = end;
  }
  if (!width || !height || !data) return null;
  return { bytes: join(parts), type: "image/png", ext: "png", width, height };
}

function checkJpeg(b: Uint8Array): CheckedImage | null {
  const parts = [b.subarray(0, 2)];
  let width = 0, height = 0, at = 2;
  for (;;) {
    if (b[at] !== 0xff) return null;
    while (b[at + 1] === 0xff) at++;
    const marker = b[at + 1];
    if (marker === undefined) return null;
    if (marker === 0xd9) { parts.push(new Uint8Array([0xff, 0xd9])); break; }
    const len = (b[at + 2] << 8) | b[at + 3];
    const end = at + 2 + len;
    if (!(len >= 2) || end > b.length) return null;
    // C0, C1 and C2 are the kinds of JPEG every browser reads.
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      height = (b[at + 5] << 8) | b[at + 6]; width = (b[at + 7] << 8) | b[at + 8];
    }
    // Keep only what is needed to draw: tables, size, scans. APPn and comments go.
    const keep = [0xc0, 0xc1, 0xc2, 0xc4, 0xdb, 0xdd, 0xda].includes(marker);
    if (!keep && !(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe) return null;
    if (keep) parts.push(b.subarray(at, end));
    at = end;
    if (marker === 0xda) {
      const start = at;
      while (at < b.length - 1 && !(b[at] === 0xff && b[at + 1] !== 0 && !(b[at + 1] >= 0xd0 && b[at + 1] <= 0xd7))) at++;
      if (at >= b.length - 1) return null;
      parts.push(b.subarray(start, at));
    }
  }
  if (!width || !height) return null;
  return { bytes: join(parts), type: "image/jpeg", ext: "jpg", width, height };
}
