/**
 * The computer practices a game against itself.
 *
 * 1. It plays quick games from many different openings.
 * 2. From who won, it works out what each piece is worth here and how much
 *    each part of its judgement should count.
 * 3. The new version then plays the old one. It only takes over if it scores
 *    clearly better, so practice can't make the computer worse.
 *
 * The practice games also show whether one side has an edge.
 */
import { allLegalMoves } from "../moves";
import { applyMove, drawReason, gameStatus, initialStateFromDesign, outcomeOf } from "../rules";
import type { Color, Design, GameState, Move } from "../types";
import type { Brain } from "./brain";
import { coreSupports, matchMove } from "./core";
import { normalizeLearned, TUNABLE, type Learned } from "./learned";
import { brainWith } from "./trained-brain";

export type Random = () => number;
export function randomFrom(seed: number): Random {
  let x = seed | 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

/** Positions the computer thinks about per move: enough to see tactics, quick enough for hundreds of games. */
const PRACTICE_NODES = 700;
const PROVING_NODES = 1500;
const LONGEST = 200;
const SNAPS = 8;

/** One practice game: who won, how long it took, and what was on the board along the way. */
export interface Sample {
  /** 1 White won, 0 Black won, 0.5 a draw. */
  r: number;
  plies: number;
  /** Per snapshot: the difference in pieces, then in each part of its judgement, then the rest,
   *  then in how near the center and how far forward each kind of piece stands. */
  snaps: number[][];
}

/** Pieces that can be won or lost here, in a fixed order. */
export function practicePieces(design: Design): string[] {
  const s = initialStateFromDesign(design);
  return brainWith(s, null, 1)
    .R.types.filter((t) => !t.royal)
    .map((t) => t.id);
}

export const canPractice = (design: Design): boolean => {
  try {
    const s = initialStateFromDesign(design);
    return coreSupports(s) && outcomeOf(gameStatus(s)) === null;
  } catch {
    return false;
  }
};

function pick(state: GameState, brain: Brain, nodes: number, legal: Move[]): Move | null {
  const map = new Map<number, Move>();
  const t = brain.think(
    state,
    {
      ms: 4000,
      depth: 30,
      nodes,
      draws: (m) => drawReason(applyMove(state, map.get(m)!)) !== null,
    },
    (m) => {
      const x = matchMove(m, legal, brain.R);
      if (x) map.set(m, x);
      return !!x;
    },
  );
  const best = t.moves[0];
  if (!best) return null;
  brain.pos.load(state);
  brain.played(best.m);
  return map.get(best.m) ?? null;
}

/** How much worse than the best a first move may look, in hundredths of a pawn. */
const SENSIBLE = 60;

/** A few sensible first moves, so no two games are the same and none starts with a piece thrown away. Null when they ended the game. */
function opening(start: GameState, random: Random, brain: Brain): GameState | null {
  let s = start;
  for (let i = 2 + Math.floor(random() * 7); i > 0; i--) {
    const legal = allLegalMoves(s);
    if (!legal.length) return null;
    const map = new Map<number, Move>();
    const { moves } = brain.think(s, { ms: 4000, depth: 1, nodes: 1e5, exactRoot: true }, (m) => {
      const x = matchMove(m, legal, brain.R);
      if (x) map.set(m, x);
      return !!x;
    });
    const good = moves.filter((m) => m.score >= moves[0].score - SENSIBLE);
    s = applyMove(s, good.length ? map.get(good[Math.floor(random() * good.length)].m)! : legal[Math.floor(random() * legal.length)]);
  }
  return outcomeOf(gameStatus(s)) ? null : s;
}

function result(s: GameState): number | null {
  const o = outcomeOf(gameStatus(s));
  return o ? (o.result === "draw" ? 0.5 : o.result === "w" ? 1 : 0) : null;
}

/** Plays practice games. Keeps its brains between games, because building them takes a while. */
export class Practice {
  private readonly start: GameState;
  private readonly ids: string[];
  private readonly judges: Brain[];
  private brains = new Map<string, Brain>();

  constructor(
    readonly design: Design,
    private readonly random: Random,
  ) {
    this.start = initialStateFromDesign(design);
    this.ids = practicePieces(design);
    // One judge as things stand, and one for each part with that part counted double.
    // The difference is what that part adds.
    this.judges = [null, ...TUNABLE.map((k) => ({ worth: {}, judgement: { [k]: 2 } }))].map((l) =>
      brainWith(this.start, l, 1),
    );
  }

  private brain(learned: Learned | null, seat: string): Brain {
    const key = seat + JSON.stringify(learned);
    let b = this.brains.get(key);
    if (!b) {
      if (this.brains.size > 3) this.brains.clear();
      b = brainWith(this.start, learned, 16);
      this.brains.set(key, b);
    }
    return b;
  }

  private snap(s: GameState): number[] {
    const count = this.ids.map(() => 0), mid = [...count], ahead = [...count];
    s.board.forEach((row, r) => row.forEach((p, c) => {
      const i = p ? this.ids.indexOf(p.id) : -1;
      if (i < 0) return;
      const side = p!.color === "w" ? 1 : -1, [m, a] = this.judges[0].spot(r * s.cols + c, side > 0 ? 0 : 1);
      count[i] += side;
      mid[i] += side * m;
      ahead[i] += side * a;
    }));
    const all = this.judges[0].judgeFor(s);
    const parts = TUNABLE.map((_, i) => Math.round(this.judges[i + 1].judgeFor(s) - all));
    const value = this.judges[0].pos.mat[0] - this.judges[0].pos.mat[1];
    const short = (x: number) => Math.round(x * 100) / 100;
    return [...count, ...parts, Math.round(all - value - parts.reduce((a, b) => a + b, 0)), ...mid.map(short), ...ahead.map(short)];
  }

  /** Some unusual boards end from every opening we try. Start at the board itself rather than loop forever. */
  private fromOpening(): GameState {
    for (let tries = 0; tries < 12; tries++) {
      const from = opening(this.start, this.random, this.brain(null, "open"));
      if (from) return from;
    }
    return this.start;
  }

  /** One quick game of the computer against itself. `seen` hears about every move, with the board after it. */
  game(learned: Learned | null, seen?: (m: Move, after: GameState) => void): Sample {
    const s0 = this.fromOpening();
    let s = s0;
    const brain = this.brain(learned, "");
    const snaps: number[][] = [];
    let plies = s.history.length,
      quiet = 0,
      r = result(s);
    for (; r === null && plies < LONGEST; plies++) {
      const legal = allLegalMoves(s);
      const m =
        this.random() < 0.03
          ? legal[Math.floor(this.random() * legal.length)]
          : pick(s, brain, PRACTICE_NODES, legal);
      if (!m) break;
      s = applyMove(s, m);
      seen?.(m, s);
      quiet = m.captured ? 0 : quiet + 1;
      r = result(s);
      // Mid-trade the count is misleading, so only look when things are quiet.
      if (r === null && quiet >= 2 && plies % 3 === 0) snaps.push(this.snap(s));
    }
    // A few from all through the game, not only its end.
    const step = Math.max(1, snaps.length / SNAPS);
    const kept = Array.from(
      { length: Math.min(SNAPS, snaps.length) },
      (_, i) => snaps[Math.floor(i * step + this.random() * step)],
    ).filter(Boolean);
    return { r: r ?? 0.5, plies, snaps: kept };
  }

  /** Two games from the same opening, new against old, each side once. */
  pair(learned: Learned, old: Learned | null): Pair {
    const from = this.fromOpening();
    const out: Pair = { score: 0, white: [], plies: [] };
    for (const side of ["w", "b"] as Color[]) {
      let s = from,
        r = result(s),
        plies = s.history.length;
      for (; r === null && plies < LONGEST; plies++) {
        const mine = s.turn === side;
        const m = pick(
          s,
          mine ? this.brain(learned, "new") : this.brain(old, "old"),
          PROVING_NODES,
          allLegalMoves(s),
        );
        if (!m) break;
        s = applyMove(s, m);
        r = result(s);
      }
      const w = r ?? 0.5;
      out.white.push(w);
      out.plies.push(plies);
      out.score += side === "w" ? w : 1 - w;
    }
    return out;
  }
}

export interface Pair {
  /** Points for the new version out of 2. */
  score: number;
  white: number[];
  plies: number[];
}

// ── Working out what the games say ─────────────────────────────────────────

/** How hard favorite squares are held back. They need more games to show than what a piece is worth. */
const PLACE_PULL = 20;

/** Gradient descent on "how surprising was the result", starting from what practice has proven so far. */
export function learnFrom(samples: Sample[], ids: string[], own: number[], from: Learned | null = null): Learned {
  const games = samples.filter((g) => g.snaps.length);
  const P = ids.length,
    T = TUNABLE.length;
  // Everything in pawns. `x` holds how far each piece and part has moved from where it started.
  // After them, for each piece, how much it likes the center and the far side.
  const at = P + T + 2, x = new Float64Array(at + 2 * P);
  ids.forEach((id, i) => {
    x[i] = ((from?.worth[id] ?? 1) - 1) * own[i] / 100;
    x[at + i] = (from?.place?.[id]?.mid ?? 0) / 100;
    x[at + P + i] = (from?.place?.[id]?.ahead ?? 0) / 100;
  });
  TUNABLE.forEach((k, j) => (x[P + j] = (from?.judgement[k] ?? 1) - 1));
  const was = x.slice();
  x[P + T] = Math.log(0.4);
  const m = new Float64Array(x.length),
    v = new Float64Array(x.length);
  const rows = games.flatMap((g) => g.snaps.map((s) => ({ s, r: g.r, w: 1 / g.snaps.length })));
  const seen = new Float64Array(P);
  for (const { s } of rows) for (let i = 0; i < P; i++) if (s[i]) seen[i]++;
  const n = Math.max(1, games.length);
  for (let step = 1; step <= 400; step++) {
    const g = new Float64Array(x.length),
      k = Math.exp(x[P + T]);
    for (const { s, r, w } of rows) {
      let e = s[P + T] / 100;
      for (let i = 0; i < P; i++) if (s[i]) e += s[i] * (own[i] / 100 + x[i]);
      for (let j = 0; j < T; j++) e += (s[P + j] / 100) * (1 + x[P + j]);
      // Games from before this was counted have nothing here.
      for (let i = 0; i < 2 * P; i++) if (s[P + T + 1 + i]) e += s[P + T + 1 + i] * x[at + i];
      const d = ((1 / (1 + Math.exp(-(k * e + x[P + T + 1]))) - r) * w) / n;
      for (let i = 0; i < P; i++) if (s[i]) g[i] += d * k * s[i];
      for (let j = 0; j < T; j++) g[P + j] += (d * k * s[P + j]) / 100;
      for (let i = 0; i < 2 * P; i++) if (s[P + T + 1 + i]) g[at + i] += d * k * s[P + T + 1 + i];
      g[P + T] += d * k * e;
      g[P + T + 1] += d;
    }
    // A gentle pull back to the start, so a handful of games can't swing anything far.
    for (let i = 0; i < P; i++) g[i] += (x[i] - was[i]) / n;
    for (let j = 0; j < T; j++) g[P + j] += (4 * (x[P + j] - was[P + j])) / n;
    for (let i = at; i < x.length; i++) g[i] += (PLACE_PULL * (x[i] - was[i])) / n;
    for (let i = 0; i < x.length; i++) {
      m[i] = 0.9 * m[i] + 0.1 * g[i];
      v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
      x[i] -=
        (0.05 * (m[i] / (1 - Math.pow(0.9, step)))) /
        (Math.sqrt(v[i] / (1 - Math.pow(0.999, step))) + 1e-8);
    }
  }
  const worth: Record<string, number> = {};
  // Everything grows or shrinks together without changing a move, so keep the total the same.
  let before = 0,
    after = 0;
  for (let i = 0; i < P; i++)
    if (seen[i] && own[i] > 0) {
      before += own[i] * seen[i];
      after += Math.max(own[i] / 2, own[i] + 100 * x[i]) * seen[i];
    }
  const even = after > 0 ? before / after : 1;
  ids.forEach((id, i) => {
    if (seen[i] >= 20 && own[i] > 0)
      worth[id] = (Math.max(own[i] / 2, own[i] + 100 * x[i]) * even) / own[i];
  });
  const judgement: Learned["judgement"] = {};
  TUNABLE.forEach((k, j) => (judgement[k] = (1 + x[P + j]) * even));
  const place: Learned["place"] = {};
  ids.forEach((id, i) => {
    if (seen[i] >= 20) place[id] = { mid: Math.round(100 * x[at + i] * even), ahead: Math.round(100 * x[at + P + i] * even) };
    // Too few of them in these games to say, so what was proven stays.
    else {
      if (from?.worth[id] !== undefined) worth[id] = from.worth[id];
      if (from?.place?.[id]) place[id] = from.place[id];
    }
  });
  return normalizeLearned({ worth, judgement, place })!;
}

/** What the computer thinks each piece is worth here before any practice, in hundredths of a pawn. */
export function ownValues(design: Design): number[] {
  const b = brainWith(initialStateFromDesign(design), null, 1);
  return practicePieces(design).map((id) => b.pos.value[(b.R.typeIndex.get(id)! + 1) << 1]);
}
