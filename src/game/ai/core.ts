/**
 * Fast game core for the computer opponent.
 *
 * `moves.ts` is the rulebook: clear, but it copies the whole board for every
 * move it looks at, so a search built on it sees about 1,500 positions a
 * second. This file plays the same rules on flat number arrays with
 * make / unmake, which is hundreds of times faster.
 *
 * It must agree with `moves.ts` move for move. `coreCheck.ts` proves that by
 * comparing the two on thousands of random positions. Run it after ANY change
 * to `moves.ts`. As a second guard, `think.ts` only ever returns a move that
 * `allLegalMoves` also lists.
 */
import type { Color, GameState, Move, MoveKind, MovementSpec, PieceDef, PieceId } from "../types";
import { compileOption } from "../customMovement";
import { getPiecePoints } from "../pieceValue";
import { canBeBrought, freshWait, FROZEN_FOR, pieceIdsFrom, powerPieces, POWERS, REACHES, SHIELDED_FOR, usedWait, worksOn } from "../powers";
import { turnsInto } from "../moves";
import { onFarSide, onPawnStart } from "../board";
import type { Board } from "../types";

// ── Move encoding: from | to<<8 | kind<<16 | aux<<21 ────────────────────
export const K_NORMAL = 0,
  K_DOUBLE = 1,
  K_EP = 2,
  K_DROP = 3,
  K_DRAGON = 4,
  K_SHOOT = 5,
  K_PORTAL = 6,
  K_RAISE = 7,
  K_JSHIFT = 8,
  K_JCHARGE = 9,
  K_CASTLE = 10,
  K_JCASTLE = 11,
  K_PASS = 12,
  K_HAND2 = 13,
  K_SHADOW = 14,
  K_TWIN = 15,
  K_SHAPE = 16,
  K_PROMO = 17,
  K_PTAKE = 18,
  K_PRETURN = 19,
  K_PSUMMON = 20,
  K_PSWAP = 21,
  K_PTURN = 22,
  K_PTELEPORT = 23,
  K_PFREEZE = 24,
  K_PSHIELD = 25,
  K_PBLAST = 26;
/** Puts a piece on the board that wasn't there. Its type is the move's aux. */
export const kindBrings = (kind: number) => kind === K_PRETURN || kind === K_PSUMMON;

const KIND_NAME: (MoveKind | undefined)[] = [
  undefined,
  "double",
  "ep",
  "drop",
  "dragonAttack",
  "archerShoot",
  "portalSwap",
  "necroRaise",
  "juggShift",
  "juggCharge",
  "castle",
  "juggCastle",
  "handPass",
  "handDouble",
  "shadowLink",
  "twinLink",
  undefined,
  undefined,
  "powerTake",
  "powerReturn",
  "powerSummon",
  "powerSwap",
  "powerTurn",
  "powerTeleport",
  "powerFreeze",
  "powerShield",
  "powerBlast",
];

export const mvFrom = (m: number) => m & 255;
export const mvTo = (m: number) => (m >> 8) & 255;
export const mvKind = (m: number) => (m >> 16) & 31;
export const mvAux = (m: number) => m >> 21;
const mk = (from: number, to: number, kind: number, aux = 0) =>
  from | (to << 8) | (kind << 16) | (aux << 21);

// ── Piece codes: ((type+1)<<1) | color, plus RAISED for once-raised pieces.
export const RAISED = 1024;
export const colorOf = (code: number) => code & 1;
export const typeOf = (code: number) => ((code & 1023) >> 1) - 1;
const codeOf = (type: number, color: number) => ((type + 1) << 1) | color;
/** Above RAISED: how long a piece with a power has to wait, as in `Piece.wait`. 0 is ready. */
const WAIT = 11,
  GONE = 31;
export const waitOf = (code: number) => (code >> WAIT) & GONE;
const waitBits = (wait: number) => (wait < 0 ? GONE : wait) << WAIT;
/** Above that, two bits each: turns still frozen and turns still shielded, as in `Piece`. */
const FROZEN = 16,
  SHIELD = 18,
  FROZEN_BITS = 3 << FROZEN,
  SHIELD_BITS = 3 << SHIELD;
export const frozenOf = (code: number) => (code >> FROZEN) & 3;
export const shieldOf = (code: number) => (code >> SHIELD) & 3;

// Special behaviours.
const S_NONE = 0,
  S_PAWN = 1,
  S_SHIFTER = 2,
  S_DRAGON = 3,
  S_PORTAL = 4,
  S_NECRO = 5,
  S_JUGG = 6,
  S_ASSASSIN = 7,
  S_WIZARD = 8,
  S_ARCHER = 9,
  S_SHADOW = 10,
  S_TWIN = 11,
  S_PRISM = 12;
const SPECIAL: Record<string, number> = {
  pawn: S_PAWN,
  shapeshifter: S_SHIFTER,
  dragon: S_DRAGON,
  portal: S_PORTAL,
  necromancer: S_NECRO,
  juggernaut: S_JUGG,
  assassin: S_ASSASSIN,
  wizard: S_WIZARD,
  archer: S_ARCHER,
  shadowKnight: S_SHADOW,
  twinTower: S_TWIN,
  prism: S_PRISM,
};
/** The rulebook ties these behaviours to a fixed id, so a copy under another id isn't supported here. */
const FIXED_ID: Record<number, string> = { [S_JUGG]: "J", [S_SHADOW]: "E", [S_TWIN]: "V" };

interface Pattern {
  /** Per square: leap targets. */
  leaps: Int16Array[];
  /** Per square: jumps that need a piece to jump over, each the squares on the way and then the target. */
  hops: Int16Array[][];
  /** Per square: rays, each a list of squares in order. */
  rays: Int16Array[][];
  /** Per square: like rays, for a move that has to go all the way. Only the last square counts. */
  paths: Int16Array[][];
  move: boolean;
  capture: boolean;
  /** Only while nothing has ever moved from or to this square. */
  startOnly: boolean;
  /** Options quirk: capturing onto your own barricade is a plain move there. */
  isOption: boolean;
}

export interface PieceType {
  id: PieceId;
  def: PieceDef;
  special: number;
  royal: boolean;
  immobile: boolean;
  /** King's Hand, Regent and Lich King: two king steps a turn. */
  hand: boolean;
  isKing: boolean;
  isRook: boolean;
  /** Knights and trebuchets ignore front armour. */
  pierces: boolean;
  breaksBarricade: boolean;
  flips: boolean;
  /** One list for White and one for Black, the same list unless the piece faces its opponent. */
  patterns: [Pattern[], Pattern[]];
  /** Squares hit by a ranged shot, per square. */
  shots: [Int16Array[], Int16Array[]] | null;
  /** hit[from*N+to]: 0 no, 1 always, k>=2 along unit direction k-2 if the path is clear. */
  hit: [Uint8Array, Uint8Array];
  units: Array<[number, number]>;
  /** True when `hit` can't tell the whole story and `special` code must run. */
  slow: boolean;
  /** What it turns into on the far side, for a player-made piece that does. */
  turns: number[] | null;
  power: PowerType | null;
  /** Its patterns may overlap. */
  multi: boolean;
  value: number;
}

/** A piece's power on the fast board. */
export interface PowerType {
  kind: number;
  /** Squares in reach, per square. */
  reach: Int16Array[];
  /** By type: may this power be used on it, or bring it in? */
  ok: boolean[];
  /** The types a summon can bring in. */
  types: number[];
  used: number;
  fresh: number;
}

