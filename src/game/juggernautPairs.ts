import type { Color, Square } from "./types";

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
  // Wide boards play sideways, so there the two halves are stacked in one column.
  const wide = cols > rows;
  const lines = wide ? cols : rows;
  const length = wide ? rows : cols;
  const at = (line: number, i: number): Square => (wide ? { r: i, c: line } : { r: line, c: i });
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
