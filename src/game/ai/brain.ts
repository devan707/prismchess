/**
 * The thinking part of the computer opponent, built on `core.ts`.
 *
 * Iterative-deepening alpha-beta with a transposition table, quiescence
 * search, null-move pruning and late-move reductions. Everything about a
 * piece comes from how it moves, so player-made pieces and odd boards need no
 * special cases.
 *
 * One thing to keep in mind: a King's Hand, Regent or Lich King takes two
 * steps in a turn, so the side to move does NOT always change after a move.
 * The sign of a child's score depends on whether it did.
 */
import type { GameState } from "../types";
import { broad, cellsOf, FREE, goBig, OFF, shapeOf } from "../big";
import type { Place } from "./learned";
import { atOnce, POWER_WORTH, powerReach, traitPoints, TURNED, usesOf } from "../pieceValue";
import { abilitiesOf, isTrait, type Action } from "../powers";
import {
  HOME,
  K_AGAIN,
  K_BIG,
  K_BITE,
  K_DASH,
  K_HIT,
  K_DROP,
  K_PBECOME,
  K_PBLAST,
  K_PFIRE,
  K_PRETURN,
  K_PROMO,
  K_PTAKE,
  K_PTURN,
  K_RAISE,
  K_SHAPE,
  K_SHOOT,
  K_DRAGON,
  K_VOLLEY,
  Position,
  CODE,
  CRACKED,
  RAISED,
  Rules,
  frozenOf,
  kindBrings,
  mvFrom,
  mvKind,
  mvTo,
  mvType,
  shieldOf,
  typeOf,
  waitIn,
} from "./core";

export const MATE = 100000;
export const MATE_NEAR = MATE - 1000;
const INF = 1 << 28;
const MAX_PLY = 60;
const TT_BITS = 19;

export interface Weights {
  /** Centipawns per extra square a piece could reach from where it stands. */
  mobility: number;
  kingRing: number;
  passed: number;
  shield: number;
  pawnShape: number;
  pair: number;
  mopUp: number;
  tempo: number;
  /** 0 = the game's own point values, 1 = values worked out from how each piece moves on this board. */
  ownValues: number;
}
export const WEIGHTS: Weights = {
  mobility: 8,
  kingRing: 1,
  passed: 1,
  shield: 9,
  pawnShape: 1,
  pair: 30,
  mopUp: 1,
  tempo: 10,
  ownValues: 1,
};

export interface Limits {
  /** Stop thinking after this many milliseconds. */
  ms: number;
  depth: number;
  nodes?: number;
  /** Work out an exact score for every root move (used by the easier levels). */
  exactRoot?: boolean;
  /** Score for being stuck without a move. Normally 0, a draw. */
  stuck?: number;
  /** Would this move end the game in a draw, such as the same position for the third time? */
  draws?: (m: number) => boolean;
}
export interface Thought {
  /** Root moves, best first. Scores after the first are upper bounds unless `exactRoot`. */
  moves: Array<{ m: number; score: number }>;
  depth: number;
  nodes: number;
  ms: number;
}

class Stop extends Error {}
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

const EVERY_WAY = [0, 1, 2, 3, 4, 5, 6, 7];

export class Brain {
  readonly pos: Position;
  private readonly N: number;
  private readonly ttKey: Int32Array;
  private readonly ttMove: Int32Array;
  private readonly ttScore: Int32Array;
  private readonly ttInfo: Int16Array; // depth*4 + flag, +1 offset
  private readonly bufs: Int32Array[] = [];
  private readonly scores: Int32Array[] = [];
  private readonly killers = new Int32Array((MAX_PLY + 8) * 2);
  private readonly hist: Int32Array;
  private readonly pathA = new Int32Array(MAX_PLY + 8);
  private readonly pathB = new Int32Array(MAX_PLY + 8);
  private readonly ring: Uint8Array[] = [];
  private readonly lmr = new Uint8Array(64 * 64);
  private startMat = 1;
  private seen = new Set<string>();
  private drawn = new Set<number>();
  private lastPly = -1;
  private nodes = 0;
  private deadline = 0;
  private nodeCap = 0;
  private stuck = 0;
  private stuckSide = -1;
  private readonly pawnish: boolean[];
  private readonly pairable: boolean[];
  private readonly bestPromo: number;
  private rootDepth = 0;

  constructor(
    readonly R: Rules,
    readonly w: Weights = WEIGHTS,
    /** Room to remember positions, as a power of two. Quick practice games need far less. */
    ttBits = TT_BITS,
  ) {
    this.ttKey = new Int32Array(1 << ttBits);
    this.ttMove = new Int32Array(1 << ttBits);
    this.ttScore = new Int32Array(1 << ttBits);
    this.ttInfo = new Int16Array(1 << ttBits);
    this.pos = new Position(R);
    this.N = R.N;
    this.hist = new Int32Array(R.zCode * R.N);
    this.settles = R.lose || R.open || !!R.goals || R.kingless[0] || R.kingless[1];
    this.special = !!R.goals || R.checks > 0 || R.keep;
    if (R.goals) this.away = [this.stepsTo(R.goals[0]), this.stepsTo(R.goals[1])];
    const room = R.hasPower || R.keep ? 1 << 14 : R.N > 144 ? 1 << 13 : 2048;
    for (let i = 0; i < MAX_PLY + 8; i++) {
      this.bufs.push(new Int32Array(room));
      this.scores.push(new Int32Array(room));
    }
    for (let d = 1; d < 64; d++)
      for (let i = 1; i < 64; i++)
        this.lmr[d * 64 + i] = Math.floor(0.6 + (Math.log(d) * Math.log(i)) / 2.1);
    this.pawnish = R.types.map((t) => t.def.special === "pawn" || t.def.special === "shapeshifter");
    this.pairable = R.types.map((t) => t.id === "B" || t.id === "W");
    this.setValues();
    this.bestPromo = R.promos.reduce((a, t) => Math.max(a, this.pos.value[(t + 1) << 1]), 0);
    this.buildTables();
  }

  // ── Setup ──────────────────────────────────────────────────────────────

