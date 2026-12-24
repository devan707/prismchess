/** How big a game's name is on its cover, as a share of the cover's width: the longest
 *  word has to fit on one line, and the whole name on `lines` of them. On a wide, low
 *  cover (two lines) a name that reads well on one line stays on one, so it doesn't
 *  climb over the picture. */
export function coverNameSize(name: string, lines: number): number {
  const wide = (text: string) => [...text].length * 0.72;
  const longest = Math.max(1, ...name.trim().split(/\s+/).map(wide));
  const all = Math.max(1, wide(name.trim()));
  const oneLine = 90 / all;
  const size = lines < 3 && oneLine >= 8 ? Math.min(13, oneLine) : Math.min(15, 90 / longest, (lines * 90 * 0.72) / all);
  return Math.round(Math.max(7, size) * 10) / 10;
}