const KING8: Array<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ORTH4: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAG4: Array<[number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const KNIGHT8: Array<[number, number]> = [
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
];
const COMPASS: Array<[number, number]> = [
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
];

/** Everything about a variant that never changes during a game. */
export class Rules {
  readonly N: number;
  /** 1 for a square that was cut out of the board. */
  readonly gone: Uint8Array;
  readonly hasGaps: boolean;
  /** By color and square: the last one ahead of a pawn, and where it may take two squares. */
  private readonly far: [Uint8Array, Uint8Array];
  readonly start: [Uint8Array, Uint8Array];
  readonly types: PieceType[] = [];
  readonly typeIndex = new Map<PieceId, number>();
  readonly promos: number[] = [];
  readonly wide: boolean;
  /** Assassin walks: from -> [to, mid1, mid2, mid1, mid2, ...][] */
  readonly assassin: Int16Array[][] = [];
  readonly assassinHit: Array<Map<number, Int16Array>> = [];
  readonly adj8: Int16Array[] = [];
  readonly hasNecro: boolean;
  readonly hasPower: boolean;
  /** Whether lost pieces count for something: a power can bring them back. */
  readonly hasReturn: boolean;
  /** Whether a piece in this game ever has to wait for its power, or is frozen or shielded. */
  readonly counts: boolean;
  // Zobrist: two independent 32-bit halves.
  readonly zA: Int32Array;
  readonly zB: Int32Array;
  readonly zCode: number;
  /** Room in the hash tables: 144 squares, or 256 for a board larger than that. */
  readonly room: number;
  /** Where the slots for lost pieces start, then those for frozen and shielded ones, then for a second step. */
  readonly LOST: number;
  readonly MARKS: number;
  readonly SECOND: number;
  readonly mA: Int32Array;
  readonly mB: Int32Array;

  constructor(
    readonly rows: number,
    readonly cols: number,
    state: GameState,
  ) {
    this.N = rows * cols;
    this.wide = cols > rows;
    this.room = this.N > 144 ? 256 : 144;
    this.LOST = 4096 + this.room * 32;
    this.MARKS = this.LOST + 2 * 64 * 12;
    // On boards up to 144 squares this is the slot it has always been.
    this.SECOND = this.N > 144 ? this.MARKS + this.room * 16 : 200;
    this.gone = new Uint8Array(this.N);
    this.far = [new Uint8Array(this.N), new Uint8Array(this.N)];
    this.start = [new Uint8Array(this.N), new Uint8Array(this.N)];
    for (let i = 0; i < this.N; i++) {
      const sq = { r: (i / cols) | 0, c: i % cols };
      if (state.board[sq.r][sq.c] === undefined) {
        this.gone[i] = 1;
        continue;
      }
      for (const [k, color] of (["w", "b"] as const).entries()) {
        this.far[k][i] = +onFarSide(state.board as Board, sq, color);
        this.start[k][i] = +onPawnStart(state.board as Board, sq, color);
      }
    }
    this.hasGaps = this.gone.includes(1);
    const used = new Set<PieceId>(state.startingPieceIds ?? []);
    for (const row of state.board) for (const p of row) if (p) used.add(p.id);
    for (const c of ["w", "b"] as const)
      for (const [id, n] of Object.entries(state.reserves[c] ?? {})) if (n) used.add(id);
    for (const cp of state.corpses ?? []) used.add(cp.pieceId);
    const promoIds = promotionIds(state);
    for (const id of promoIds) used.add(id);
    // What those can summon or turn into, and what that can.
    for (const id of used) for (const more of pieceIdsFrom(state.registry[id])) if (state.registry[more]) used.add(more);
    for (const id of [...used].sort()) this.addType(id, state.registry[id]);
    for (const id of promoIds) this.promos.push(this.typeIndex.get(id)!);
    this.hasNecro = this.types.some((t) => t.special === S_NECRO);
    for (const t of this.types) this.addPower(t);
    this.hasPower = this.types.some((t) => t.power);
    this.hasReturn = this.types.some((t) => t.power?.kind === K_PRETURN);
    this.counts = this.types.some((t) => t.power && (t.power.fresh + t.power.used !== 0 || t.power.kind === K_PFREEZE || t.power.kind === K_PSHIELD));
    for (let s = 0; s < this.N; s++) this.adj8.push(this.offsets(s, KING8));
    if (this.types.some((t) => t.special === S_ASSASSIN)) this.buildAssassin();
    // Hash keys.
    let seed = 0x2545f491;
    const rnd = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return Math.imul(seed, 0x9e3779b1) | 0;
    };
    this.zCode = (this.types.length + 1) * 2;
    const n = this.zCode * this.N;
    this.zA = new Int32Array(n);
    this.zB = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      this.zA[i] = rnd();
      this.zB[i] = rnd();
    }
    const misc = this.MARKS + this.room * 16 + (this.N > 144 ? this.room : 0);
    this.mA = new Int32Array(misc);
    this.mB = new Int32Array(misc);
    for (let i = 0; i < misc; i++) {
      this.mA[i] = rnd();
      this.mB[i] = rnd();
    }
  }

  private addPower(t: PieceType): void {
    const turns = turnsInto(t.def, Object.fromEntries(this.types.map((x) => [x.id, x.def])));
    if (t.special === S_NONE && turns.length) t.turns = turns.map((id) => this.typeIndex.get(id)!);
    const power = t.def.power;
    if (!power) return;
    const kind = KIND_NAME.indexOf(POWERS[power.does].kind);
    const named = powerPieces(t.def);
    const ok = this.types.map(
      (x) =>
        (!named || named.includes(x.id)) &&
        (kindBrings(kind) ? canBeBrought(x.def) : worksOn(power.does, x.def)),
    );
    const reach: Int16Array[] = [];
    for (let s = 0; s < this.N; s++) {
      const out: number[] = [];
      for (let q = 0; q < this.N; q++) {
        const dr = ((q / this.cols) | 0) - ((s / this.cols) | 0),
          dc = (q % this.cols) - (s % this.cols);
        if (q !== s && !this.gone[q] && REACHES[power.reach].test(dr, dc)) out.push(q);
      }
      reach.push(Int16Array.from(out));
    }
    t.power = {
      kind,
      reach,
      ok,
      types: this.types.flatMap((_, i) => (ok[i] ? [i] : [])),
      used: waitBits(usedWait(t.def)),
      fresh: waitBits(freshWait(t.def)),
    };
  }

  /** The last square ahead for `col`: see `onFarSide` in board.ts. */
  farSide(s: number, col: number): boolean {
    return this.far[col][s] === 1;
  }

  offsets(s: number, list: Array<[number, number]>): Int16Array {
    const r = (s / this.cols) | 0,
      c = s % this.cols,
      out: number[] = [];
    for (const [dr, dc] of list) {
      const nr = r + dr,
        nc = c + dc;
      if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && !this.gone[nr * this.cols + nc]) out.push(nr * this.cols + nc);
    }
    return Int16Array.from(out);
  }

  /** Squares in a line, up to the edge or a gap. A jump goes `over` gaps. */
  ray(s: number, dr: number, dc: number, max: number, over = false): Int16Array {
    const out: number[] = [];
    let r = ((s / this.cols) | 0) + dr,
      c = (s % this.cols) + dc;
    while (r >= 0 && r < this.rows && c >= 0 && c < this.cols && out.length < max && (over || !this.gone[r * this.cols + c])) {
      out.push(r * this.cols + c);
      r += dr;
      c += dc;
    }
    return Int16Array.from(out);
  }

  private pattern(spec: MovementSpec, o: Partial<Pattern>): Pattern {
    const leaps: Int16Array[] = [],
      hops: Int16Array[][] = [],
      rays: Int16Array[][] = [],
      paths: Int16Array[][] = [];
    const full = Math.max(this.rows, this.cols);
    for (let s = 0; s < this.N; s++) {
      leaps.push(
        this.offsets(
          s,
          (spec.leaps ?? []).filter((l) => !l.over).map((l) => [l.dr, l.dc]),
        ),
      );
      hops.push(
        (spec.leaps ?? []).flatMap((l) => {
          if (!l.over) return [];
          const n = Math.max(Math.abs(l.dr), Math.abs(l.dc));
          const path = this.ray(s, l.dr / n, l.dc / n, n, true);
          return path.length === n && !this.gone[path[n - 1]] ? [path] : [];
        }),
      );
      rays.push(
        (spec.slides ?? [])
          .filter((d) => !d.exact)
          .map((d) => this.ray(s, d.dr, d.dc, d.max && d.max > 0 ? d.max : full))
          .filter((x) => x.length > 0),
      );
      paths.push(
        (spec.slides ?? []).flatMap((d) => {
          if (!d.exact) return [];
          const path = this.ray(s, d.dr, d.dc, d.max!);
          // Shorter when it leaves the board before it gets there.
          return path.length === d.max ? [path] : [];
        }),
      );
    }
    return {
      leaps,
      hops,
      rays,
      paths,
      move: true,
      capture: true,
      startOnly: false,
      isOption: false,
      ...o,
    };
  }

  private patternsFor(def: PieceDef, col: number): Pattern[] {
    const face = (spec: MovementSpec) => this.facing(spec, def, col);
    if (def.options && def.options.length > 0) {
      const out: Pattern[] = [];
      for (const opt of def.options) {
        const c = compileOption(opt);
        if (c.error) continue;
        out.push(
          this.pattern(face(c.spec), {
            move: opt.kind !== "capture-only",
            capture: opt.kind !== "move-only",
            startOnly: opt.condition === "from-starting-square",
            isOption: true,
          }),
        );
      }
      return out;
    }
    if (!def.movement && !def.capture) return [];
    const mv = def.movement ?? {};
    return [
      this.pattern(face(mv), { capture: false }),
      this.pattern(face(def.capture ?? mv), { move: false }),
    ];
  }

  private shotsFor(def: PieceDef, col: number): Int16Array[] | null {
    if (!def.rangedCapture) return null;
    const leaps = this.facing(def.rangedCapture.spec, def, col).leaps ?? [];
    const out: Int16Array[] = [];
    for (let s = 0; s < this.N; s++)
      out.push(
        this.offsets(
          s,
          leaps.map((l) => [l.dr, l.dc]),
        ),
      );
    return out;
  }

  /** Same as `turnedToFace` in the rulebook: "up" in the piece builder points at the opponent. */
  private facing(spec: MovementSpec, def: PieceDef, col: number): MovementSpec {
    if (!def.facesForward) return spec;
    const dir = col === 0 ? 1 : -1;
    const turn = <T extends { dr: number; dc: number }>(o: T): T => {
      const ahead = -o.dr * dir,
        right = o.dc * dir;
      return this.wide ? { ...o, dr: -right, dc: ahead } : { ...o, dr: ahead, dc: right };
    };
    return { ...spec, leaps: spec.leaps?.map(turn), slides: spec.slides?.map(turn) };
  }

  private addType(id: PieceId, def: PieceDef | undefined): void {
    if (!def || this.typeIndex.has(id)) return;
    const N = this.N;
    const special = def.special ? (SPECIAL[def.special] ?? S_NONE) : S_NONE;
    const t: PieceType = {
      id,
      def,
      special,
      royal: !!def.royal,
      immobile: !!def.immobile,
      hand: id === "H" || id === "G" || id === "L",
      isKing: id === "K" && !!def.royal,
      isRook: id === "R",
      pierces: id === "N" || /trebuchet/i.test(def.name ?? ""),
      breaksBarricade: !(id === "P" || special === S_PAWN || special === S_ARCHER),
      flips:
        !def.royal &&
        special !== S_PRISM &&
        special !== S_JUGG &&
        special !== S_PORTAL &&
        special !== S_WIZARD &&
        special !== S_NECRO,
      patterns: [[], []],
      shots: null,
      hit: [new Uint8Array(N * N), new Uint8Array(N * N)],
      units: [],
      slow: false,
      turns: null,
      power: null,
      multi: false,
      // The search weighs the power by itself, since it can be ready or used up.
      value: Math.round(getPiecePoints(id, def.power ? { ...def, power: undefined } : def) * 100),
    };
    this.typeIndex.set(id, this.types.length);
    this.types.push(t);
    const generic = special === S_NONE && !t.immobile;
    if (generic) {
      const white = this.patternsFor(def, 0);
      t.patterns = [white, def.facesForward ? this.patternsFor(def, 1) : white];
    }
    // A pawn can throw or shoot as well, such as the Snowman.
    if (generic || special === S_PAWN || special === S_SHIFTER) {
      const shots = this.shotsFor(def, 0);
      if (shots) t.shots = [shots, def.facesForward ? this.shotsFor(def, 1)! : shots];
    }
    t.multi = t.patterns[0].length > 1 && t.patterns[0][0].isOption;
    this.buildHits(t);
  }

  /** Fill the "can it capture on that square" table used for check detection. */
  private buildHits(t: PieceType): void {
    const { N, cols } = this;
    const unit = (dr: number, dc: number) => {
      let i = t.units.findIndex((u) => u[0] === dr && u[1] === dc);
      if (i < 0) {
        i = t.units.length;
        t.units.push([dr, dc]);
      }
      return i + 2;
    };
    const put = (col: number, s: number, to: number, v: number) => {
      const h = t.hit[col],
        i = s * N + to;
      if (h[i] === 1 || h[i] === v) return;
      if (v === 1 || h[i] === 0) h[i] = v;
      else {
        t.slow = true;
      }
    };
    const BOTH = [0, 1];
    const leap = (s: number, list: Array<[number, number]>, cols = BOTH) => {
      for (const to of this.offsets(s, list)) for (const c of cols) put(c, s, to, 1);
    };
    const slide = (s: number, dr: number, dc: number, max: number, skip = 0, cols = BOTH) => {
      const u = unit(dr, dc);
      this.ray(s, dr, dc, max).forEach((to, i) => {
        if (i >= skip) for (const c of cols) put(c, s, to, u);
      });
    };
    const full = Math.max(this.rows, cols);
    if (t.immobile || t.special === S_PORTAL || t.special === S_PRISM) return;
    if (
      t.special === S_JUGG ||
      t.special === S_ASSASSIN ||
      t.special === S_SHADOW ||
      t.special === S_TWIN
    ) {
      t.slow = true;
      return;
    }
    for (let s = 0; s < N; s++) {
      switch (t.special) {
        case S_PAWN:
        case S_SHIFTER:
          for (const col of [0, 1]) {
            const d = col === 0 ? 1 : -1;
            for (const to of this.offsets(
              s,
              this.wide
                ? [
                    [-1, d],
                    [1, d],
                  ]
                : [
                    [d, -1],
                    [d, 1],
                  ],
            ))
              put(col, s, to, 1);
            for (const to of t.shots?.[col][s] ?? []) put(col, s, to, 1);
          }
          break;
        case S_DRAGON:
          for (const [dr, dc] of KING8) {
            slide(s, dr, dc, 2);
            // Its fire crosses a gap.
            if (!this.offsets(s, [[dr, dc]]).length) leap(s, [[2 * dr, 2 * dc]]);
          }
          break;
        case S_NECRO:
          leap(s, DIAG4);
          break;
        case S_WIZARD:
          for (const [dr, dc] of ORTH4) slide(s, 2 * dr, 2 * dc, full);
          for (const [dr, dc] of DIAG4) slide(s, dr, dc, full);
          break;
        case S_ARCHER:
          leap(s, KING8);
          leap(
            s,
            DIAG4.flatMap(
              ([a, b]) =>
                [
                  [2 * a, 2 * b],
                  [3 * a, 3 * b],
                ] as Array<[number, number]>,
            ),
          );
          break;
        default: {
          const def = t.def;
          const add = (plain: MovementSpec) => {
            for (const col of def.facesForward ? [0, 1] : [-1]) {
              const spec = this.facing(plain, def, col),
                sides = col < 0 ? BOTH : [col];
              leap(
                s,
                (spec.leaps ?? []).filter((l) => !l.over).map((l) => [l.dr, l.dc]),
                sides,
              );
              if (spec.leaps?.some((l) => l.over)) t.slow = true;
              for (const d of spec.slides ?? [])
                slide(
                  s,
                  d.dr,
                  d.dc,
                  d.max && d.max > 0 ? d.max : full,
                  d.exact ? d.max! - 1 : 0,
                  sides,
                );
            }
          };
          if (def.options && def.options.length > 0) {
            for (const opt of def.options) {
              if (opt.kind === "move-only") continue;
              const c = compileOption(opt);
              if (c.error) continue;
              if (opt.condition === "from-starting-square") {
                t.slow = true;
                continue;
              }
              add(c.spec);
            }
          } else if (def.movement || def.capture) add(def.capture ?? def.movement ?? {});
          if (def.rangedCapture) add({ leaps: def.rangedCapture.spec.leaps });
          if (t.hand) for (const [dr, dc] of KING8) slide(s, dr, dc, 2, 1);
        }
      }
    }
  }

  private buildAssassin(): void {
    const turnOK = (a: number, b: number) => {
      const d = Math.abs(a - b);
      return d <= 2 || d >= 6;
    };
    for (let s = 0; s < this.N; s++) {
      const r0 = (s / this.cols) | 0,
        c0 = s % this.cols;
      const map = new Map<number, number[]>();
      const step = (r: number, c: number, i: number) => {
        const nr = r + COMPASS[i][0],
          nc = c + COMPASS[i][1];
        return nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && !this.gone[nr * this.cols + nc] ? nr * this.cols + nc : -1;
      };
      for (let i = 0; i < 8; i++) {
        const a = step(r0, c0, i);
        if (a < 0) continue;
        for (let j = 0; j < 8; j++) {
          if (!turnOK(i, j)) continue;
          const b = step((a / this.cols) | 0, a % this.cols, j);
          if (b < 0 || b === s) continue;
          for (let k = 0; k < 8; k++) {
            if (!turnOK(j, k) || (i === j && j === k)) continue;
            const e = step((b / this.cols) | 0, b % this.cols, k);
            if (e < 0 || e === s || e === a) continue;
            const er = (e / this.cols) | 0,
              ec = e % this.cols;
            if (Math.max(Math.abs(er - r0), Math.abs(ec - c0)) <= 1) continue;
            const l = map.get(e);
            if (l) l.push(a, b);
            else map.set(e, [a, b]);
          }
        }
      }
      const hit = new Map<number, Int16Array>();
      const list: Int16Array[] = [];
      for (const [to, mids] of map) {
        const arr = Int16Array.from([to, ...mids]);
        list.push(arr);
        hit.set(to, arr);
      }
      this.assassin.push(list);
      this.assassinHit.push(hit);
    }
  }
}