  /** What a piece is worth. On the board, each square of a big one has its share of that. */
  private worth(code: number): number {
    return this.pos.value[code & CODE] * this.R.types[typeOf(code)].squares;
  }
  /** Where a big piece with its first square on `s` can go on an empty board, or null where it doesn't fit. */
  private bigGoes(type: number, s: number, side: number): number[][] | null {
    const { R } = this, t = R.types[type], { rows, cols } = R, way = HOME[side], shape = shapeOf(t.big!, way), out: number[][] = [];
    const first = { r: (s / cols) | 0, c: s % cols }, look = (r: number, c: number) => (r < 0 || r >= rows || c < 0 || c >= cols || R.gone[r * cols + c] ? OFF : FREE);
    if (cellsOf(first, shape).some((q) => look(q.r, q.c) === OFF)) return null;
    goBig(t.ways[way], t.def, first, shape, way, look, (r, c, to) => out.push([Math.max(Math.abs(r - first.r), Math.abs(c - first.c)), ...cellsOf({ r, c }, shapeOf(t.big!, to)).map((q) => q.r * cols + q.c)]));
    return out;
  }
  /** How well it goes from a square: from the best place for it that covers it. */
  private bigReach(type: number, s: number, side: number): number {
    const { cols } = this.R, t = this.R.types[type], w = broad(shapeOf(t.big!, HOME[side]));
    let most = 0;
    for (let i = 0; i < t.squares; i++) {
      const f = s - Math.floor(i / w) * cols - (i % w);
      if (f < 0 || i % w > s % cols) continue;
      most = Math.max(most, (this.bigGoes(type, f, side) ?? []).reduce((sum, [far]) => sum + Math.pow(0.7, Math.max(far, 1) - 1), 0));
    }
    return most / t.squares;
  }
  /** Expected number of squares each type hits from `s` with 30% of squares filled. */
  private reach(type: number, s: number, side = 0): number {
    const R = this.R,
      t = R.types[type],
      N = R.N;
    if (t.immobile) return 0;
    if (t.big) return this.bigReach(type, s, side);
    if (t.def.special === "assassin") return R.assassin[s].length * 0.6;
    if (t.def.special === "portal") return 0;
    if (
      t.def.special === "juggernaut" ||
      t.def.special === "shadowKnight" ||
      t.def.special === "twinTower"
    )
      return 0;
    let sum = 0;
    const cols = R.cols, ways = this.faced(type, side);
    for (const way of ways) {
      const h = t.hit[way];
      for (let q = 0; q < N; q++) {
        const v = h[s * N + q];
        if (v === 1) sum += 1;
        else if (v > 1) {
          const step = t.units[v - 2][0] * cols + t.units[v - 2][1];
          sum += Math.pow(0.7, (q - s) / step - 1);
        }
      }
    }
    return sum / ways.length;
  }
  /** The ways a piece may face: one, or all of them for one that turns. */
  private faced(type: number, side: number): number[] {
    return this.R.types[type].faces ? EVERY_WAY : [HOME[side]];
  }

  private setValues(): void {
    const R = this.R,
      v = this.pos.value;
    if (this.w.ownValues <= 0) return;
    const mean = (f: (s: number) => number) => {
      let x = 0;
      let n = 0;
      for (let s = 0; s < R.N; s++)
        if (!R.gone[s]) {
          x += f(s);
          n++;
        }
      return x / n;
    };
    R.types.forEach((t, i) => {
      if (t.royal || t.immobile || t.def.special || t.big) return;
      const take = mean((s) => t.patterns[HOME[0]].reduce((x, p) => x + (p.capture && !p.startOnly ? p.hops[s].length * 0.4 : 0), this.reach(i, s)));
      const go = mean((s) => {
        let x = 0;
        for (const p of t.patterns[HOME[0]])
          if (p.move && !p.startOnly) {
            x += p.leaps[s].length;
            for (const ray of p.rays[s]) for (let k = 0; k < ray.length; k++) x += Math.pow(0.7, k);
            for (const path of p.paths[s]) x += Math.pow(0.7, path.length - 1);
            x += p.hops[s].length * 0.4;
          }
        return x;
      });
      const a = take * 0.6 + go * 0.4;
      if (a <= 0) return;
      // Things that happen by themselves show in none of its moves.
      const extra = abilitiesOf(t.def).reduce((x, p) => x + (isTrait(p.does) ? traitPoints(t.def, p) * 100 : 0), 0);
      const est = Math.max(50, 60 * a + 0.9 * a * a + extra);
      v[(i + 1) << 1] = v[((i + 1) << 1) | 1] = Math.round(
        t.value * (1 - this.w.ownValues) + est * this.w.ownValues,
      );
    });
  }

  /** For a pawn of each color on each square: squares ahead, ahead on the next files, and beside or just behind. */
  private readonly ahead: Int16Array[][] = [[], []];
  /** Squares left to run, or 31 when a gap in the board means it never gets there. */
  private readonly left: number[][] = [[], []];
  private readonly beside: Int16Array[][] = [[], []];
  private readonly near: Int16Array[][] = [[], []];
  /** What a passed pawn is worth, by squares left to run. */
  private readonly runs: number[] = [];

  private buildTables(): void {
    const R = this.R,
      N = R.N,
      { rows, cols } = R,
      P = this.pos,
      w = this.w;
    for (let left = 0; left < 32; left++) this.runs.push(130 * Math.pow(0.68, left - 1) * w.passed);
    for (const c of [0, 1])
      for (let s = 0; s < N; s++) {
        const d = c === 0 ? 1 : -1,
          r = (s / cols) | 0,
          f = s % cols;
        const ray = (side: number) => {
          const r0 = R.wide ? r + side : r,
            f0 = R.wide ? f : f + side;
          return r0 < 0 || r0 >= rows || f0 < 0 || f0 >= cols
            ? new Int16Array(0)
            : R.ray(r0 * cols + f0, R.wide ? 0 : d, R.wide ? d : 0, 99);
        };
        const lane = ray(0);
        this.ahead[c].push(lane);
        this.left[c].push(R.farSide(lane.length ? lane[lane.length - 1] : s, c) ? lane.length : 31);
        this.beside[c].push(Int16Array.from([...ray(-1), ...ray(1)]));
        this.near[c].push(
          R.offsets(
            s,
            R.wide
              ? [
                  [-1, 0],
                  [1, 0],
                  [-1, -d],
                  [1, -d],
                ]
              : [
                  [0, -1],
                  [0, 1],
                  [-d, -1],
                  [-d, 1],
                ],
          ),
        );
      }
    const len = R.wide ? cols : rows,
      side = R.wide ? rows : cols;
    for (let i = 0; i < R.types.length; i++) {
      const t = R.types[i];
      for (const c of [0, 1]) {
        let mean = 0;
        const reach = new Float64Array(N);
        const real = N - R.gone.reduce((a, b) => a + b, 0);
        for (let s = 0; s < N; s++) {
          if (R.gone[s]) continue;
          reach[s] = this.reach(i, s, c);
          mean += reach[s] / real;
        }
        const code = ((i + 1) << 1) | c;
        for (let s = 0; s < N; s++) {
          const r = (s / cols) | 0,
            f = s % cols;
          const along = R.wide ? f : r,
            across = R.wide ? r : f;
          const adv = c === 0 ? along : len - 1 - along;
          const midAcross = 1 - Math.abs(across - (side - 1) / 2) / ((side - 1) / 2 || 1);
          const midAlong = 1 - Math.abs(along - (len - 1) / 2) / ((len - 1) / 2 || 1);
          let m = 0,
            e = 0;
          if (t.immobile) {
            /* no opinion */
          } else if (t.royal) {
            m = adv === 0 ? 12 - midAcross * 14 : -adv * 14 - midAcross * 8;
            e = (midAcross + midAlong) * 22;
          } else if (this.pawnish[i]) {
            const left = R.hasGaps ? this.left[c][s] : len - 1 - adv;
            const run = Math.pow(0.62, left - 1);
            m = adv * 2 + midAcross * midAlong * 26 + 40 * run;
            e = adv * 4 + 95 * run;
          } else if (t.def.special === "juggernaut") {
            m = e = midAcross * 4;
          } else if (t.def.special === "shadowKnight" || t.def.special === "twinTower") {
            m = e = midAlong * 8;
          } else {
            m = (reach[s] - mean) * w.mobility + (adv === 0 ? -6 : 0);
            e = (reach[s] - mean) * w.mobility;
            if (t.turns) {
              const run = Math.pow(0.62, (R.hasGaps ? this.left[c][s] : len - 1 - adv) - 1);
              m += 40 * run;
              e += 95 * run;
            }
          }
          P.pstM[code * N + s] = Math.round(m);
          P.pstE[code * N + s] = Math.round(e);
        }
      }
      // How many squares around a king on `k` each piece bears on, ignoring blockers.
      for (const c of [0, 1]) {
        const g = new Uint8Array(N * N), ways = this.faced(i, c);
        if (t.big && !t.immobile) {
          for (let s = 0; s < N; s++) {
            const on = new Set((this.bigGoes(i, s, c) ?? []).flatMap(([, ...cells]) => cells));
            if (on.size) for (let k = 0; k < N; k++) g[s * N + k] = +on.has(k) + R.adj8[k].reduce((n, a) => n + +on.has(a), 0);
          }
        } else if (!t.royal && !t.immobile && !this.pawnish[i]) {
          for (let s = 0; s < N; s++)
            for (let k = 0; k < N; k++) {
              let n = 0;
              if (t.def.special === "assassin") {
                for (const a of R.adj8[k]) if (R.assassinHit[s].has(a)) n++;
                if (R.assassinHit[s].has(k)) n++;
              } else for (const way of ways) {
                const h = t.hit[way];
                if (h[s * N + k]) n++;
                for (const a of R.adj8[k]) if (h[s * N + a]) n++;
              }
              g[s * N + k] = Math.round(n / ways.length);
            }
        }
        this.ring[((i + 1) << 1) | c] = g;
      }
    }
  }

