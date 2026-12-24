/** How big the name can be, as a share of the cover's width: the longest word has
 *  to fit on one line, and the whole name on `lines` of them. */
export function coverNameSize(name: string, lines: number): number {
  const wide = (text: string) => [...text].length * 0.78;
  const longest = Math.max(1, ...name.trim().split(/\s+/).map(wide));
  const size = Math.min(15, 90 / longest, (lines * 90 * 0.72) / Math.max(1, wide(name)));
  return Math.round(Math.max(7, size) * 10) / 10;
}