function promotionIds(state: GameState): PieceId[] {
  const starting =
    state.startingPieceIds && state.startingPieceIds.length > 0
      ? new Set(state.startingPieceIds)
      : null;
  const out: PieceId[] = [];
  for (const id of Object.keys(state.registry)) {
    const d = state.registry[id];
    if (
      !d ||
      d.special === "pawn" ||
      d.special === "shapeshifter" ||
      d.royal ||
      d.immobile ||
      d.special === "juggernaut" ||
      d.special === "portal"
    )
      continue;
    if (starting ? starting.has(id) : d.canBePromoted) out.push(id);
  }
  if (out.length === 0)
    for (const id of Object.keys(state.registry))
      if (state.registry[id]?.canBePromoted) out.push(id);
  return out;
}

/** Can this core play the position exactly? If not, the older search is used. */
export function coreSupports(state: GameState): boolean {
  if (state.rows * state.cols > 256 || state.rows < 1) return false;
  const ids = new Set<PieceId>(state.startingPieceIds ?? []);
  for (const row of state.board) for (const p of row) if (p) ids.add(p.id);
  for (const c of ["w", "b"] as const)
    for (const [id, n] of Object.entries(state.reserves[c] ?? {})) {
      if (n) {
        ids.add(id);
        if (state.registry[id]?.special === "prism") return false;
      }
    }
  for (const id of ids) for (const more of pieceIdsFrom(state.registry[id])) if (state.registry[more]) ids.add(more);
  if (ids.size > 60) return false;
  for (const id of ids) {
    const d = state.registry[id];
    if (!d) return false;
    if (d.royal && d.immobile) return false;
    const sp = d.special ? SPECIAL[d.special] : S_NONE;
    if (sp === undefined) return false;
    if (FIXED_ID[sp] && FIXED_ID[sp] !== id) return false;
    if (d.power && (d.power.every >= GONE || d.special)) return false;
    if ((id === "H" || id === "G" || id === "L" || id === "K" || id === "X") && d.special)
      return false;
  }
  return true;
}

const MAXU = 1 << 15;

export class Position {
  readonly bd: Int32Array;
  stm = 0;
  ep = -1;
  pending = -1;
  hA = 0;
  hB = 0;
  /** Material in centipawns by color (royals excluded). */
  mat = [0, 0];
  /** Positional sums supplied by the evaluator, middle and end game. */
  readonly psM = [0, 0];
  readonly psE = [0, 0];
  readonly count = [0, 0];
  /** Piece lists. */
  readonly list: [Int16Array, Int16Array];
  private readonly at: Int16Array;
  readonly royals: [number[], number[]] = [[], []];
  readonly reserves: [Int16Array, Int16Array];
  /** Top corpse per square: code of (type, owner), 0 none. */
  readonly corpse: Int32Array;
  /** Graveyard counts: pool[captor*zCode + code]. */
  readonly pool: Int16Array;
  /** Pieces a side has lost that a power could bring back: lost[color*64 + type]. */
  readonly lost = new Int16Array(128);
  /** Times a square was moved from or to (for "only from its starting square"). */
  readonly touched: Int32Array;
  kMoved = [0, 0];
  jMoved = [0, 0];
  readonly rFrom: [Int16Array, Int16Array];
  readonly aura: Uint8Array;
  readonly auraList: number[] = [];
  /** Whether the Prism changed a piece at the end of the last move. */
  private flipped = false;
  readonly value: Int32Array;
  /** Piece-square tables, code*N + sq. Filled by the evaluator. */
  readonly pstM: Int32Array;
  readonly pstE: Int32Array;

  // Undo stack: ops (tag, a, b).
  private readonly u = new Int32Array(MAXU);
  private up = 0;
  private readonly frames = new Int32Array(4096);
  private fp = 0;

  /** Both halves of a Juggernaut can make the same move; the search only needs one. */
  oneHalf = true;

  constructor(readonly R: Rules) {
    const N = R.N;
    this.bd = new Int32Array(N);
    this.list = [new Int16Array(N), new Int16Array(N)];
    this.at = new Int16Array(N);
    this.reserves = [new Int16Array(R.types.length), new Int16Array(R.types.length)];
    this.corpse = new Int32Array(N);
    this.pool = new Int16Array(2 * R.zCode);
    this.touched = new Int32Array(N);
    this.rFrom = [new Int16Array(N), new Int16Array(N)];
    this.aura = new Uint8Array(N);
    this.value = new Int32Array(R.zCode);
    R.types.forEach((t, i) => {
      this.value[codeOf(i, 0)] = this.value[codeOf(i, 1)] = t.royal ? 0 : t.value;
    });
    this.pstM = new Int32Array(R.zCode * N);
    this.pstE = new Int32Array(R.zCode * N);
  }

  load(state: GameState): void {
    const R = this.R;
    this.bd.fill(0);
    this.corpse.fill(0);
    this.pool.fill(0);
    this.lost.fill(0);
    this.touched.fill(0);
    this.rFrom[0].fill(0);
    this.rFrom[1].fill(0);
    this.aura.fill(0);
    this.auraList.length = 0;
    this.reserves[0].fill(0);
    this.reserves[1].fill(0);
    this.mat = [0, 0];
    this.psM.fill(0);
    this.psE.fill(0);
    this.count.fill(0);
    this.royals[0].length = 0;
    this.royals[1].length = 0;
    this.kMoved = [0, 0];
    this.jMoved = [0, 0];
    this.hA = 0;
    this.hB = 0;
    this.up = 0;
    this.fp = 0;
    this.stm = state.turn === "w" ? 0 : 1;
    this.ep = state.enPassant ? state.enPassant.r * R.cols + state.enPassant.c : -1;
    this.pending = state.pendingHand ? state.pendingHand.r * R.cols + state.pendingHand.c : -1;
    for (let r = 0; r < R.rows; r++)
      for (let c = 0; c < R.cols; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        this.write(
          r * R.cols + c,
          this.fresh(codeOf(R.typeIndex.get(p.id)!, p.color === "w" ? 0 : 1) | (p.raisedOnce ? RAISED : 0), p.wait ?? 0) |
            ((p.frozen ?? 0) << FROZEN) |
            ((p.shield ?? 0) << SHIELD),
        );
      }
    for (const col of [0, 1]) {
      const res = state.reserves[col === 0 ? "w" : "b"] ?? {};
      for (const [id, n] of Object.entries(res)) {
        const t = R.typeIndex.get(id);
        if (t !== undefined && n) this.setReserve(col, t, n);
      }
      for (const p of state.captured[col === 0 ? "w" : "b"] ?? []) {
        const t = R.typeIndex.get(p.id);
        if (t === undefined) continue;
        this.pool[col * R.zCode + codeOf(t, p.color === "w" ? 0 : 1)]++;
        if (R.hasReturn && !p.raisedOnce) this.addLost(p.color === "w" ? 0 : 1, t, 1);
      }
    }
    if (R.hasNecro)
      for (const cp of state.corpses ?? []) {
        const t = R.typeIndex.get(cp.pieceId);
        if (t !== undefined)
          this.setCorpse(
            cp.square.r * R.cols + cp.square.c,
            codeOf(t, cp.originalOwner === "w" ? 0 : 1),
          );
      }
    for (const m of state.history) {
      const col = m.piece.color === "w" ? 0 : 1;
      this.touched[m.to.r * R.cols + m.to.c]++;
      if (m.from) {
        this.touched[m.from.r * R.cols + m.from.c]++;
        if (m.piece.id === "R") this.rFrom[col][m.from.r * R.cols + m.from.c]++;
      }
      if (m.piece.id === "K") this.kMoved[col]++;
      if (m.piece.id === "J") this.jMoved[col]++;
    }
    for (let s = 0; s < R.N; s++) {
      if (this.bd[s] && R.types[typeOf(this.bd[s])].special === S_PRISM)
        for (const a of R.adj8[s]) {
          const q = this.bd[a];
          if (q && R.types[typeOf(q)].special === S_PRISM) continue;
          if (!this.aura[a]) {
            this.aura[a] = 1;
            this.auraList.push(a);
          }
        }
    }
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    if (this.stm) this.xorMisc(1);
    for (const c of [0, 1]) {
      if (this.kMoved[c]) this.xorMisc(2 + c);
      if (this.jMoved[c]) this.xorMisc(4 + c);
    }
  }