  /** How near the center a square is and how far forward for `color`, each around 0 and 1 from end to end. */
  spot(s: number, color: number): [mid: number, ahead: number] {
    const { rows, cols, wide } = this.R, r = (s / cols) | 0, f = s % cols;
    const off = (x: number, n: number) => (n > 1 ? Math.abs(x - (n - 1) / 2) / ((n - 1) / 2) : 0);
    const along = (wide ? f : r) / Math.max(1, (wide ? cols : rows) - 1);
    return [0.5 - (off(r, rows) + off(f, cols)) / 2, (color === 0 ? along : 1 - along) - 0.5];
  }

  /** Where practice or a player says each piece should stand. Kings keep to what they know. */
  settle(place: Record<string, Place>): void {
    this.R.types.forEach((t, i) => {
      const p = place[t.id];
      if (!p || t.royal || t.immobile) return;
      for (const c of [0, 1]) for (let s = 0; s < this.N; s++) {
        const [mid, ahead] = this.spot(s, c), at = (((i + 1) << 1) | c) * this.N + s, add = Math.round(mid * p.mid + ahead * p.ahead);
        this.pos.pstM[at] += add;
        this.pos.pstE[at] += add;
      }
    });
  }

  /** Lessons a player taught the computer after a game: piece worth, and squares to guard. */
  coach(worth: Record<string, number>, guard: Record<string, number>, color: number): void {
    const v = this.pos.value;
    this.R.types.forEach((t, i) => {
      const k = worth[t.id];
      if (!t.royal && k && k !== 1)
        v[(i + 1) << 1] = v[((i + 1) << 1) | 1] = Math.round(v[(i + 1) << 1] * k);
    });
    this.guard = Object.entries(guard)
      .flatMap(([name, w]) => {
        const m = /^([a-p])(\d{1,2})$/i.exec(name);
        if (!m || !w) return [];
        const c = m[1].toLowerCase().charCodeAt(0) - 97,
          r = Number(m[2]) - 1;
        return r >= 0 && r < this.R.rows && c < this.R.cols ? [{ s: r * this.R.cols + c, w }] : [];
      })
      .slice(0, 8);
    // Saved strengths were set for the older engine. At full size they made this one give
    // pieces away, so read them at a tenth, and never let all of them outweigh a pawn.
    const total = this.guard.reduce((a, g) => a + Math.abs(g.w), 0);
    const scale = Math.min(0.1, 60 / total);
    for (const g of this.guard) g.w *= scale;
    this.guardFor = color;
  }
  private guard: Array<{ s: number; w: number }> = [];
  private guardFor = 0;

  // ── Evaluation, from the side to move ──────────────────────────────────
  private readonly evKey = new Int32Array(1 << 15);
  private readonly evVal = new Int32Array(1 << 15);
  evaluate(): number {
    const h = this.pos.hA & 32767;
    if (this.evKey[h] === this.pos.hB && this.evKey[h] !== 0) return this.evVal[h];
    const v = this.judge();
    this.evKey[h] = this.pos.hB;
    this.evVal[h] = v;
    return v;
  }

  /**
   * What a side's powers are worth as they stand. One that works once a game is worth holding for
   * the best piece it could act on, so it isn't spent on a pawn while there's a queen. One that
   * comes back is best used whenever it's ready.
   */
  private powers(c: number): number {
    const P = this.pos,
      { types } = this.R,
      bd = P.bd;
    let sum = 0;
    for (let i = 0; i < P.count[c]; i++) {
      const code = bd[P.list[c][i]],
        T = types[typeOf(code)];
      // Out of play for a while, or out of reach.
      if (frozenOf(code)) sum -= frozenOf(code) * (10 + P.value[code & CODE] * 0.06);
      if (shieldOf(code)) sum += shieldOf(code) * (4 + P.value[code & CODE] * 0.02);
      if (T.breaks && P.more[P.list[c][i]] & CRACKED) sum -= (20 + P.value[code & CODE] * 0.06 * T.squares) / T.squares;
      if (code & RAISED) continue;
      for (let j = 0; j < T.powers.length; j++) {
        const power = T.powers[j];
        if (!power || power.kind === K_VOLLEY || power.kind === K_AGAIN || power.kind === K_DASH) continue;
        const p = power.p as Action,
          wait = waitIn(code, j),
          left = wait > 28 ? 32 - wait : 0;
        // Used up for good, or with some of its uses left.
        if (left === 1) continue;
        const flat = POWER_WORTH[p.does];
        let best = flat ? flat * 100 : 0;
        // What it would win on the spot, in case nobody does anything about it.
        if (power.kind === K_PBLAST && !wait) sum += Math.max(0, this.swing(P.list[c][i], c)) * 0.5;
        if (power.kind === K_PTAKE || power.kind === K_PTURN || power.kind === K_PRETURN || power.kind === K_PFIRE) {
          const side = power.kind === K_PRETURN ? c : c ^ 1,
            l = P.list[side];
          for (let k = 0; k < P.count[side]; k++) {
            const q = bd[l[k]];
            if (power.ok[typeOf(q)] && P.value[q & CODE] > best) best = P.value[q & CODE];
          }
          if (power.kind === K_PTURN) best *= TURNED;
        }
        if (power.kind === K_PRETURN) {
          for (const ty of power.types) if (P.lost[c * 64 + ty] > 0) best = Math.max(best, P.value[(ty + 1) << 1]);
        } else if (kindBrings(power.kind)) for (const ty of power.types) best = Math.max(best, P.value[(ty + 1) << 1]);
        else if (power.kind === K_PBECOME) {
          for (const ty of power.types) best = Math.max(best, P.value[(ty + 1) << 1] - P.value[code & CODE]);
          sum += best * 0.5;
          continue;
        }
        const uses = usesOf(p) * (left ? (left - 1) / p.times! : 1);
        sum += best * atOnce(p) * powerReach(p) * uses + (p.every === 0 || p.times ? 0 : wait ? -4 * wait : 30);
      }
    }
    return sum;
  }

