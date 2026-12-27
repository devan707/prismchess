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
  "builtin:knights-5": {
    board: "aer63y",
    learned: {
      worth: { N: 1.106, P: 0.624 },
      judgement: {
        mobility: 0.807,
        kingRing: 0.836,
        passed: 0.684,
        shield: 0.821,
        pawnShape: 0.837,
        pair: 0.822,
      },
    },
    proof: { score: 56, games: 600 },
    games: 1012,
    replies: {},
    losses: 0,
  },
  "builtin:house-of-mirrors-8": {
    board: "o2cyrg",
    learned: {
      worth: { B: 1.308, E: 0.627, P: 1.494, Q: 1.189, V: 0.552 },
      judgement: {
        mobility: 1.151,
        kingRing: 1.104,
        passed: 1.133,
        shield: 1.068,
        pawnShape: 1.042,
        pair: 1.151,
      },
    },
    proof: { score: 87, games: 800 },
    games: 1377,
    replies: {},
    losses: 0,
  },
};