  // Hash slots in the misc table.
  private miscEp(): number {
    return this.ep < 0 ? 0 : 16 + this.ep;
  }
  private miscPending(): number {
    return this.pending < 0 ? 0 : this.R.SECOND + this.pending;
  }
  private xorMisc(i: number): void {
    if (i) {
      this.hA ^= this.R.mA[i];
      this.hB ^= this.R.mB[i];
    }
  }
  private miscReserve(col: number, t: number, n: number): number {
    return n > 0 ? 400 + (((col * 64 + t) * 12 + Math.min(n, 11)) % 1536) : 0;
  }
  private xorCorpse(s: number, code: number): void {
    const i = 1936 + ((s * 131 + code * 7) % 2160);
    this.hA ^= this.R.mA[i];
    this.hB ^= this.R.mB[i];
  }

  private xorWait(s: number, code: number): void {
    if (waitOf(code)) this.xorMisc(4096 + s * 32 + waitOf(code));
    if (code >> FROZEN) this.xorMisc(this.R.MARKS + s * 16 + (code >> FROZEN));
  }
  private addLost(color: number, t: number, by: number): void {
    // Pairs die two at a time and never come back, so there's nothing to count.
    if (!canBeBrought(this.R.types[t].def)) return;
    const i = color * 64 + t,
      slot = this.R.LOST + i * 12;
    if (this.lost[i]) this.xorMisc(slot + Math.min(this.lost[i], 11));
    this.lost[i] += by;
    if (this.lost[i]) this.xorMisc(slot + Math.min(this.lost[i], 11));
  }
  /** A piece as it arrives. One that was brought in never has a power. */
  private fresh(code: number, wait?: number): number {
    const power = this.R.types[typeOf(code)].power;
    if (!power) return code;
    return code | (code & RAISED ? waitBits(-1) : wait === undefined ? power.fresh : waitBits(wait));
  }
  /** Only what is counted in turns changes, so lists and sums can stay as they are. */
  private mark(s: number, code: number): void {
    const old = this.bd[s];
    this.push(10, s, old);
    if (old >> WAIT) this.xorWait(s, old);
    this.bd[s] = code;
    if (code >> WAIT) this.xorWait(s, code);
  }
  private setWait(s: number, bits: number): void {
    this.mark(s, (this.bd[s] & ~(GONE << WAIT)) | bits);
  }

  /** Raw board write that keeps lists, hash and sums in step. */
  private write(s: number, code: number): void {
    const R = this.R,
      N = R.N,
      old = this.bd[s];
    if (old) {
      const o = old & 1023,
        c = o & 1,
        l = this.list[c],
        n = --this.count[c],
        i = this.at[s];
      const last = l[n];
      l[i] = last;
      this.at[last] = i;
      this.hA ^= R.zA[o * N + s];
      this.hB ^= R.zB[o * N + s];
      if (old >> WAIT) this.xorWait(s, old);
      this.mat[c] -= this.value[o];
      this.psM[c] -= this.pstM[o * N + s];
      this.psE[c] -= this.pstE[o * N + s];
      if (R.types[(o >> 1) - 1].royal) {
        const ro = this.royals[c];
        ro.splice(ro.indexOf(s), 1);
      }
    }
    this.bd[s] = code;
    if (code) {
      const o = code & 1023,
        c = o & 1;
      this.at[s] = this.count[c];
      this.list[c][this.count[c]++] = s;
      this.hA ^= R.zA[o * N + s];
      this.hB ^= R.zB[o * N + s];
      if (code >> WAIT) this.xorWait(s, code);
      this.mat[c] += this.value[o];
      this.psM[c] += this.pstM[o * N + s];
      this.psE[c] += this.pstE[o * N + s];
      if (R.types[(o >> 1) - 1].royal) this.royals[c].push(s);
    }
  }
  private setReserve(col: number, t: number, n: number): void {
    this.xorMisc(this.miscReserve(col, t, this.reserves[col][t]));
    this.reserves[col][t] = n;
    this.xorMisc(this.miscReserve(col, t, n));
  }
  private setCorpse(s: number, code: number): void {
    if (this.corpse[s]) this.xorCorpse(s, this.corpse[s]);
    this.corpse[s] = code;
    if (code) this.xorCorpse(s, code);
  }

  private push(tag: number, a: number, b: number): void {
    const u = this.u;
    u[this.up++] = tag;
    u[this.up++] = a;
    u[this.up++] = b;
  }
  private set(s: number, code: number): void {
    this.push(0, s, this.bd[s]);
    this.write(s, code);
  }
  private putCorpse(s: number, code: number): void {
    this.push(1, s, this.corpse[s]);
    this.setCorpse(s, code);
  }
  private bump(tag: number, i: number, arr: Int16Array | Int32Array | number[]): void {
    this.push(tag, i, 0);
    arr[i]++;
  }

  /** Record that `code` died on `s`, taken by the side to move unless said otherwise. */
  private bury(s: number, code: number, corpseToo: boolean, captor = this.stm): void {
    if (this.R.hasReturn && !(code & RAISED)) {
      this.push(11, code & 1, typeOf(code));
      this.addLost(code & 1, typeOf(code), 1);
    }
    if (!this.R.hasNecro) return;
    this.bump(4, captor * this.R.zCode + (code & 1023), this.pool);
    if (corpseToo && !(code & RAISED)) this.putCorpse(s, code & 1023);
  }

  private mirror(s: number): number {
    const c = s % this.R.cols;
    return s - c + (this.R.cols - 1 - c);
  }

  private twinOf(s: number, code: number): number {
    const sp = this.R.types[typeOf(code)].special;
    if (sp !== S_SHADOW && sp !== S_TWIN) return -1;
    const m = this.mirror(s);
    if (m === s) return -1;
    const t = this.bd[m];
    return t && (t & 1023) === (code & 1023) ? m : -1;
  }

  /** The other half of a Juggernaut. */
  partner(s: number, color: number): number {
    const R = this.R,
      cols = R.cols,
      bd = this.bd;
    const ok = (q: number) =>
      bd[q] !== 0 && (bd[q] & 1) === color && R.types[typeOf(bd[q])].special === S_JUGG;
    if (R.wide) {
      if (s + cols < R.N && ok(s + cols)) return s + cols;
      if (s - cols >= 0 && ok(s - cols)) return s - cols;
    } else {
      const c = s % cols;
      if (c + 1 < cols && ok(s + 1)) return s + 1;
      if (c - 1 >= 0 && ok(s - 1)) return s - 1;
    }
    return -1;
  }

  /** Capture bookkeeping for a victim standing on `s` (board still untouched). */
  private takeVictim(s: number, code: number, killJuggHalf: boolean): void {
    const R = this.R,
      sp = R.types[typeOf(code)].special;
    const necro = R.hasNecro;
    if (necro || R.hasReturn) this.bury(s, code, true);
    if (sp === S_JUGG) {
      const p = this.partner(s, code & 1);
      if (p >= 0) {
        if (necro && !(code & RAISED)) this.putCorpse(p, code & 1023);
        if (killJuggHalf) this.set(p, 0);
      }
    } else if (sp === S_SHADOW || sp === S_TWIN) {
      const p = this.twinOf(s, code);
      if (p >= 0) {
        if (necro) {
          this.bump(4, this.stm * R.zCode + (code & 1023), this.pool);
          if (!(code & RAISED)) this.putCorpse(p, code & 1023);
        }
        this.set(p, 0);
      }
    }
  }