  /** What the piece on `from` wins by blowing up, less what it costs its own side. */
  private swing(from: number, us: number): number {
    const P = this.pos;
    let sum = 0;
    for (const s of P.blast(from)) sum += (P.bd[s] & 1) === us ? -P.value[P.bd[s] & CODE] : P.value[P.bd[s] & CODE];
    return sum;
  }
  /** What a power wins that takes nothing in the usual way. */
  private wins(m: number, kind: number): number {
    if (kind === K_PTURN) return 2 * this.pos.value[this.pos.bd[mvTo(m)] & CODE];
    if (kind === K_PBECOME) return this.pos.value[(mvType(m) + 1) << 1] - this.pos.value[this.pos.bd[mvFrom(m)] & CODE];
    return kind === K_PBLAST ? this.swing(mvFrom(m), this.pos.stm) : 0;
  }

  /** Whether two kings alone can still settle the game, and whether there's more to look at than pieces. */
  private readonly settles: boolean;
  private readonly special: boolean;
  /** Steps to the nearest square that wins, by color. */
  private readonly away: [Uint8Array, Uint8Array] | null = null;

  private stepsTo(goal: Uint8Array): Uint8Array {
    const { R } = this, out = new Uint8Array(this.N).fill(255), next: number[] = [];
    for (let s = 0; s < this.N; s++) if (goal[s]) { out[s] = 0; next.push(s); }
    for (const s of next) for (const q of R.adj8[s]) if (out[q] === 255 && !R.gone[q] && out[s] < 250) { out[q] = out[s] + 1; next.push(q); }
    return out;
  }

  /** What a side has done toward the other ways to win, and what it holds in its hand. */
  private aims(c: number): number {
    const P = this.pos, { R } = this;
    let sum = 0;
    if (this.away) {
      const away = this.away[c];
      let top = 0;
      for (let i = 0; i < P.count[c]; i++) {
        const s = P.list[c][i], ty = typeOf(P.bd[s]);
        if (!R.runs[ty] || away[s] > 250) continue;
        const d = away[s], T = R.types[ty];
        // Close, but about to be taken, is no threat.
        const x = d <= 2 && P.attacked(s, c ^ 1) && !(c === P.stm && d === 1) ? 40 : d <= 1 ? 350 : (T.royal ? 160 : 220) / d;
        sum += x * 0.12;
        if (x > top) top = x;
      }
      sum += top;
    }
    if (R.checks) sum += 900 * (P.given[c] / R.checks) ** 2;
    if (R.keep) {
      const res = P.reserves[c];
      for (let t = 0; t < res.length; t++) if (res[t] > 0) sum += res[t] * P.value[(t + 1) << 1] * (R.lose ? -1.1 : 1.1);
    }
    return Math.round(sum);
  }

  private judge(): number {
    const P = this.pos,
      R = this.R,
      w = this.w,
      cols = R.cols,
      bd = P.bd,
      N = this.N;
    const mat = P.mat[0] - P.mat[1];
    const total = P.mat[0] + P.mat[1];
    let phase = (total / this.startMat - 0.25) / 0.6;
    if (phase > 1) phase = 1;
    else if (phase < 0) phase = 0;
    let mg = P.psM[0] - P.psM[1],
      eg = P.psE[0] - P.psE[1];
    const kings = [
      P.royals[0].length ? P.royals[0][0] : -1,
      P.royals[1].length ? P.royals[1][0] : -1,
    ];
    for (let c = 0; c < 2; c++) {
      const sg = c === 0 ? 1 : -1,
        l = P.list[c],
        n = P.count[c],
        ek = kings[c ^ 1];
      let units = 0,
        attackers = 0,
        pairs = 0;
      for (let i = 0; i < n; i++) {
        const s = l[i],
          code = bd[s] & CODE,
          ty = (code >> 1) - 1;
        if (this.pawnish[ty]) {
          const ahead = this.ahead[c][s],
            beside = this.beside[c][s],
            near = this.near[c][s];
          let passed = true,
            doubled = false,
            helped = false;
          for (let k = 0; k < ahead.length; k++) {
            const t = bd[ahead[k]];
            if (t !== 0 && this.pawnish[((t & CODE) >> 1) - 1]) {
              if ((t & 1) !== c) {
                passed = false;
                break;
              }
              doubled = true;
            }
          }
          for (let k = 0; passed && k < beside.length; k++) {
            const t = bd[beside[k]];
            if (t !== 0 && (t & 1) !== c && this.pawnish[((t & CODE) >> 1) - 1]) passed = false;
          }
          for (let k = 0; k < near.length; k++) {
            const t = bd[near[k]];
            if (t !== 0 && (t & 1) === c && this.pawnish[((t & CODE) >> 1) - 1]) {
              helped = true;
              break;
            }
          }
          if (doubled) {
            mg -= sg * 8 * w.pawnShape;
            eg -= sg * 16 * w.pawnShape;
          }
          if (!helped) {
            mg -= sg * 8 * w.pawnShape;
            eg -= sg * 10 * w.pawnShape;
          }
          if (passed && this.bestPromo > 0) {
            const b = this.runs[this.left[c][s]];
            const blocked = ahead.length > 0 && bd[ahead[0]] !== 0;
            mg += sg * b * 0.4;
            eg += sg * b * (blocked ? 0.6 : 1);
          }
          continue;
        }
        if (this.pairable[ty]) pairs++;
        if (ek >= 0 && !P.counted(s)) {
          const g = this.ring[code][s * N + ek];
          if (g) {
            attackers++;
            const points = this.worth(code);
            units += g * (points > 700 ? 3 : points > 400 ? 2 : 1);
          }
        }
      }
      if (pairs >= 2) {
        mg += sg * w.pair;
        eg += sg * w.pair * 1.4;
      }
      if (attackers >= 2) mg += sg * Math.min(260, units * units * 0.45) * w.kingRing;
      // Friendly pieces in front of the king.
      const k = kings[c];
      if (k >= 0 && R.types[typeOf(bd[k])].royal) {
        let sh = 0;
        const adj = R.adj8[k];
        for (let i = 0; i < adj.length; i++) {
          const t = bd[adj[i]];
          if (t !== 0 && (t & 1) === c) sh += this.pawnish[((t & CODE) >> 1) - 1] ? 1.4 : 0.7;
        }
        mg += sg * Math.min(4, sh) * w.shield;
      }
    }
    let score = mat + mg * phase + eg * (1 - phase);
    if (R.hasPower || R.hasBreaks) score += this.powers(0) - this.powers(1);
    // Winning against little: walk the kings together and herd theirs to the edge.
    if (w.mopUp && phase < 0.35 && kings[0] >= 0 && kings[1] >= 0 && Math.abs(mat) > 250) {
      const win = mat > 0 ? 0 : 1,
        lk = kings[win ^ 1],
        wk = kings[win];
      if (P.mat[win ^ 1] < 0.35 * P.mat[win]) {
        const lr = (lk / cols) | 0,
          lc = lk % cols,
          wr = (wk / cols) | 0,
          wc = wk % cols;
        const edge = Math.min(lr, R.rows - 1 - lr) + Math.min(lc, cols - 1 - lc);
        const near = Math.max(Math.abs(lr - wr), Math.abs(lc - wc));
        score += (win === 0 ? 1 : -1) * w.mopUp * (80 - edge * 14 - near * 8);
      }
    }
    for (const g of this.guard) {
      const us = this.guardFor,
        held = P.attacked(g.s, us);
      const x = held ? g.w * 0.5 : P.attacked(g.s, us ^ 1) ? -g.w : 0;
      score += us === 0 ? x : -x;
    }
    score = Math.round(R.lose ? -mat - (P.count[0] - P.count[1]) * 30 : score);
    if (this.special) score += this.aims(0) - this.aims(1);
    return (P.stm === 0 ? score : -score) + w.tempo;
  }

