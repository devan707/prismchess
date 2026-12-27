/** The same look back as other variants get, for normal chess, from Stockfish's review. */
import {
  loserOnBoard,
  MOST_MOMENTS,
  turningPoint,
  WORTH_NOTING,
  type LookBack,
  type Moment,
} from "../ai/look-back";
import { applyMove, initialStateFromDesign } from "../rules";
import { standardDesign } from "../standard";
import type { Color, Move } from "../types";
import { reviewGame, type GameReview } from "./review";
import { loadStockfish } from "./stockfish";

export function fromReview(review: GameReview, history: Move[], loser?: Color | null): LookBack {
  const chances = review.standings.map((s) => s.chance);
  const moments: Moment[] = [];
  for (const m of review.moves) {
    const mine = (chance: number) => (m.color === "w" ? chance : 1 - chance);
    const could = mine(chances[m.ply]),
      got = Math.min(could, mine(chances[m.ply + 1]));
    if (!m.best || m.best.san === m.san || could - got < WORTH_NOTING) continue;
    moments.push({
      ply: m.ply,
      color: m.color,
      played: history[m.ply],
      better: m.best.move,
      line: [m.best.move],
      could,
      got,
      missedWin: m.missedMate,
      allowedLoss: m.allowsMate,
    });
  }
  moments.sort((a, b) => b.could - b.got - (a.could - a.got));
  const end = history.reduce(applyMove, initialStateFromDesign(standardDesign()));
  return {
    chances,
    moments: moments.slice(0, MOST_MOMENTS),
    turning: turningPoint(moments, loser ?? loserOnBoard(end)),
    unevenFor: null,
    done: true,
  };
}

/** The review screen uses the same review, so both always agree. */
export async function askStockfish(
  history: Move[],
  opts: { loser?: Color | null; signal?: AbortSignal; onProgress?: (part: number) => void } = {},
): Promise<LookBack> {
  const review = await reviewGame(await loadStockfish(), history, {
    signal: opts.signal,
    onProgress: (r) => opts.onProgress?.(r.moves.length / Math.max(1, history.length)),
  });
  return fromReview(review, history, opts.loser);
}