  /** Play `m`. Returns false (and undoes it) when it leaves the mover's royal attacked. */
  make(m: number): boolean {
    const R = this.R,
      types = R.types,
      bd = this.bd,
      us = this.stm,
      them = us ^ 1;
    const from = m & 255,
      to = (m >> 8) & 255,
      kind = (m >> 16) & 31,
      aux = m >> 21;
    const base = this.up;
    this.push(9, this.hA, this.hB);
    this.push(8, this.ep, this.pending);
    let check = true,
      flip = true,
      newEp = -1,
      newPending = -1;
    const piece = kind === K_DROP ? codeOf(aux, us) : bd[from];
    const T = types[typeOf(piece)];
    if (this.auraList.length && kind !== K_DROP && T.flips && !this.aura[from]) {
      // What the Prism stops isn't check, so it can't take a king either.
      const royal = (s: number) => bd[s] !== 0 && (bd[s] & 1) === them && types[typeOf(bd[s])].royal;
      const linked = T.special === S_SHADOW || T.special === S_TWIN;
      if ((royal(to) || (linked && royal(this.mirror(to)))) && this.crosses(from, to)) {
        this.undoTo(base);
        return false;
      }
    }

    switch (kind) {
      case K_PASS:
        check = false;
        break;
      case K_DROP:
        this.push(5, us * 64 + aux, this.reserves[us][aux]);
        this.setReserve(us, aux, this.reserves[us][aux] - 1);
        this.set(to, piece);
        break;
      case K_DRAGON:
        this.takeVictim(to, bd[to], false);
        this.set(to, 0);
        break;
      case K_SHOOT:
      case K_PTAKE:
        this.takeVictim(to, bd[to], true);
        this.set(to, 0);
        break;
      case K_PRETURN:
        this.push(12, us, aux);
        this.addLost(us, aux, -1);
        this.set(to, this.fresh(codeOf(aux, us) | RAISED));
        break;
      case K_PSUMMON:
        this.set(to, this.fresh(codeOf(aux, us) | RAISED));
        break;
      case K_PSWAP: {
        const q = bd[to];
        this.set(to, piece);
        this.set(from, q);
        break;
      }
      case K_PTELEPORT:
        this.set(from, 0);
        this.set(to, piece);
        break;
      case K_PTURN:
        this.set(to, this.fresh(codeOf(typeOf(bd[to]), us) | RAISED));
        break;
      case K_PFREEZE:
        this.mark(to, bd[to] | (FROZEN_FOR << FROZEN));
        break;
      case K_PSHIELD:
        // The turn it is given in counts as well.
        this.mark(to, bd[to] | ((SHIELDED_FOR + 1) << SHIELD));
        break;
      case K_PBLAST: {
        const gone = this.blast(from);
        for (const s of gone) this.bury(s, bd[s], true, (bd[s] & 1) ^ 1);
        for (const s of gone) this.set(s, 0);
        break;
      }
      case K_PORTAL: {
        const q = bd[to];
        this.set(to, piece & (1023 | SHIELD_BITS));
        this.set(from, q);
        break;
      }
      case K_RAISE: {
        const cp = this.corpse[to];
        const i = ((cp & 1) ^ 1) * R.zCode + cp;
        this.push(6, i, 0);
        this.pool[i]--;
        if (R.hasReturn && this.lost[(cp & 1) * 64 + typeOf(cp)] > 0) {
          this.push(12, cp & 1, typeOf(cp));
          this.addLost(cp & 1, typeOf(cp), -1);
        }
        this.putCorpse(to, 0);
        this.set(to, this.fresh(codeOf(typeOf(cp), us) | RAISED));
        break;
      }
      case K_CASTLE: {
        const d = Math.sign(to - from) * (R.wide ? R.cols : 1);
        let rk = from + d;
        while (!bd[rk]) rk += d;
        const rook = bd[rk] & (1023 | SHIELD_BITS);
        this.set(from, 0);
        this.set(rk, 0);
        this.set(to, piece & 1023);
        this.set(from + d, rook);
        break;
      }
      case K_JCASTLE: {
        const d = Math.sign(to - from) * (R.wide ? R.cols : 1);
        let j = from + d;
        while (!bd[j]) j += d;
        const jg = bd[j] & 1023;
        this.set(from, 0);
        this.set(j, 0);
        this.set(j + d, 0);
        this.set(to, piece & 1023);
        this.set(from + d, jg);
        this.set(from + 2 * d, jg);
        break;
      }
      case K_SHADOW:
      case K_TWIN: {
        const p = this.mirror(from),
          pTo = this.mirror(to);
        const cap = to === from || to === p ? 0 : bd[to];
        const pCap = pTo === to || pTo === from || pTo === p ? 0 : bd[pTo];
        const q = bd[p] & 1023;
        const v1 = cap ? this.twinOf(to, cap) : -1,
          v2 = pCap ? this.twinOf(pTo, pCap) : -1;
        if (R.hasReturn && !R.hasNecro) {
          if (cap) this.bury(to, cap, true);
          if (pCap) this.bury(pTo, pCap, true);
        }
        if (R.hasNecro) {
          for (const [sq, code, tw] of [
            [to, cap, v1],
            [pTo, pCap, v2],
          ])
            if (code) {
              this.bury(sq, code, true);
              if (types[typeOf(code)].special === S_JUGG && !(code & RAISED) && sq === to) {
                const jp = this.partner(sq, code & 1);
                if (jp >= 0) this.putCorpse(jp, code & 1023);
              }
              if (tw >= 0) {
                this.bump(4, us * R.zCode + (code & 1023), this.pool);
                if (!(code & RAISED)) this.putCorpse(tw, code & 1023);
              }
            }
        }
        this.set(from, 0);
        if (p !== from) this.set(p, 0);
        this.set(to, piece & 1023);
        this.set(pTo, q);
        // A twin dies with its partner only if it still stands there afterwards.
        if (v1 >= 0 && bd[v1] && (bd[v1] & 1023) === (cap & 1023)) this.set(v1, 0);
        if (v2 >= 0 && bd[v2] && (bd[v2] & 1023) === (pCap & 1023)) this.set(v2, 0);
        break;
      }
      case K_JSHIFT:
      case K_JCHARGE: {
        const p = this.partner(from, us),
          d = to - from;
        const charge = kind === K_JCHARGE;
        const unit = charge ? (R.wide ? 1 : R.cols) * (us === 0 ? 1 : -1) : d;
        const steps = charge ? d / unit : 1;
        if (R.hasReturn && !R.hasNecro)
          for (const lane of [from, p])
            for (let s = 1; s <= steps; s++) {
              const q = lane + s * unit;
              if (q !== from && q !== p && bd[q]) this.bury(q, bd[q], true);
            }
        if (R.hasNecro) {
          let first = 0;
          for (let s = 1; s <= steps && !first; s++)
            for (const q of [from + s * unit, p + s * unit]) {
              if (q === from || q === p) continue;
              if (!first && bd[q]) first = bd[q];
            }
          if (first && !(first & RAISED)) {
            // The rulebook also leaves the first victim's corpse on the landing square.
            this.putCorpse(to, first & 1023);
            const tw = this.twinOf(to, first);
            if (tw >= 0) this.putCorpse(tw, first & 1023);
          }
          for (const lane of [from, p])
            for (let s = 1; s <= steps; s++) {
              const q = lane + s * unit;
              if (q === from || q === p || !bd[q]) continue;
              this.bury(q, bd[q], true);
            }
        }
        this.set(from, 0);
        this.set(p, 0);
        for (let s = 1; s <= steps; s++) {
          if (bd[from + s * unit]) this.set(from + s * unit, 0);
          if (bd[p + s * unit]) this.set(p + s * unit, 0);
        }
        this.set(to, piece & 1023);
        this.set(p + d, piece & 1023);
        break;
      }
      case K_EP: {
        const cs = this.epVictim(from, to);
        this.takeVictim(cs, bd[cs], false);
        this.set(from, 0);
        this.set(to, piece);
        this.set(cs, 0);
        break;
      }
      default: {
        const cap = bd[to];
        // Option pieces may step onto their own barricade; nobody "captures" it then.
        const silent =
          cap !== 0 && (cap & 1) === us && T.patterns[us].length > 0 && T.patterns[us][0].isOption;
        if (cap && !silent) this.takeVictim(to, cap, true);
        this.set(from, 0);
        this.set(
          to,
          kind === K_SHAPE || kind === K_PROMO ? codeOf(aux, us) | (piece & SHIELD_BITS) : piece,
        );
        if (kind === K_DOUBLE) newEp = (from + to) >> 1;
        if (T.hand && kind === K_NORMAL && this.pending < 0) {
          flip = false;
          newPending = to;
          newEp = this.ep;
          if (!T.royal) check = false;
        }
      }
    }

    // History-dependent rights.
    this.bump(2, to, this.touched);
    if (kind !== K_DROP) this.bump(2, from, this.touched);
    if (T.id === "K") {
      if (!this.kMoved[us]) this.xorMisc(2 + us);
      this.push(7, us, 0);
      this.kMoved[us]++;
    } else if (T.id === "J") {
      if (!this.jMoved[us]) this.xorMisc(4 + us);
      this.push(7, 2 + us, 0);
      this.jMoved[us]++;
    } else if (T.isRook && kind !== K_DROP) {
      this.push(3, us, from);
      this.rFrom[us][from]++;
    }

    if (check && this.royalAttacked(us)) {
      this.undoTo(base);
      return false;
    }
    if (kind === K_HAND2 && T.royal) {
      // May not pass through an attacked square.
      const mid = (from + to) >> 1;
      this.undoTo(base);
      const saved = bd[from];
      this.write(from, 0);
      this.write(mid, saved);
      const bad = this.royalAttacked(us);
      this.write(mid, 0);
      this.write(from, saved);
      if (bad) return false;
      return this.replayHand2(m);
    }

    this.finish(kind, from, to, flip, newEp, newPending, them, base);
    const prism = this.auraList.length > 0;
    if (newPending >= 0 ? (prism || !T.royal) && !this.handCanSave() : this.flipped && this.royalAttacked(us)) {
      this.unmake();
      return false;
    }
    return true;
  }

  /** After a King's Hand's first step: is the own king safe, or can the second step make it so? */
  private handCanSave(): boolean {
    // With a Prism, staying can still go wrong as the turn ends.
    if (!this.auraList.length && !this.royalAttacked(this.stm)) return true;
    const steps = new Int32Array(64);
    const n = this.gen(steps);
    for (let i = 0; i < n; i++)
      if (this.make(steps[i])) {
        this.unmake();
        return true;
      }
    return false;
  }

  /** Second half of a royal two-step once both squares are known to be safe. */
  private replayHand2(m: number): boolean {
    const from = m & 255,
      to = (m >> 8) & 255,
      us = this.stm,
      bd = this.bd;
    const base = this.up,
      piece = bd[from];
    this.push(9, this.hA, this.hB);
    this.push(8, this.ep, this.pending);
    if (bd[to]) this.takeVictim(to, bd[to], true);
    this.set(from, 0);
    this.set(to, piece);
    this.bump(2, to, this.touched);
    this.bump(2, from, this.touched);
    this.finish(K_HAND2, from, to, true, -1, -1, us ^ 1, base);
    if (this.flipped && this.royalAttacked(us)) {
      this.unmake();
      return false;
    }
    return true;
  }

  private finish(
    kind: number,
    from: number,
    to: number,
    flip: boolean,
    newEp: number,
    newPending: number,
    them: number,
    base: number,
  ): void {
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    this.ep = newEp;
    this.pending = newPending;
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    this.flipped = false;
    if (flip && this.R.counts) this.countTurn(kind, from, to, them ^ 1);
    if (this.auraList.length) this.prism(kind, from, to, flip);
    if (flip) {
      this.stm = them;
      this.xorMisc(1);
    }
    this.frames[this.fp++] = flip ? base : base | (1 << 30);
  }

  /** A turn of `us` is over: its pieces wait one turn less, and a used power starts waiting. */
  private countTurn(kind: number, from: number, to: number, us: number): void {
    const l = this.list[us],
      bd = this.bd;
    for (let i = this.count[us] - 1; i >= 0; i--) {
      const code = bd[l[i]];
      if (!(code >> WAIT)) continue;
      const w = waitOf(code);
      const less =
        (w > 0 && w < GONE ? 1 << WAIT : 0) + (code & FROZEN_BITS ? 1 << FROZEN : 0) + (code & SHIELD_BITS ? 1 << SHIELD : 0);
      if (less) this.mark(l[i], code - less);
    }
    if (kind >= K_PTAKE) {
      // Nothing is left of one that blew up.
      if (kind === K_PBLAST) return;
      const s = kind === K_PSWAP || kind === K_PTELEPORT ? to : from;
      const used = this.R.types[typeOf(bd[s])].power!.used;
      if (used) this.setWait(s, used);
    } else if (kind === K_DROP || kind === K_PROMO || kind === K_SHAPE) {
      const fresh = this.R.types[typeOf(bd[to])].power?.fresh;
      if (fresh !== undefined && fresh !== (bd[to] & (GONE << WAIT))) this.setWait(to, fresh);
    }
  }

  private prism(kind: number, from: number, to: number, endOfTurn: boolean): void {
    const aura = this.aura;
    if (
      kind !== K_DROP &&
      kind !== K_PORTAL &&
      kind !== K_RAISE &&
      kind !== K_PASS &&
      kind !== K_JSHIFT &&
      kind !== K_JCHARGE &&
      kind < K_PTAKE &&
      !aura[from] &&
      !aura[to] &&
      this.crosses(from, to)
    )
      this.flipAt(to);
    if (!endOfTurn) return;
    for (let i = 0; i < this.auraList.length; i++) this.flipAt(this.auraList[i]);
  }
  private flipAt(s: number): void {
    const p = this.bd[s];
    if (p && this.R.types[typeOf(p)].flips) {
      this.set(s, p ^ 1);
      this.flipped = true;
    }
  }
  /** Does the straight line from a to b pass over an aura square strictly between them? */
  private crosses(a: number, b: number): boolean {
    const cols = this.R.cols;
    const dr = ((b / cols) | 0) - ((a / cols) | 0),
      dc = (b % cols) - (a % cols);
    const aR = Math.abs(dr),
      aC = Math.abs(dc);
    if (!(aR === 0 || aC === 0 || aR === aC)) return false;
    const n = Math.max(aR, aC);
    if (n < 2) return false;
    const step = Math.sign(dr) * cols + Math.sign(dc);
    for (let s = 1; s < n; s++) if (this.aura[a + s * step]) return true;
    return false;
  }

