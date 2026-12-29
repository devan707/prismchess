import type { Color, Square } from "./types";

/**
 * The other half of the Juggernaut half on `i`, along the line its halves lie on: the next square or
 * the one before it, or -1 when it stands alone. Halves pair up from the start of an unbroken run,
 * so two Juggernauts side by side never take each other for their own other half.
 */
export function otherHalf(i: number, length: number, isHalf: (i: number) => boolean): number {
  let start = i;
  while (start > 0 && isHalf(start - 1)) start--;
  if ((i - start) % 2) return i - 1;
  return i + 1 < length && isHalf(i + 1) ? i + 1 : -1;
}

/**
 * A Juggernaut is one piece on two squares. This says which square is the other
 * half of which, keyed by `${r},${c}`.
 *
 * When several of one color stand in a row they are paired in order from the
 * start of each run, (0,1), (2,3) and so on. Letting each square pick its first
 * neighbor instead would draw overlapping halves.
 */
export function juggernautPairs(
  rows: number,
  cols: number,
  /** The color of the Juggernaut half on this square, or null if there is none. */
  colorAt: (r: number, c: number) => Color | null,
): Map<string, Square> {
  const map = new Map<string, Square>();
  const lines = rows;
  const length = cols;
  const at = (line: number, i: number): Square => ({ r: line, c: i });
  const color = (line: number, i: number) => {
    const s = at(line, i);
    return colorAt(s.r, s.c);
  };
  for (let line = 0; line < lines; line++) {
    let i = 0;
    while (i < length) {
      const own = color(line, i);
      if (own && i + 1 < length && color(line, i + 1) === own) {
        const a = at(line, i);
        const b = at(line, i + 1);
        map.set(`${a.r},${a.c}`, b);
        map.set(`${b.r},${b.c}`, a);
        i += 2;
      } else i++;
    }
  }
  return map;
}