  // ── Search ─────────────────────────────────────────────────────────────

  /** Remember the positions of this game so the computer doesn't go round in circles. */
  private remember(state: GameState): void {
    const ply = state.history.length;
    if (ply <= this.lastPly) this.seen.clear();
    this.lastPly = ply;
    this.seen.add(`${this.pos.hA},${this.pos.hB}`);
  }
  /** Note the position the computer just moved into. */
  played(m: number): void {
    if (this.pos.make(m)) {
      this.seen.add(`${this.pos.hA},${this.pos.hB}`);
      this.pos.unmake();
    }
  }

  /** How much was on the board at the start, to tell the opening from the endgame. */
  private sizeUp(state: GameState): void {
    const P = this.pos;
    let lost = 0;
    for (const c of ["w", "b"] as const)
      for (const p of state.captured[c] ?? []) {
        const t = this.R.typeIndex.get(p.id);
        if (t !== undefined) lost += this.worth((t + 1) << 1);
      }
    const full = Math.max(1, P.mat[0] + P.mat[1] + lost);
    if (full !== this.startMat) {
      this.startMat = full;
      this.evKey.fill(0);
    }
  }

  /** Who stands better without looking ahead, in centipawns for White. */
  judgeFor(state: GameState): number {
    this.pos.load(state);
    this.sizeUp(state);
    const v = this.evaluate() - this.w.tempo;
    return this.pos.stm === 0 ? v : -v;
  }

  think(state: GameState, lim: Limits, allowed?: (m: number) => boolean): Thought {
    const P = this.pos,
      start = now();
    P.load(state);
    this.remember(state);
    this.sizeUp(state);
    this.deadline = start + lim.ms;
    this.nodeCap = lim.nodes ?? 0;
    this.stuck = lim.stuck ?? 0;
    this.stuckSide = P.stm;
    this.nodes = 0;
    this.killers.fill(0);
    for (let i = 0; i < this.hist.length; i++) this.hist[i] >>= 3;

    const buf = new Int32Array(this.R.hasPower || this.R.keep ? 1 << 15 : this.R.N > 144 ? 1 << 13 : 4096),
      n = this.trim(buf, P.gen(buf), P.royalAttacked(P.stm), 24);
    const roots: Array<{ m: number; score: number }> = [];
    this.drawn.clear();
    for (let i = 0; i < n; i++) {
      const m = buf[i];
      if (allowed && !allowed(m)) continue;
      const v = P.victim(m);
      if (v && this.takesKing(v, P.stm))
        return { moves: [{ m, score: MATE - 1 }], depth: 1, nodes: 1, ms: now() - start };
      if (P.make(m)) {
        P.unmake();
        roots.push({ m, score: 0 });
        if (lim.draws?.(m)) this.drawn.add(m);
      }
    }
    let depth = 0;
    if (roots.length === 0) return { moves: [], depth, nodes: 0, ms: now() - start };
    // A sensible first order in case time runs out inside depth 1.
    for (const r of roots) r.score = this.quick(r.m);
    roots.sort((a, b) => b.score - a.score);
    const max = Math.min(lim.depth, MAX_PLY - 20);
    let done = roots.map((r) => ({ ...r }));
    try {
      for (let d = 1; d <= max; d++) {
        this.rootDepth = d;
        this.root(roots, d, !!lim.exactRoot, d === 1);
        roots.sort((a, b) => b.score - a.score);
        done = roots.map((r) => ({ ...r }));
        depth = d;
        if (roots.length === 1 && !lim.exactRoot) break;
        if (Math.abs(roots[0].score) > MATE_NEAR && MATE - Math.abs(roots[0].score) <= d) break;
        if (now() - start > lim.ms * 0.55) break;
      }
    } catch (e) {
      if (!(e instanceof Stop)) throw e;
      // Keep a better move found before the clock ran out.
      while (this.depthInPos > 0) {
        P.unmake();
        this.depthInPos--;
      }
      const best = this.partial;
      if (best && depth > 0) {
        const i = done.findIndex((r) => r.m === best.m);
        if (i > 0) {
          const [x] = done.splice(i, 1);
          x.score = best.score;
          done.unshift(x);
        }
      }
    }
    return { moves: done, depth, nodes: this.nodes, ms: now() - start };
  }

  private partial: { m: number; score: number } | null = null;
  private depthInPos = 0;

  private quick(m: number): number {
    const P = this.pos,
      v = P.victim(m),
      kind = mvKind(m);
    let s = v
      ? this.worth(v) + P.besides(m) - (P.bd[mvFrom(m)] ? this.worth(P.bd[mvFrom(m)]) : 0) / 20
      : 0;
    if (kind === K_PROMO || kind === K_BITE || kindBrings(kind)) s += P.value[(mvType(m) + 1) << 1];
    return s + this.wins(m, kind);
  }