  unmake(): void {
    const f = this.frames[--this.fp];
    if (!(f & (1 << 30))) this.stm ^= 1;
    this.undoTo(f & ~(1 << 30));
  }

  private undoTo(base: number): void {
    const u = this.u;
    while (this.up > base) {
      this.up -= 3;
      const tag = u[this.up],
        a = u[this.up + 1],
        b = u[this.up + 2];
      switch (tag) {
        case 0:
          this.write(a, b);
          break;
        case 1:
          this.corpse[a] = b;
          break;
        case 2:
          this.touched[a]--;
          break;
        case 3:
          this.rFrom[a][b]--;
          break;
        case 4:
          this.pool[a]--;
          break;
        case 5:
          this.reserves[a >> 6][a & 63] = b;
          break;
        case 6:
          this.pool[a]++;
          break;
        case 7:
          if (a < 2) this.kMoved[a]--;
          else this.jMoved[a - 2]--;
          break;
        case 8:
          this.ep = a;
          this.pending = b;
          break;
        case 9:
          this.hA = a;
          this.hB = b;
          break;
        case 10:
          this.bd[a] = b;
          break;
        case 11:
          if (canBeBrought(this.R.types[b].def)) this.lost[a * 64 + b]--;
          break;
        case 12:
          if (canBeBrought(this.R.types[b].def)) this.lost[a * 64 + b]++;
          break;
      }
    }
  }

  /** Skip a turn (null move). Only call when no Prism is in play and no hand step is pending. */
  makeNull(): void {
    const base = this.up;
    this.push(9, this.hA, this.hB);
    this.push(8, this.ep, this.pending);
    this.xorMisc(this.miscEp());
    this.ep = -1;
    this.stm ^= 1;
    this.xorMisc(1);
    this.frames[this.fp++] = base;
  }

  private epVictim(from: number, to: number): number {
    const cols = this.R.cols;
    // Tall boards: same row as `from`, column of `to`. Wide: row of `to`, column of `from`.
    return this.R.wide ? to - (to % cols) + (from % cols) : from - (from % cols) + (to % cols);
  }

  // ── Attacks ────────────────────────────────────────────────────────────
  royalAttacked(color: number): boolean {
    const ro = this.royals[color];
    for (let i = 0; i < ro.length; i++) if (this.attacked(ro[i], color ^ 1)) return true;
    return false;
  }

  /** Only two plain kings left and nothing to drop: a draw, as in rules.ts. */
  bareKings(): boolean {
    if (this.count[0] + this.count[1] > 8) return false;
    const types = this.R.types;
    for (const c of [0, 1]) {
      let kings = 0;
      for (let i = 0; i < this.count[c]; i++) {
        const T = types[typeOf(this.bd[this.list[c][i]])];
        if (T.special === S_PRISM) continue;
        if (!T.isKing || ++kings > 1) return false;
      }
      if (kings !== 1) return false;
      for (const n of this.reserves[c]) if (n) return false;
    }
    return true;
  }

  /** Could `by` capture a (non-barricade) enemy standing on `s`? */
  attacked(s: number, by: number): boolean {
    const l = this.list[by];
    for (let i = this.count[by] - 1; i >= 0; i--) if (this.hits(l[i], s)) return true;
    return false;
  }

  hits(from: number, s: number): boolean {
    const R = this.R,
      bd = this.bd,
      code = bd[from],
      T = R.types[typeOf(code)];
    if (code & FROZEN_BITS) return false;
    if (T.special === S_SHADOW || T.special === S_TWIN) return this.linkHit(from, s, code, T);
    let ok = false;
    const h = T.hit[code & 1][from * R.N + s];
    if (h !== 0) {
      if (h === 1) ok = true;
      else {
        const un = T.units[h - 2],
          step = un[0] * R.cols + un[1];
        let q = from + step;
        while (q !== s && !bd[q]) q += step;
        ok = q === s;
      }
    }
    if (!ok && T.slow) ok = this.slowHit(from, s, code, T);
    if (ok && this.auraList.length && T.flips && !this.aura[from] && this.crosses(from, s))
      return false;
    return ok;
  }

  private slowHit(from: number, s: number, code: number, T: PieceType): boolean {
    const R = this.R,
      bd = this.bd,
      cols = R.cols;
    switch (T.special) {
      case S_ASSASSIN: {
        const w = R.assassinHit[from].get(s);
        if (!w) return false;
        for (let i = 1; i < w.length; i += 2) if (!bd[w[i]] && !bd[w[i + 1]]) return true;
        return false;
      }
      case S_JUGG: {
        const color = code & 1,
          p = this.partner(from, color);
        if (p < 0) return false;
        const lat = R.wide ? cols : 1,
          fwd = (R.wide ? 1 : cols) * (color === 0 ? 1 : -1);
        const d = s - from;
        if (d === lat || d === -lat) {
          if (s === p) return false;
          if (!R.wide && ((s / cols) | 0) !== ((from / cols) | 0)) return false;
          return true;
        }
        const k = d / fwd;
        if (!Number.isInteger(k) || k < 1 || k > 5) return false;
        if (R.wide && ((s / cols) | 0) !== ((from / cols) | 0)) return false;
        for (let i = 1; i <= k; i++)
          if (this.juggStops(from + i * fwd, color) || this.juggStops(p + i * fwd, color))
            return false;
        return true;
      }
      default: {
        for (const pt of T.patterns[code & 1]) {
          if (!pt.capture || (pt.startOnly && this.touched[from])) continue;
          for (const q of pt.leaps[from]) if (q === s) return true;
          for (const hop of pt.hops[from]) if (hop[hop.length - 1] === s && !this.clear(hop)) return true;
          for (const ray of pt.rays[from])
            for (const q of ray) {
              if (q === s) return true;
              if (bd[q]) break;
            }
          for (const path of pt.paths[from])
            if (path[path.length - 1] === s && this.clear(path)) return true;
        }
        if (T.hand)
          for (const [dr, dc] of KING8) {
            const a = this.shift(from, dr, dc);
            if (a < 0 || bd[a]) continue;
            if (this.shift(a, dr, dc) === s) return true;
          }
        return false;
      }
    }
  }

  /** Linked pairs: either half may land on `s`. A Prism on the mover's own path cancels it. */
  private linkHit(from: number, s: number, code: number, T: PieceType): boolean {
    const p = this.linkPartner(from, code);
    if (p < 0) return false;
    const pm = this.mirror(s);
    const clear = (to: number) =>
      !(this.auraList.length && !this.aura[from] && this.crosses(from, to));
    if (T.special === S_SHADOW) {
      for (const o of KNIGHT8) {
        const to = this.shift(from, o[0], o[1]);
        if (to >= 0 && (to === s || pm === to) && this.linkOK(from, p, to, code)) return true;
      }
      return false;
    }
    for (const o of ORTH4) {
      for (let to = this.shift(from, o[0], o[1]); to >= 0; to = this.shift(to, o[0], o[1])) {
        const r = this.linkOK(from, p, to, code);
        if (!r) break;
        if ((to === s || pm === to) && clear(to)) return true;
        if (r === 2) break;
      }
    }
    return false;
  }

  /** What goes when the piece on `from` blows up: see `blastFrom` in the rulebook. */
  blast(from: number): number[] {
    const gone = [from];
    const add = (s: number) => {
      if (s >= 0 && !gone.includes(s)) gone.push(s);
    };
    for (const s of this.R.adj8[from]) {
      const t = this.bd[s];
      if (!t || t & SHIELD_BITS) continue;
      const T = this.R.types[typeOf(t)];
      if (T.royal || T.special === S_PRISM) continue;
      add(s);
      if (T.special === S_JUGG) add(this.partner(s, t & 1));
      else add(this.twinOf(s, t));
    }
    return gone;
  }

  /** A charge halts before this square (own piece, Prism, front armour or a shield). */
  private juggStops(q: number, color: number): boolean {
    if (this.R.gone[q]) return true;
    const t = this.bd[q];
    if (!t) return false;
    if ((t & 1) === color || t & SHIELD_BITS) return true;
    const T = this.R.types[typeOf(t)];
    return T.special === S_PRISM || T.special === S_JUGG || T.immobile;
  }

  shift(s: number, dr: number, dc: number): number {
    const cols = this.R.cols,
      r = ((s / cols) | 0) + dr,
      c = (s % cols) + dc;
    if (r < 0 || r >= this.R.rows || c < 0 || c >= cols) return -1;
    const to = r * cols + c;
    return this.R.gone[to] ? -1 : to;
  }

  private linkPartner(from: number, code: number): number {
    const m = this.mirror(from);
    if (m === from) return from;
    const t = this.bd[m];
    return t && (t & 1023) === (code & 1023) ? m : -1;
  }

  /** 0 not allowed, 1 quiet, 2 captures something. */
  private linkOK(from: number, p: number, to: number, code: number): number {
    const bd = this.bd,
      pTo = this.mirror(to),
      us = code & 1,
      types = this.R.types;
    if (this.R.gone[pTo]) return 0;
    const a = to === from || to === p ? 0 : bd[to];
    const b = pTo === to || pTo === from || pTo === p ? 0 : bd[pTo];
    // A shield on either square stops them both.
    if ((a | b) & SHIELD_BITS) return 0;
    if (a && ((a & 1) === us || types[typeOf(a)].special === S_PRISM)) return 0;
    if (b && ((b & 1) === us || types[typeOf(b)].special === S_PRISM)) return 0;
    return a || b ? 2 : 1;
  }

  private sameLane(a: number, b: number): boolean {
    const cols = this.R.cols;
    return (
      b >= 0 &&
      b < this.R.N &&
      (this.R.wide ? ((a / cols) | 0) === ((b / cols) | 0) : a % cols === b % cols)
    );
  }
  private raisable(s: number): boolean {
    const cp = this.corpse[s];
    if (!cp || this.bd[s]) return false;
    const T = this.R.types[typeOf(cp)];
    if (T.special === S_JUGG || T.special === S_PORTAL || T.immobile) return false;
    return this.pool[((cp & 1) ^ 1) * this.R.zCode + cp] > 0;
  }

  /** A shield, or front armour: Juggernauts and barricades can't be taken from ahead. */
  private armoured(victimSq: number, victim: number, from: number, T: PieceType): boolean {
    if (victim & SHIELD_BITS) return true;
    if (T.pierces) return false;
    const V = this.R.types[typeOf(victim)];
    if (V.special !== S_JUGG && !V.immobile) return false;
    const cols = this.R.cols,
      dir = (victim & 1) === 0 ? 1 : -1;
    const d = this.R.wide
      ? (from % cols) - (victimSq % cols)
      : ((from / cols) | 0) - ((victimSq / cols) | 0);
    return d * dir > 0;
  }

  /** What `m` takes, as a piece code (0 if nothing). */
  victim(m: number): number {
    const kind = (m >> 16) & 31,
      to = (m >> 8) & 255,
      from = m & 255;
    if (
      kind === K_DROP ||
      kind === K_PORTAL ||
      kind === K_RAISE ||
      kind === K_PASS ||
      kind === K_CASTLE ||
      kind === K_JCASTLE ||
      kind >= K_PRETURN
    )
      return 0;
    if (kind === K_EP) return this.bd[this.epVictim(from, to)];
    if (kind === K_JSHIFT || kind === K_JCHARGE) return m >> 21;
    if (kind === K_SHADOW || kind === K_TWIN) {
      const p = this.mirror(from),
        pTo = this.mirror(to);
      const a = to === from || to === p ? 0 : this.bd[to];
      return a || (pTo === from || pTo === p ? 0 : this.bd[pTo]);
    }
    return this.bd[to];
  }

