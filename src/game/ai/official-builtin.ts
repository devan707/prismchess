import type { Official } from "./official";

/**
 * Trained opponents for the games that come with Prism Chess, made with the
 * Practice tab's own code. Each one then played a separate match against the
 * untrained computer, and `proof` is what it scored there.
 */
export const BUILTIN_OPPONENTS: Record<string, Official> = {
  "builtin:menagerie-8": {
    board: "8i3u45",
    learned: {
      worth: { A: 1.231, D: 0.974, S: 0.786, W: 0.964, X: 0.532, Z: 1.247 },
      judgement: {
        mobility: 1.456,
        kingRing: 1.197,
        passed: 1.145,
        shield: 1.056,
        pawnShape: 1.049,
        pair: 1.077,
      },
    },
    proof: { score: 65, games: 1000 },
    games: 1396,
    replies: {},
    losses: 0,
  },
};