  private root(
    roots: Array<{ m: number; score: number }>,
    depth: number,
    exact: boolean,
    first: boolean,
  ): void {
    const P = this.pos;
    this.partial = null;
    let best = -INF,
      alpha = -INF;
    this.pathA[0] = P.hA;
    this.pathB[0] = P.hB;
    // Narrow window around the last score, widened if it misses.
    const prev = roots[0].score;
    if (!exact && !first && depth >= 4 && Math.abs(prev) < MATE_NEAR) alpha = prev - 40;
    for (let tries = 0; ; tries++) {
      best = -INF;
      const floor = alpha;
      let a = alpha;
      for (let i = 0; i < roots.length; i++) {
        const r = roots[i],
          side = P.stm;
        P.make(r.m);
        this.depthInPos = 1;
        const same = P.stm === side;
        let score: number;
        if (this.drawn.has(r.m)) score = this.stuck;
        else if (this.seen.has(`${P.hA},${P.hB}`)) score = this.repeatScore(same, depth);
        else if (i === 0 || exact) score = this.child(same, depth, exact ? -INF : a, INF, 1);
        else {
          let red = 0;
          if (depth >= 4 && i > 6 && !P.victim(r.m)) red = 1;
          score = this.child(same, depth - red, a, a + 1, 1);
          if (score > a) score = this.child(same, depth, a, INF, 1);
        }
        P.unmake();
        this.depthInPos = 0;
        r.score = score;
        if (score > best) {
          best = score;
          if (score > floor) this.partial = { m: r.m, score };
        }
        if (score > a) a = score;
      }
      if (best > floor || floor === -INF) return;
      alpha = tries === 0 ? prev - 300 : -INF;
    }
  }

  /** Going back to a position already on the board: fine if losing, pointless if winning. */
  private repeatScore(same: boolean, depth: number): number {
    const s = this.child(same, Math.max(1, depth - 2), -INF, INF, 1);
    return s > 0 ? Math.round(s / 8) : s;
  }

  private child(same: boolean, depth: number, alpha: number, beta: number, ply: number): number {
    // The next move of a longer turn is a move like any other.
    if (same && this.R.turns && this.pos.pending < 0) return this.search(depth - 1, alpha, beta, ply, false);
    // A hand's first step keeps the turn, so it costs no depth and keeps the sign.
    return same
      ? this.search(depth, alpha, beta, ply, false)
      : -this.search(depth - 1, -beta, -alpha, ply, true);
  }

  private tick(): void {
    this.nodes++;
    if ((this.nodes & 511) === 0 && this.rootDepth > 1) {
      if (now() > this.deadline || (this.nodeCap && this.nodes > this.nodeCap)) throw new Stop();
    } else if ((this.nodes & 4095) === 0 && now() > this.deadline + 400) throw new Stop();
  }

  private search(depth: number, alpha: number, beta: number, ply: number, nullOK: boolean): number {
    const P = this.pos,
      R = this.R;
    const us = P.stm;
    const won = P.winner();
    if (won >= 0) return won === us ? MATE - ply : -(MATE - ply);
    if (!this.settles && P.bareKings()) return 0;
    const inPending = P.pending >= 0;
    const check = !inPending && P.royalAttacked(us);
    // Where kings can be taken, one that is about to be is as urgent as check.
    const hot = check || (R.open && !inPending && P.kingHit(us));
    if (hot && ply < this.rootDepth * 2 + 6) depth++;
    if (depth <= 0 || ply >= MAX_PLY) return this.quiet(alpha, beta, ply, 0, hot);
    this.tick();
    // Same position earlier on this line: nobody made progress.
    for (let i = ply - 1; i >= 0; i--)
      if (this.pathA[i] === P.hA && this.pathB[i] === P.hB) return 0;
    this.pathA[ply] = P.hA;
    this.pathB[ply] = P.hB;

    const pv = beta - alpha > 1;
    const idx = P.hA & (this.ttKey.length - 1);
    let ttMove = 0;
    if (this.ttKey[idx] === P.hB && this.ttInfo[idx] !== 0) {
      const info = this.ttInfo[idx] - 1,
        d = info >> 2,
        flag = info & 3;
      ttMove = this.ttMove[idx];
      if (d >= depth && !pv) {
        let s = this.ttScore[idx];
        if (s > MATE_NEAR) s -= ply;
        else if (s < -MATE_NEAR) s += ply;
        if (flag === 0 || (flag === 1 && s >= beta) || (flag === 2 && s <= alpha)) return s;
      }
    }

    const mateRange = Math.abs(beta) > MATE_NEAR || Math.abs(alpha) > MATE_NEAR;
    const stat = check || inPending ? 0 : this.evaluate();
    // Where you have to take, or want to lose, passing can be worth more than any move.
    if (!pv && !hot && !inPending && !mateRange && !R.lose && !R.mustTake) {
      if (depth <= 3 && stat - 110 * depth >= beta) return stat;
      // Null move: if passing is already good enough, so is some real move.
      if (
        nullOK &&
        depth >= 3 &&
        stat >= beta &&
        P.auraList.length === 0 &&
        P.count[us] > 3 &&
        P.mat[us] > 0.12 * this.startMat
      ) {
        P.makeNull();
        this.depthInPos++;
        const r = 2 + (depth >> 2) + (stat - beta > 200 ? 1 : 0);
        const s = -this.search(depth - 1 - r, -beta, -beta + 1, ply + 1, false);
        P.unmake();
        this.depthInPos--;
        if (s >= beta) return s > MATE_NEAR ? beta : s;
      }
    }
    if (depth >= 5 && !ttMove && !inPending) depth--;

    const buf = this.bufs[ply],
      sc = this.scores[ply];
    const n = this.trim(buf, P.gen(buf), check, 6);
    this.order(buf, sc, n, ttMove, ply);
    let best = -INF,
      bestMove = 0,
      legal = 0,
      quiets = 0;
    const alpha0 = alpha;
    for (let i = 0; i < n; i++) {
      // Pick the best remaining.
      let b = i;
      for (let j = i + 1; j < n; j++) if (sc[j] > sc[b]) b = j;
      const m = buf[b],
        ms = sc[b];
      buf[b] = buf[i];
      sc[b] = sc[i];
      buf[i] = m;
      sc[i] = ms;

      const v = P.victim(m),
        kind = mvKind(m);
      if (v && this.takesKing(v, us)) return MATE - ply;
      const wins = kind >= K_PTAKE ? this.wins(m, kind) : 0;
      const calm = !v && kind !== K_PROMO && kind !== K_RAISE && wins <= 0;
      if (calm && !pv && !hot && !inPending && !R.lose && legal > 0 && best > -MATE_NEAR && !mateRange) {
        if (depth <= 4 && quiets > 5 + depth * depth * 2) continue;
        const comes = kindBrings(kind) ? P.value[(mvType(m) + 1) << 1] : wins;
        if (depth <= 3 && stat + comes + 90 + 110 * depth <= alpha) continue;
      }
      if (!P.make(m)) continue;
      this.depthInPos++;
      legal++;
      if (calm) quiets++;
      const same = P.stm === us;
      let score: number;
      if (legal === 1) score = this.child(same, depth, alpha, beta, ply + 1);
      else {
        let red = 0;
        if (depth >= 3 && calm && !inPending && legal > 2) {
          red = this.lmr[Math.min(depth, 63) * 64 + Math.min(legal, 63)];
          if (pv && red > 0) red--;
          if (hot) red = 0;
          if (red > 0 && P.royals[P.stm].length && !same && P.kingHit(P.stm)) red = 0;
          if (red > depth - 1) red = depth - 1;
        } else if (ms < 0 && depth >= 3 && v) red = 1;
        score = this.child(same, depth - red, alpha, alpha + 1, ply + 1);
        if (red && score > alpha) score = this.child(same, depth, alpha, alpha + 1, ply + 1);
        if (score > alpha && score < beta) score = this.child(same, depth, alpha, beta, ply + 1);
      }
      P.unmake();
      this.depthInPos--;
      if (score > best) {
        best = score;
        bestMove = m;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (calm) {
          if (this.killers[ply * 2] !== m) {
            this.killers[ply * 2 + 1] = this.killers[ply * 2];
            this.killers[ply * 2] = m;
          }
          const h = this.histIndex(m, us);
          this.hist[h] = Math.min(1 << 20, this.hist[h] + depth * depth);
        }
        break;
      }
    }
    if (legal === 0) {
      if (inPending) return this.evaluate();
      if (check) return -(MATE - ply);
      if (R.stuck) return R.stuck * (MATE - ply);
      return us === this.stuckSide ? this.stuck : 0;
    }
    let st = best;
    if (st > MATE_NEAR) st += ply;
    else if (st < -MATE_NEAR) st -= ply;
    this.ttKey[idx] = P.hB;
    this.ttMove[idx] = bestMove;
    this.ttScore[idx] = st;
    this.ttInfo[idx] = 1 + ((depth << 2) | (best >= beta ? 1 : best > alpha0 ? 0 : 2));
    return best;
  }