  // ── Move generation (pseudo-legal; `make` rejects the rest) ─────────────
  gen(out: Int32Array, onlyLoud = false): number {
    const R = this.R,
      us = this.stm;
    let n = 0;
    if (this.pending >= 0) {
      const s = this.pending,
        code = this.bd[s];
      if (!code || (code & 1) !== us) return 0;
      const T = R.types[typeOf(code)];
      if (!T.hand) return 0;
      n = this.genPiece(s, code, T, out, 0, false);
      if (!this.royalAttacked(us)) out[n++] = mk(s, s, K_PASS);
      return n;
    }
    const l = this.list[us];
    for (let i = 0; i < this.count[us]; i++) {
      const s = l[i],
        code = this.bd[s];
      n = this.genPiece(s, code, R.types[typeOf(code)], out, n, onlyLoud);
    }
    // Left out of the quick look at captures: `Brain` counts what a ready power is worth instead.
    if (R.hasPower && !onlyLoud) n = this.genPowers(out, n);
    if (!onlyLoud) n = this.genDrops(out, n);
    return n;
  }

  private genPowers(out: Int32Array, n: number): number {
    const R = this.R,
      us = this.stm,
      bd = this.bd,
      l = this.list[us];
    for (let i = 0; i < this.count[us]; i++) {
      const s = l[i],
        T = R.types[typeOf(bd[s])],
        power = T.power;
      if (!power || bd[s] & ((GONE << WAIT) | FROZEN_BITS)) continue;
      const reach = power.reach[s],
        kind = power.kind;
      if (kind === K_PBLAST) {
        out[n++] = mk(s, s, kind);
        continue;
      }
      if (kind === K_PTELEPORT) {
        const stuck = this.walks(T);
        for (let j = 0; j < reach.length; j++)
          if (!bd[reach[j]] && !(stuck && R.farSide(reach[j], us))) out[n++] = mk(s, reach[j], kind);
        continue;
      }
      if (!kindBrings(kind)) {
        const side = kind === K_PSWAP || kind === K_PSHIELD ? us : us ^ 1;
        const stop = kind === K_PSWAP ? 0 : kind === K_PFREEZE ? SHIELD_BITS | FROZEN_BITS : SHIELD_BITS;
        if (kind === K_PSHIELD && power.ok[typeOf(bd[s])] && !(bd[s] & SHIELD_BITS)) out[n++] = mk(s, s, kind);
        for (let j = 0; j < reach.length; j++) {
          const q = reach[j],
            t = bd[q];
          if (!t || (t & 1) !== side || t & stop || !power.ok[typeOf(t)]) continue;
          if (kind === K_PTAKE && this.armoured(q, t, s, T)) continue;
          if (kind === K_PTURN && R.farSide(q, us) && this.walks(R.types[typeOf(t)])) continue;
          if (
            kind === K_PSWAP &&
            ((R.farSide(s, us) && this.walks(R.types[typeOf(t)])) || (R.farSide(q, us) && this.walks(T)))
          )
            continue;
          out[n++] = mk(s, q, kind);
        }
        continue;
      }
      for (const type of power.types) {
        // A maker can allow more than anyone could look through.
        if (n + reach.length > out.length) return n;
        if (power.kind === K_PRETURN && this.lost[us * 64 + type] <= 0) continue;
        const walks = this.walks(R.types[type]);
        for (let j = 0; j < reach.length; j++) {
          const q = reach[j];
          if (!bd[q] && !(walks && R.farSide(q, us))) out[n++] = mk(s, q, power.kind, type);
        }
      }
    }
    return n;
  }

  /** It would be stuck on the far side, as a pawn is. */
  private walks(T: PieceType): boolean {
    return T.special === S_PAWN || T.special === S_SHIFTER || !!T.turns;
  }

  private genDrops(out: Int32Array, n: number): number {
    const R = this.R,
      us = this.stm,
      res = this.reserves[us],
      bd = this.bd;
    for (let t = 0; t < res.length; t++) {
      if (res[t] <= 0) continue;
      const behind = R.types[t].id === "X" ? (us === 0 ? -R.cols : R.cols) : 0;
      for (let s = 0; s < R.N; s++) {
        if (bd[s] || R.gone[s]) continue;
        if (behind) {
          const b = s + behind;
          if (b < 0 || b >= R.N || !bd[b] || (bd[b] & 1) !== us) continue;
        }
        out[n++] = mk(0, s, K_DROP, t);
      }
    }
    return n;
  }

  private genPiece(
    s: number,
    code: number,
    T: PieceType,
    out: Int32Array,
    n: number,
    loud: boolean,
  ): number {
    const R = this.R,
      bd = this.bd,
      us = code & 1,
      types = R.types;
    if (T.immobile || code & FROZEN_BITS) return n;
    if (T.special === S_NONE) return this.genPattern(s, T, us, out, n, loud);
    const canTake = (q: number, t: number) => this.canTake(s, T, q, t, us);
    switch (T.special) {
      case S_PAWN:
      case S_SHIFTER: {
        const cols = R.cols,
          dir = us === 0 ? 1 : -1,
          wide = R.wide,
          len = wide ? cols : R.rows;
        const fwd = (wide ? 1 : cols) * dir;
        const x = wide ? s % cols : (s / cols) | 0,
          nx = x + dir;
        if (nx < 0 || nx >= len) return this.genShots(s, T, us, out, n);
        const f1 = s + fwd;
        if (!bd[f1] && !R.gone[f1]) {
          if (R.farSide(f1, us)) {
            for (const p of R.promos) out[n++] = mk(s, f1, K_PROMO, p);
          } else if (!loud) out[n++] = mk(s, f1, K_NORMAL);
          if (
            !loud &&
            R.start[us][s] &&
            nx + dir >= 0 &&
            nx + dir < len &&
            !bd[f1 + fwd] &&
            !R.gone[f1 + fwd]
          )
            out[n++] = mk(s, f1 + fwd, K_DOUBLE);
        }
        for (const side of [-1, 1]) {
          const to = this.shift(s, wide ? side : dir, wide ? dir : side);
          if (to < 0) continue;
          const t = bd[to];
          if (t) {
            if (!canTake(to, t) || types[typeOf(t)].immobile) continue;
            if (T.special === S_SHIFTER) out[n++] = mk(s, to, K_SHAPE, typeOf(t));
            else if (R.farSide(to, us)) {
              for (const p of R.promos) out[n++] = mk(s, to, K_PROMO, p);
            } else out[n++] = mk(s, to, K_NORMAL);
          } else if (to === this.ep) {
            const cs = this.epVictim(s, to),
              v = bd[cs];
            if (v && (v & 1) !== us && !(v & SHIELD_BITS) && types[typeOf(v)].special === S_PAWN)
              out[n++] = mk(s, to, K_EP);
          }
        }
        return this.genShots(s, T, us, out, n);
      }
      case S_DRAGON: {
        if (!loud) for (let q = 0; q < R.N; q++) if (!bd[q] && !R.gone[q]) out[n++] = mk(s, q, K_NORMAL);
        for (const [dr, dc] of KING8) {
          const a = this.shift(s, dr, dc);
          // Its fire crosses a gap, but not a piece.
          if (a < 0 && !R.hasGaps) continue;
          const t = a < 0 ? 0 : bd[a];
          if (t) {
            if (canTake(a, t)) out[n++] = mk(s, a, K_NORMAL);
            continue;
          }
          const b = this.shift(s, 2 * dr, 2 * dc);
          if (b >= 0 && bd[b] && canTake(b, bd[b])) out[n++] = mk(s, b, K_DRAGON);
        }
        return n;
      }
      case S_PORTAL: {
        if (loud) return n;
        const l = this.list[us];
        for (let i = 0; i < this.count[us]; i++) {
          const q = l[i];
          if (q === s) continue;
          const t = types[typeOf(bd[q])];
          if (t.immobile || t.special === S_JUGG) continue;
          out[n++] = mk(s, q, K_PORTAL);
        }
        return n;
      }
      case S_NECRO: {
        for (const q of R.adj8[s]) {
          const diag = T.hit[us][s * R.N + q] === 1;
          const t = bd[q];
          if (!t && this.raisable(q)) out[n++] = mk(s, q, K_RAISE);
          else if (diag) {
            if (!t) {
              if (!loud) out[n++] = mk(s, q, K_NORMAL);
            } else if ((t & 1) !== us && !types[typeOf(t)].immobile && canTake(q, t))
              out[n++] = mk(s, q, K_NORMAL);
          }
        }
        return n;
      }
      case S_JUGG: {
        const p = this.partner(s, us);
        if (p < 0 || (this.oneHalf && p < s)) return n;
        const cols = R.cols,
          dir = us === 0 ? 1 : -1;
        for (const sign of [1, -1]) {
          const a = this.shift(s, R.wide ? sign : 0, R.wide ? 0 : sign),
            b = this.shift(p, R.wide ? sign : 0, R.wide ? 0 : sign);
          if (a < 0 || b < 0) continue;
          let first = 0,
            blocked = false;
          for (const q of [a, b]) {
            if (q === s || q === p || !bd[q]) continue;
            const V = types[typeOf(bd[q])];
            if ((bd[q] & 1) === us || bd[q] & SHIELD_BITS || V.special === S_PRISM || V.special === S_JUGG || V.immobile) {
              blocked = true;
              break;
            }
            first = bd[q] & 1023;
          }
          if (!blocked && (first || !loud)) out[n++] = mk(s, a, K_JSHIFT, first);
        }
        const fwd = (R.wide ? 1 : cols) * dir;
        let best = 0;
        for (let i = 1; i <= 5; i++) {
          const a = this.shift(s, R.wide ? 0 : dir * i, R.wide ? dir * i : 0);
          if (a < 0) break;
          const b = p + i * fwd;
          if (this.juggStops(a, us) || this.juggStops(b, us)) break;
          for (const q of [a, b])
            if (
              bd[q] &&
              (!best || this.value[bd[q] & 1023] > this.value[best] || types[typeOf(bd[q])].royal)
            )
              best = bd[q] & 1023;
          if (best || !loud) out[n++] = mk(s, a, K_JCHARGE, best);
        }
        return n;
      }
      case S_ASSASSIN: {
        for (const w of R.assassin[s]) {
          const to = w[0],
            t = bd[to];
          if (t ? !canTake(to, t) : loud) continue;
          for (let i = 1; i < w.length; i += 2)
            if (!bd[w[i]] && !bd[w[i + 1]]) {
              out[n++] = mk(s, to, K_NORMAL);
              break;
            }
        }
        return n;
      }
      case S_WIZARD:
        for (let k = 0; k < 8; k++) {
          const dr = k < 4 ? 2 * ORTH4[k][0] : DIAG4[k - 4][0],
            dc = k < 4 ? 2 * ORTH4[k][1] : DIAG4[k - 4][1];
          for (let q = this.shift(s, dr, dc); q >= 0; q = this.shift(q, dr, dc)) {
            const t = bd[q];
            if (!t) {
              if (!loud) out[n++] = mk(s, q, K_NORMAL);
              continue;
            }
            if (canTake(q, t)) out[n++] = mk(s, q, K_NORMAL);
            break;
          }
        }
        return n;
      case S_ARCHER: {
        // Too small to break a barricade, up close or with an arrow.
        const hits = (q: number, t: number) => canTake(q, t) && !R.types[typeOf(t)].immobile;
        for (const q of R.adj8[s]) {
          const t = bd[q];
          if (t ? hits(q, t) : !loud) out[n++] = mk(s, q, K_NORMAL);
        }
        if (!loud)
          for (const [dr, dc] of ORTH4) {
            const q = this.shift(s, 2 * dr, 2 * dc);
            if (q >= 0 && !bd[q]) out[n++] = mk(s, q, K_NORMAL);
          }
        for (const [dr, dc] of DIAG4)
          for (let k = 2; k <= 3; k++) {
            const q = this.shift(s, dr * k, dc * k);
            if (q >= 0 && bd[q] && hits(q, bd[q])) out[n++] = mk(s, q, K_SHOOT);
          }
        return n;
      }
      case S_SHADOW:
      case S_TWIN: {
        const p = this.linkPartner(s, code);
        if (p < 0) return n;
        const kind = T.special === S_SHADOW ? K_SHADOW : K_TWIN;
        const push = (to: number, r: number) => {
          if (r === 1 && loud) return;
          const direct = to === s || to === p ? 0 : bd[to];
          if (direct && this.armoured(to, direct, s, T)) return;
          out[n++] = mk(s, to, kind);
        };
        if (kind === K_SHADOW) {
          for (const [dr, dc] of KNIGHT8) {
            const to = this.shift(s, dr, dc);
            if (to < 0) continue;
            const r = this.linkOK(s, p, to, code);
            if (r) push(to, r);
          }
        } else
          for (const [dr, dc] of ORTH4) {
            for (let to = this.shift(s, dr, dc); to >= 0; to = this.shift(to, dr, dc)) {
              const r = this.linkOK(s, p, to, code);
              if (!r) break;
              push(to, r);
              if (r === 2) break;
            }
          }
        return n;
      }
      case S_PRISM:
        return n;
    }

    return n;
  }

