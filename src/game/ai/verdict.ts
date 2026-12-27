/** Counting practice games: is the new version better, and does one side have an edge? */

export interface Tally {
  /** Pairs played, points scored in them, and the sum of squares, to know how sure to be. */
  pairs: number;
  points: number;
  squares: number;
}
export const noTally = (): Tally => ({ pairs: 0, points: 0, squares: 0 });

/** Keeps the new version, drops it, or asks for more games. */
export function verdict(t: Tally, most = 200): "keep" | "drop" | "more" {
  if (t.pairs < 30) return "more";
  const mean = t.points / t.pairs / 2;
  const spread = Math.max(0.02, t.squares / t.pairs / 4 - mean * mean);
  // How much likelier these results are from a version that scores 56% than from one that scores 50%.
  const likelier = (t.pairs * 0.06 * (2 * mean - 1.06)) / (2 * spread);
  if (likelier > Math.log(20)) return "keep";
  if (likelier < -Math.log(10)) return "drop";
  if (t.pairs < most) return "more";
  return mean - 1.96 * Math.sqrt(spread / t.pairs) > 0.5 ? "keep" : "drop";
}

export interface Edge {
  /** White's share of the points, 0 to 1, and how far off that could be. */
  white: number;
  give: number;
  games: number;
  draws: number;
}
export function edgeFrom(sides: { w: number; b: number; d: number }): Edge {
  const games = sides.w + sides.b + sides.d;
  const white = games ? (sides.w + sides.d / 2) / games : 0.5;
  const spread = games ? (sides.w + sides.d / 4) / games - white * white : 0.25;
  return { white, give: games ? 1.96 * Math.sqrt(spread / games) : 1, games, draws: sides.d };
}