  /**
   * A power that puts a piece on the board can have hundreds of moves. This leaves the `keep`
   * likeliest of them: a strong piece, on a good square, near the other king and not just given
   * away. In check it leaves every square for the strongest piece, since any of them may block.
   */
  private trim(buf: Int32Array, n: number, check: boolean, keep: number): number {
    if (!this.R.hasPower) return n;
    const P = this.pos,
      { R, N } = this,
      us = P.stm,
      ek = P.royals[us ^ 1].length ? P.royals[us ^ 1][0] : -1;
    let out = 0,
      top = 0;
    const best: Array<{ m: number; score: number }> = [];
    if (check)
      for (let i = 0; i < n; i++)
        if (kindBrings(mvKind(buf[i]))) top = Math.max(top, P.value[(mvType(buf[i]) + 1) << 1]);
    for (let i = 0; i < n; i++) {
      const m = buf[i];
      if (!kindBrings(mvKind(m))) {
        buf[out++] = m;
        continue;
      }
      const to = (m >> 8) & 255,
        code = ((mvType(m) + 1) << 1) | us;
      if (check) {
        if (P.value[code] === top) buf[out++] = m;
        continue;
      }
      const score = P.value[code] + P.pstM[code * N + to] + (ek >= 0 ? this.ring[code][to * N + ek] * 20 : 0);
      if (best.length >= keep * 3 && score <= best[best.length - 1].score) continue;
      let at = best.length;
      while (at > 0 && best[at - 1].score < score) at--;
      best.splice(at, 0, { m, score });
      if (best.length > keep * 3) best.pop();
    }
    if (best.length > keep) {
      for (const b of best) {
        const code = ((mvType(b.m) + 1) << 1) | us;
        if (P.attacked((b.m >> 8) & 255, us ^ 1)) b.score -= P.value[code] * 0.8;
      }
      best.sort((a, b) => b.score - a.score);
      best.length = keep;
    }
    for (const b of best) buf[out++] = b.m;
    return out;
  }

  private histIndex(m: number, us: number): number {
    const kind = mvKind(m);
    const code = kind === K_DROP ? ((mvType(m) + 1) << 1) | us : this.pos.bd[m & 255] & CODE;
    return code * this.N + ((m >> 8) & 255);
  }

  private order(buf: Int32Array, sc: Int32Array, n: number, ttMove: number, ply: number): void {
    const P = this.pos,
      us = P.stm,
      k1 = this.killers[ply * 2],
      k2 = this.killers[ply * 2 + 1];
    for (let i = 0; i < n; i++) {
      const m = buf[i];
      if (m === ttMove) {
        sc[i] = 1 << 29;
        continue;
      }
      const v = P.victim(m),
        kind = mvKind(m);
      if (v) {
        if (this.takesKing(v, us)) {
          sc[i] = 1 << 30;
          continue;
        }
        if ((v & 1) === us) {
          sc[i] = -5000;
          continue;
        }
        const boom = this.R.blast ? this.boom(m, v) : 0;
        sc[i] = this.R.blast ? (boom < 0 ? boom - 200000 : (1 << 26) + boom * 16) : this.losing(m, v, kind)
          ? this.worth(v) - 200000
          : (1 << 26) + (this.worth(v) + P.besides(m)) * 16 - this.worth(P.bd[m & 255]);
      } else if (kind === K_PROMO) sc[i] = (1 << 25) + P.value[(mvType(m) + 1) << 1];
      else if (kind === K_RAISE) sc[i] = (1 << 24) + P.value[P.corpse[(m >> 8) & 255]];
      else if (kindBrings(kind)) sc[i] = (1 << 24) + P.value[(mvType(m) + 1) << 1];
      else if (kind === K_PTURN || kind === K_PBLAST || kind === K_PBECOME) {
        const wins = this.wins(m, kind);
        sc[i] = wins > 0 ? (1 << 25) + wins : wins - 200000;
      }
      // Breaking armor wins nothing by itself, and lets the next one take.
      else if (kind === K_HIT) sc[i] = (1 << 22) + this.hist[this.histIndex(m, us)];
      else if (m === k1) sc[i] = (1 << 23) + 1;
      else if (m === k2) sc[i] = 1 << 23;
      else {
        sc[i] = this.hist[this.histIndex(m, us)];
        // A piece put down next to the other king is worth a look first.
        if (kind === K_DROP && this.R.keep && P.royals[us ^ 1].length)
          sc[i] += this.ring[((mvType(m) + 1) << 1) | us][mvTo(m) * this.N + P.royals[us ^ 1][0]] * 20000;
      }
    }
  }