  /** Pieces described only by their pattern: all the normal ones, and player-made ones. */
  private genShots(s: number, T: PieceType, us: number, out: Int32Array, n: number): number {
    if (!T.shots) return n;
    for (const q of T.shots[us][s]) {
      const t = this.bd[q];
      if (!t || !this.canTake(s, T, q, t, us)) continue;
      if (!T.breaksBarricade && this.R.types[typeOf(t)].immobile) continue;
      out[n++] = mk(s, q, K_SHOOT);
    }
    return n;
  }

  private genPattern(
    s: number,
    T: PieceType,
    us: number,
    out: Int32Array,
    n: number,
    loud: boolean,
  ): number {
    const bd = this.bd,
      start = n,
      multi = T.multi,
      pats = T.patterns[us];
    for (let k = 0; k < pats.length; k++) {
      const pt = pats[k];
      if ((pt.startOnly && this.touched[s]) || (loud && !pt.capture)) continue;
      const quiet = pt.move && !loud;
      // Turning into something is worth a look, as it is for a pawn.
      const far = loud && pt.move && T.turns !== null;
      const lp = pt.leaps[s];
      for (let i = 0; i < lp.length; i++) {
        const q = lp[i],
          t = bd[q];
        if (t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud))
          n = this.add(out, n, start, multi, s | (q << 8));
      }
      const hops = pt.hops[s];
      for (let j = 0; j < hops.length; j++) {
        const hop = hops[j],
          q = hop[hop.length - 1],
          t = bd[q];
        if ((t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud)) && !this.clear(hop))
          n = this.add(out, n, start, multi, s | (q << 8));
      }
      const rays = pt.rays[s];
      for (let j = 0; j < rays.length; j++) {
        const ray = rays[j];
        for (let i = 0; i < ray.length; i++) {
          const q = ray[i],
            t = bd[q];
          if (t === 0) {
            if (quiet || (far && this.R.farSide(q, us))) n = this.add(out, n, start, multi, s | (q << 8));
            continue;
          }
          if (this.takes(pt, T, s, q, t, us, loud))
            n = this.add(out, n, start, multi, s | (q << 8));
          break;
        }
      }
      const paths = pt.paths[s];
      for (let j = 0; j < paths.length; j++) {
        const path = paths[j],
          q = path[path.length - 1],
          t = bd[q];
        if ((t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud)) && this.clear(path))
          n = this.add(out, n, start, multi, s | (q << 8));
      }
    }
    if (T.turns) {
      for (let i = start, end = n; i < end; i++) {
        const to = (out[i] >> 8) & 255;
        if (!this.R.farSide(to, us)) continue;
        out[i] = mk(s, to, K_PROMO, T.turns[0]);
        for (let j = 1; j < T.turns.length; j++) out[n++] = mk(s, to, K_PROMO, T.turns[j]);
      }
    }
    n = this.genShots(s, T, us, out, n);
    if (T.hand && this.pending < 0)
      for (let i = 0; i < 8; i++) {
        const a = this.shift(s, KING8[i][0], KING8[i][1]);
        if (a < 0 || bd[a]) continue;
        const q = this.shift(a, KING8[i][0], KING8[i][1]);
        if (q < 0) continue;
        const t = bd[q];
        if (t ? this.canTake(s, T, q, t, us) : !loud) out[n++] = mk(s, q, K_HAND2);
      }
    if (T.isKing && !loud && us === this.stm && !this.kMoved[us])
      n = this.genCastles(s, us, out, n);
    return n;
  }
  /** Nothing stands on the squares before the last one. */
  private clear(path: Int16Array): boolean {
    for (let i = 0; i < path.length - 1; i++) if (this.bd[path[i]]) return false;
    return true;
  }
  /** Overlapping patterns can reach the same square twice. */
  private add(out: Int32Array, n: number, start: number, multi: boolean, m: number): number {
    if (multi) for (let i = start; i < n; i++) if (out[i] === m) return n;
    out[n] = m;
    return n + 1;
  }
  private canTake(s: number, T: PieceType, q: number, t: number, us: number): boolean {
    return (
      (t & 1) !== us && this.R.types[typeOf(t)].special !== S_PRISM && !this.armoured(q, t, s, T)
    );
  }

  private takes(
    pt: Pattern,
    T: PieceType,
    s: number,
    q: number,
    t: number,
    us: number,
    loud: boolean,
  ): boolean {
    if (!pt.capture) return false;
    const V = this.R.types[typeOf(t)];
    if (V.special === S_PRISM) return false;
    if (V.immobile) {
      if (!T.breaksBarricade) return false;
      // Own barricade: option pieces walk onto it, others knock it down.
      if ((t & 1) === us) return !loud && (pt.isOption || !this.armoured(q, t, s, T));
      return !this.armoured(q, t, s, T);
    }
    return (t & 1) !== us && !this.armoured(q, t, s, T);
  }

  private genCastles(k: number, us: number, out: Int32Array, n: number): number {
    const R = this.R,
      bd = this.bd,
      them = us ^ 1;
    let checked = false;
    for (const sign of [1, -1]) {
      const dr = R.wide ? sign : 0,
        dc = R.wide ? 0 : sign,
        d = dr * R.cols + dc;
      let q = this.shift(k, dr, dc);
      while (q >= 0 && !bd[q]) q = this.shift(q, dr, dc);
      if (q < 0 || (bd[q] & 1) !== us) continue;
      const T = R.types[typeOf(bd[q])];
      if (T.isRook) {
        if (this.rFrom[us][q] || bd[q] & FROZEN_BITS) continue;
        const a = this.shift(k, dr, dc),
          b = this.shift(k, 2 * dr, 2 * dc);
        if (a < 0 || b < 0 || a === q) continue;
        if (!checked) {
          if (this.royalAttacked(us)) return n;
          checked = true;
        }
        if (this.castleSafe(k, a, them) && this.castleSafe(k, b, them)) out[n++] = mk(k, b, K_CASTLE);
      } else if (T.special === S_JUGG && !this.jMoved[us]) {
        const p = this.partner(q, us);
        if (p !== q + d) continue;
        const to = this.shift(k, 3 * dr, 3 * dc);
        if (to < 0 || (bd[to] && to !== q && to !== p)) continue;
        if (!checked) {
          if (this.royalAttacked(us)) return n;
          checked = true;
        }
        if (
          this.castleSafe(k, k + d, them) &&
          this.castleSafe(k, k + 2 * d, them) &&
          this.castleSafe(k, to, them)
        )
          out[n++] = mk(k, to, K_JCASTLE);
      }
    }
    return n;
  }
  /** Would the king at `k` be safe standing on `s`? */
  private castleSafe(k: number, s: number, them: number): boolean {
    const bd = this.bd,
      king = bd[k],
      was = bd[s];
    bd[k] = 0;
    bd[s] = king;
    const safe = !this.attacked(s, them);
    bd[s] = was;
    bd[k] = king;
    return safe;
  }
}

/** The rulebook move that matches a core move, or null. */
export function matchMove(m: number, legal: Move[], R: Rules): Move | null {
  const from = mvFrom(m),
    to = mvTo(m),
    kind = mvKind(m),
    aux = mvAux(m),
    cols = R.cols;
  for (const x of legal) {
    if (x.to.r * cols + x.to.c !== to) continue;
    if (kind === K_DROP) {
      if (x.kind === "drop" && x.dropPieceId === R.types[aux].id) return x;
      continue;
    }
    if (!x.from || x.from.r * cols + x.from.c !== from) continue;
    if (kind === K_PROMO) {
      if (x.promotion === R.types[aux].id) return x;
      continue;
    }
    if (kind === K_SHAPE) {
      if (x.shapeshiftTo) return x;
      continue;
    }
    if (x.promotion || x.shapeshiftTo) continue;
    const k = x.kind === "normal" ? undefined : x.kind;
    if (kindBrings(kind) && x.resurrectPieceId !== R.types[aux].id) continue;
    if (k === KIND_NAME[kind]) return x;
  }
  return null;
}

export function moveKeyOf(x: Move, R: Rules): string {
  const f = x.from ? x.from.r * R.cols + x.from.c : 0;
  const k = x.kind === "normal" ? "" : (x.kind ?? "");
  return `${f}>${x.to.r * R.cols + x.to.c}:${k}:${x.promotion ?? ""}:${x.shapeshiftTo ? "S" : ""}:${x.dropPieceId ?? (k.startsWith("power") ? x.resurrectPieceId : "") ?? ""}`;
}
export function coreKey(m: number, R: Rules): string {
  const kind = mvKind(m),
    aux = mvAux(m);
  return `${mvFrom(m)}>${mvTo(m)}:${KIND_NAME[kind] ?? ""}:${kind === K_PROMO ? R.types[aux].id : ""}:${kind === K_SHAPE ? "S" : ""}:${kind === K_DROP || kindBrings(kind) ? R.types[aux].id : ""}`;
}
export function colorIndex(c: Color): number {
  return c === "w" ? 0 : 1;
}
