// Where everything on a realm's map goes, worked out from its list alone. No drawing in here.
// The country is a chessboard 8 squares wide, counted from the bottom left. Rows go up the map.
export const COLS = 8;
export const TILT = Math.sin((42 * Math.PI) / 180); // how flat a square looks from the map's height
const APART = 7;   // rows from one quest to the next
const OPEN = 2;    // more rows where the story is still open
const FIRST = 3;   // the first quest's row
const ABOVE = 5;   // rows over the last one, for its picture

/** list: quests in order, { id, col? }, and { open: true } where more is coming.
 *  Gives each quest its square, the fog its rows, the path its squares, and the map its height. */
export function layout(list) {
  const stops = [], fogs = [];
  let row = FIRST, side = 0, fog = 0;
  for (const it of list) {
    if (it.open) { fog = 1; continue; }
    if (stops.length) {
      const from = row;
      row += APART + (fog ? OPEN : 0);
      if (fog) fogs.push({ from: from + 4.3, to: row - 1.6, before: stops.length });
    }
    stops.push({ id: it.id, row, col: it.col ?? (side % 2 ? 5 : 1) });
    side++; fog = 0;
  }
  const last = stops.at(-1);
  if (fog && last) fogs.push({ from: last.row + 4.3, to: last.row + APART, before: stops.length });
  const legs = stops.slice(1).map((to, i) => walk(stops[i], to));
  return { stops, fogs, legs, rows: (last?.row ?? FIRST) + ABOVE + (fog ? 3 : 0) };
}

/** A king's walk from the door of one quest, past its side, to the door of the next.
 *  It goes up between the two, so it never runs under a quest's name. */
function walk(a, b) {
  const way = b.col === a.col ? (a.col < 4 ? 1 : -1) : Math.sign(b.col - a.col);
  const lane = a.col + 2 * way, out = [[a.col + way, a.row]];
  for (let r = a.row + 1; r < b.row; r++) out.push([lane, r]);
  const back = Math.sign(b.col - lane);
  for (let c = lane + back; c !== b.col; c += back) out.push([c, b.row]);
  return out;
}

/** How much of the realm's prism is lit. While the story is open it never fills up. */
export const lit = (list, done) => {
  const quests = list.filter((x) => !x.open);
  return quests.filter((q) => done.includes(q.id)).length / (quests.length + (list.some((x) => x.open) ? 1 : 0));
};