  /** Taking something cheaper that is guarded. Shots stay out of reach, so they never lose. */
  private losing(m: number, v: number, kind: number): boolean {
    if (kind === K_SHOOT || kind === K_DRAGON || kind === K_SHAPE || kind === K_PTAKE || kind === K_VOLLEY || kind === K_PFIRE || kind === K_BITE) return false;
    const P = this.pos,
      a = P.bd[m & 255] & CODE;
    if (this.worth(a) <= this.worth(v) + P.besides(m) + 30 || this.R.types[typeOf(a)].royal) return false;
    // Guarding any square of a big piece guards against it.
    return kind === K_BIG ? P.lands(m).some((q) => P.attacked(q, P.stm ^ 1)) : P.attacked((m >> 8) & 255, P.stm ^ 1);
  }

  /** Only noisy moves, so the score is never taken in the middle of a trade. */
  private quiet(alpha: number, beta: number, ply: number, qd: number, check: boolean): number {
    const P = this.pos,
      R = this.R,
      us = P.stm;
    this.tick();
    const won = P.winner();
    if (won >= 0) return won === us ? MATE - ply : -(MATE - ply);
    let best = -INF,
      stat = 0;
    if (R.mustTake && qd < 10 && ply < MAX_PLY) {
      // Nobody can stop halfway through a trade that they have to finish.
      const all = this.bufs[ply], many = P.gen(all);
      if (many && P.taking(all[0])) return this.forced(many, alpha, beta, ply, qd);
    }
    // Taking is no gain where the first to lose everything wins.
    if (R.lose) return this.evaluate();
    const evade = check && qd < 4;
    if (!evade) {
      stat = best = this.evaluate();
      if (best >= beta || ply >= MAX_PLY) return best;
      if (best > alpha) alpha = best;
      // Powers can fill a board with strong pieces, and then trades alone would take all the time.
      if (qd > (R.hasPower ? 5 : 12)) return best;
    } else if (ply >= MAX_PLY) return this.evaluate();
    const buf = this.bufs[ply],
      sc = this.scores[ply];
    const n = evade ? this.trim(buf, P.gen(buf), true, 4) : P.gen(buf, true);
    this.order(buf, sc, n, 0, ply);
    let legal = 0;
    for (let i = 0; i < n; i++) {
      let b = i;
      for (let j = i + 1; j < n; j++) if (sc[j] > sc[b]) b = j;
      const m = buf[b],
        ms = sc[b];
      buf[b] = buf[i];
      sc[b] = sc[i];
      buf[i] = m;
      sc[i] = ms;
      const v = P.victim(m),
        kind = mvKind(m);
      if (v && this.takesKing(v, us)) return MATE - ply;
      if (!evade) {
        if (!v && kind !== K_PROMO && kind !== K_RAISE) continue;
        if (v && (v & 1) === us) continue;
        if (ms < 0) continue;
        let gain = v ? (this.worth(v) + P.besides(m)) * (R.keep ? 2 : 1) : 0;
        if (R.blast && v) gain = Math.max(gain, this.boom(m, v));
        if (kind === K_PROMO || kind === K_BITE) gain += P.value[(mvType(m) + 1) << 1];
        else if (kind === K_SHAPE) gain += Math.max(0, P.value[(mvType(m) + 1) << 1] - 100);
        else if (kind === K_RAISE) gain += P.value[P.corpse[(m >> 8) & 255]];
        if (stat + gain + 180 <= alpha && !(v && R.types[typeOf(v)].gifted)) continue;
      }
      if (!P.make(m)) continue;
      this.depthInPos++;
      legal++;
      const same = P.stm === us;
      let s: number;
      if (same) s = this.quiet(alpha, beta, ply + 1, qd + 1, false);
      else s = -this.quiet(-beta, -alpha, ply + 1, qd + 1, qd < 2 && P.kingHit(us ^ 1));
      P.unmake();
      this.depthInPos--;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    if (evade && legal === 0) return P.pending >= 0 || !P.royalAttacked(us) ? this.evaluate() : -(MATE - ply);
    return best;
  }

  /** The end of a line where taking can't be refused. */
  private forced(n: number, alpha: number, beta: number, ply: number, qd: number): number {
    const P = this.pos, us = P.stm, buf = this.bufs[ply], sc = this.scores[ply];
    this.order(buf, sc, n, 0, ply);
    let best = -INF;
    for (let i = 0; i < n; i++) {
      let b = i;
      for (let j = i + 1; j < n; j++) if (sc[j] > sc[b]) b = j;
      const m = buf[b];
      buf[b] = buf[i];
      sc[b] = sc[i];
      const v = P.victim(m);
      if (v && this.takesKing(v, us)) return MATE - ply;
      if (!P.make(m)) continue;
      this.depthInPos++;
      const s = P.stm === us ? this.quiet(alpha, beta, ply + 1, qd + 1, false) : -this.quiet(-beta, -alpha, ply + 1, qd + 1, false);
      P.unmake();
      this.depthInPos--;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best === -INF ? this.evaluate() : best;
  }

  /** Whether taking this wins at once: the last king the other side has. */
  private takesKing(v: number, us: number): boolean {
    return (v & 1) !== us && this.R.types[typeOf(v)].royal && this.pos.royals[us ^ 1].length === 1;
  }
  /** Where every piece taken blows up: what goes on the other side, less what goes on this one. */
  private boom(m: number, v: number): number {
    const P = this.pos, { R } = this, us = P.stm, from = mvFrom(m), at = mvTo(m), kind = mvKind(m);
    let sum = this.worth(v) * ((v & 1) === us ? -1 : 1);
    if (kind !== K_SHOOT && kind !== K_DRAGON && kind !== K_VOLLEY && kind !== K_BITE && kind < K_PTAKE) sum -= this.worth(P.bd[from]);
    for (const s of R.adj8[at]) {
      const t = P.bd[s];
      if (!t || s === from) continue;
      const T = R.types[typeOf(t)], worth = T.def.special === "pawn" ? 0 : T.royal ? (R.open && P.royals[t & 1].length === 1 ? 20000 : 0) : T.solid ? 0 : this.worth(t);
      sum += (t & 1) === us ? -worth : worth;
    }
    return sum;
  }

  /** The line the search expects, as core moves. */
  line(first: number, max = 6): number[] {
    const P = this.pos,
      out: number[] = [];
    let m = first,
      k = 0;
    while (m && k < max && P.make(m)) {
      out.push(m);
      k++;
      const idx = P.hA & (this.ttKey.length - 1);
      const next = this.ttKey[idx] === P.hB ? this.ttMove[idx] : 0;
      if (!next) break;
      const n = P.gen(this.bufs[0]);
      m = 0;
      for (let i = 0; i < n; i++) if (this.bufs[0][i] === next) m = next;
    }
    while (k-- > 0) P.unmake();
    return out;
  }
}
