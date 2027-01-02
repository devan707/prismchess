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
import type { Color, GameState, Hop, Move, MoveKind, MovementSpec, PieceDef, PieceId, Square } from "../types";
import { compileOption, type MoveOption } from "../customMovement";
import { getPiecePoints } from "../pieceValue";
import {
  abilitiesOf, aroundPlaces, canBeBrought, reaches, canTeam, dashesOf, NEAREST, fireDirs, freshOf, goesOn, FROZEN_FOR, isAction, inReach, isSteady, pieceIdsFrom, powerPieces, POWERS, SHIELDED_FOR, sidesOf,
  TOOK, traitOf, usedOf, worksOn, type Power,
  hasGain,
  hasSides,
  sharesLife,
  swapsKing,
  everyWay,
} from "../powers";
import { aheadBy, aroundWay, facesOf, homeWay, sideOf, SIDES, specFacing, turnsTo, wayBy, wayOf, WAYS, type Faces } from "../facing";
import { canBeHeld, oneFurther, turnsInto } from "../moves";
import { FOE, FREE, GATE, cellsOf, firstOf, goBig, goesOut, isTrain, OFF, ranOver, ringOf, shapeOf, sideBetween, sizeOf, squaresOf, STOP, swings, wentBy, type Going, type Meets, type Size } from "../big";
import { counts, movesPer } from "../game-rules";
import { otherHalf } from "../juggernautPairs";
import { SIDEWAYS, onFarSide, onPawnStart } from "../board";
import type { Board } from "../types";

// ── Move encoding: from | to<<8 | kind<<16 (6 bits) | aux<<22 ────────────────────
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
  K_BITE = 18,
  K_VOLLEY = 19,
  /** Lands behind what it takes. What it turns into, if anything, stands in the aux: 1 more than the
   *  type, with JUMP_SHAPE when that is because of what it took. */
  K_JUMP = 20,
  /** A piece on more than one square goes somewhere: the first of its squares, before and after. The way it
   *  faces then stands in the aux. */
  K_BIG = 21,
  /** Breaks the armor of what stands there, from where it is. */
  K_HIT = 22,
  /** Goes on through every enemy in its way and takes them all. The aux of the first is as in K_JUMP, and of
   *  the second, for a big piece, as in K_BIG. */
  K_RUN = 23,
  K_BIGRUN = 24,
  /** Two that share one life go together. The aux is one more than what they become. */
  K_PAIR = 25,
  // From here on they are uses of an ability with a button. Which one it is stands in the aux.
  K_PTAKE = 26,
  K_PRETURN = 27,
  K_PSUMMON = 28,
  K_PSWAP = 29,
  K_PTURN = 30,
  K_PTELEPORT = 31,
  K_PFREEZE = 32,
  K_PSHIELD = 33,
  K_PBLAST = 34,
  K_PFIRE = 35,
  K_PBECOME = 36,
  K_TCASTLE = 37,
  K_TTHROW = 38,
  /** Turns to face another way, which stands in the aux. */
  K_ROTATE = 39;
/** Not a move of its own: the kind of an ability that lets a piece go again. */
export const K_AGAIN = 63;
/** Nor this: ways of moving that rest. A move that goes one of them is an ordinary one with `mvRest`. */
export const K_DASH = 62;
const JUMP_SHAPE = 64;
/** Moves that a player's piece goes somewhere with. */
const wentThere = (kind: number) => kind === K_NORMAL || kind === K_JUMP || kind === K_BIG || kind === K_RUN || kind === K_BIGRUN || kind === K_PAIR;
/** Puts a piece on the board that wasn't there. Its type is in the move's aux. */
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
  "bite",
  "volley",
  "jumpTake",
  undefined,
  "crack",
  "run",
  "run",
  "pair",
  "powerTake",
  "powerReturn",
  "powerSummon",
  "powerSwap",
  "powerTurn",
  "powerTeleport",
  "powerFreeze",
  "powerShield",
  "powerBlast",
  "powerFire",
  "powerBecome",
  "teamCastle",
  "teamThrow",
  "rotate",
];

export const mvFrom = (m: number) => m & 255;
export const mvTo = (m: number) => (m >> 8) & 255;
export const mvKind = (m: number) => (m >> 16) & 63;
export const mvAux = (m: number) => (m >> 22) & 127;
/** The type a move brings in or turns into, and which ability it uses. */
export const mvType = (m: number) => (m >> 22) & 63;
export const mvUse = (m: number) => (m >> 28) & 3;
/** For a move that isn't an ability's: one more than the place of the way that rests it goes, or 0. */
const REST = 29,
  REST_BITS = 3 << REST;
export const mvRest = (m: number) => {
  const kind = mvKind(m);
  return kind >= K_PTAKE || kind === K_VOLLEY ? 0 : (m >> REST) & 3;
};
const mk = (from: number, to: number, kind: number, aux = 0) =>
  from | (to << 8) | (kind << 16) | (aux << 22);

// ── Piece codes: ((type+1)<<1) | color, which is CODE, plus RAISED for once-raised pieces.
export const CODE = 127;
export const RAISED = 128;
export const colorOf = (code: number) => code & 1;
export const typeOf = (code: number) => ((code & CODE) >> 1) - 1;
const codeOf = (type: number, color: number) => ((type + 1) << 1) | color;
/** Above RAISED: how long a piece with a power has to wait, as in `Piece.wait`. 0 is ready. */
const WAIT = 8,
  GONE = 31;
export const waitOf = (code: number) => (code >> WAIT) & GONE;
/** Where the count of each ability starts. A few uses a game count down as -3, -2, -1, which is 29, 30 and GONE here. */
const SLOT = [WAIT, 20, 25];
const waitBits = (wait: number, i = 0) => (wait & GONE) << SLOT[i];
export const waitIn = (code: number, i: number) => (code >> SLOT[i]) & GONE;
/** Above that, three bits each: turns still frozen and turns still shielded, as in `Piece`. */
const FROZEN = 13,
  SHIELD = 16,
  FROZEN_BITS = 7 << FROZEN,
  SHIELD_BITS = 7 << SHIELD;
export const frozenOf = (code: number) => (code >> FROZEN) & 7;
export const shieldOf = (code: number) => (code >> SHIELD) & 7;
/** Brought in, but with ways that rest to count. Anything else that was brought in counts nothing. */
const HELD = 1 << 19;
/** The way each side's pieces face when they face the other side. */
export const HOME = [homeWay("w"), homeWay("b")];
/** What there is to know about a piece besides its code, in `Position.more`: 0 for one that faces the other
 *  side, or else 1 more than the way it faces. Above that, whether its armor broke, and which square of a
 *  big piece it is, as `Piece.part`. */
export const CRACKED = 16;
const FACE = 15,
  PART = 5;
const NO_WAY = -1;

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

/** One for each of the ways a piece can face, by its number in facing.ts. Read it only at a way that the
 *  piece can face. */
type ByWay<T> = T[];
/** One way over a piece, as `Hop` in types.ts. */
interface Over {
  /** The squares in order, as far as it goes. */
  sq: Int16Array;
  hop: Hop;
  /** 0 over any piece, 1 over its own side's, 2 over the other's. */
  who: number;
  /** It lands only on the last one. */
  exact: boolean;
}
/** The same ways with left and right the other way round. */
function inMirror(spec: MovementSpec): MovementSpec {
  const flip = <T extends { dr: number; dc: number }>(o: T): T => ({ ...o, dc: -o.dc });
  return { ...spec, slides: spec.slides?.map(flip), leaps: spec.leaps?.map((l) => ({ ...flip(l), ...(l.via ? { via: l.via.map(flip) } : {}) })) };
}
interface Pattern {
  /** Per square: leap targets. */
  leaps: Int16Array[];
  /** Per square: jumps that need a piece to jump over, each the squares on the way and then the target. */
  hops: Int16Array[][];
  /** Per square: rays, each a list of squares in order. */
  rays: Int16Array[][];
  /** Per square: like rays, for a move that has to go all the way. Only the last square counts. */
  paths: Int16Array[][];
  /** Per square: ways that go over the first piece on them. */
  overs: Over[][];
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
  /** How it turns, for one that does. */
  faces: Faces | null;
  /** For one on more than one square: how many, and its ways to go and to shoot, by the way it faces. */
  big: Size | null;
  squares: number;
  ways: ByWay<(Going & { startOnly: boolean })[]>;
  aims: { near: ByWay<Array<[number, number]>>; further: ByWay<Array<[number, number]>> } | null;
  /** One list for each way it can face: all eight for a piece that turns, and for any other only the two
   *  that White and Black face. Those two are the same list for one that always goes the same way. */
  patterns: ByWay<Pattern[]>;
  /** Squares hit by a ranged shot, by way and per square. */
  shots: ByWay<Int16Array[]> | null;
  /** The square after the last one it can shoot at, for a piece beside a tower. */
  further: ByWay<Int16Array[]> | null;
  /** hit[way][from*N+to]: 0 no, 1 always, k>=2 along unit direction k-2 if the path is clear. */
  hit: ByWay<Uint8Array>;
  units: Array<[number, number]>;
  /** True when `hit` can't tell the whole story and `special` code must run. */
  slow: boolean;
  /** What it turns into on the far side, for a player-made piece that does. */
  turns: number[] | null;
  /** Its abilities, in the order of `abilitiesOf`. Null for one that isn't used on purpose. */
  powers: (PowerType | null)[];
  /** It has something to count or to use, so its hash says whether it was brought in. */
  gifted: boolean;
  /** Attacks that never rest, by place in `powers`. */
  steady: number[];
  /** Its ways of moving that rest, the soonest back first, and where they are counted. */
  dashes: { use: number; patterns: ByWay<Pattern[]>; twin: ByWay<Pattern[]>; ways: ByWay<(Going & { startOnly: boolean })[]> }[];
  restMask: number;
  /** One of its abilities comes in the same turn as a move. */
  follows: boolean;
  /** What it turns its victims into: a type, or -1 for what they are. Null when it doesn't. */
  bite: number | null;
  /** What it can turn into as it takes: types, and -1 for what it took. */
  grow: number[] | null;
  /** What it leaves when it's taken, or -1. */
  leave: number;
  /** Where, when that's several at once. */
  leaves: ByWay<Int16Array[]> | null;
  team: Team | null;
  /** `sides` has a bit for each place in SIDES. */
  boosts: { gain: string; both: boolean; self: boolean; sides: number }[];
  /** The sides of its armor that breaks, as bits. */
  breaks: number;
  /** What goes when it's taken: 0 nothing, 1 what took it by going there, 2 everything around it. */
  burst: number;
  door: boolean;
  /** Nothing can take it, as a Prism. */
  solid: boolean;
  /** Never moves and has armour in front, as a Barricade. */
  wall: boolean;
  /** It can come into play again, or be turned into. */
  brings: boolean;
  /** Its patterns may overlap. */
  multi: boolean;
  /** One of them goes over the first piece in its way. */
  overs: boolean;
  /** One of the ways of a big piece takes every enemy in it. */
  runs: boolean;
  /** Shares its life with another one: see `sharesLife`. The ways are those of the other one, in a mirror. */
  shares: boolean;
  /** Nothing about it but the squares it hits from where it stands: no facing, no size, no twin, nothing that rests or fires. */
  simple: boolean;
  twin: ByWay<Pattern[]>;
  value: number;
}

/** Who comes along when it moves. */
interface Team { mirror: boolean; all: boolean; near: boolean; ok: boolean[] }

/** One ability on the fast board. */
export interface PowerType {
  kind: number;
  p: Power;
  /** Directions a fire goes, by the way the piece faces, as steps of rows and columns. */
  dirs: ByWay<Array<[number, number]>>;
  min: number;
  max: number;
  /** Squares in reach, per square, and for a big piece once somebody asks. */
  reach: Int16Array[];
  wide: Map<number, Int16Array>;
  /** By type: may this power be used on it, or bring it in? */
  ok: boolean[];
  /** By type: may a throw crush it against the edge of the board? Empty when it never does. */
  hits: boolean[];
  /** The types a summon can bring in. */
  types: number[];
  fresh: number;
  /** For a summon of several at once: the squares they come on, by way and square. */
  ring: ByWay<Int16Array[]> | null;
}

const SPLASH: Array<[number, number]> = [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, -1], [-1, 1], [1, 1], [1, -1]];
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
  /** The same squares in the order the rulebook goes round them, for what a blast hits. */
  readonly splash: Int16Array[] = [];
  /** Whether it matters who fell where. */
  readonly hasNecro: boolean;
  readonly hasPower: boolean;
  /** Whether lost pieces count for something: a power can bring them back. */
  readonly hasReturn: boolean;
  /** Whether a piece in this game ever has to wait for its power, or is frozen or shielded. */
  readonly counts: boolean;
  readonly hasBoost: boolean;
  /** Whether there is armor that breaks. */
  readonly hasBreaks: boolean;
  readonly hasLeave: boolean;
  readonly hasBurst: boolean;
  readonly hasDoor: boolean;
  readonly hasShares: boolean;
  /** Some king, to see whether one would be safe. */
  readonly kingType: number;
  /** Whether a piece in this game is turned by its player, instead of moving. */
  readonly hasTurns: boolean;
  /** By way: left, right, behind, ahead, then the corners, as in the rulebook. */
  readonly around: ByWay<Array<[number, number]>>;
  /** Hash slots for the second and third ability, and for a turn that is half done. */
  readonly MORE: number;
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
  // What this game does differently: see game-rules.ts.
  /** Kings can be taken, so nothing is check. */
  readonly open: boolean;
  readonly lose: boolean;
  readonly mustTake: boolean;
  readonly keep: boolean;
  readonly blast: boolean;
  /** Checks to give, 0 where that doesn't count. */
  readonly checks: number;
  /** Moves in a turn by color, or null where it's always one. */
  readonly turns: [number, number] | null;
  /** By color: 1 for each square it has to get to, and by type who has to. */
  readonly goals: [Uint8Array, Uint8Array] | null;
  readonly runs: boolean[] = [];
  /** By type: whether it keeps its side in the game, and whether it can wait in a hand. */
  readonly stays: boolean[] = [];
  readonly held: boolean[] = [];
  readonly kingless: [boolean, boolean];
  /** What it means to have no move left: 1 a win, -1 a loss, 0 a draw. */
  readonly stuck: number;
  /** Whether anything but the king decides a game. */
  readonly ruled: boolean;
  /** Hash slots for the moves left in a turn, and for the checks given. */
  readonly RULE: number;
  /** Hash slots for the way a piece faces, and for which square of a big one it is. */
  readonly WAY: number;
  readonly PARTS: number;
  readonly BROKEN: number;
  readonly hasBig: boolean;

  constructor(
    readonly rows: number,
    readonly cols: number,
    state: GameState,
  ) {
    this.N = rows * cols;
    const rules = state.rules ?? {};
    this.open = !!rules.open;
    this.lose = !!rules.lose;
    this.mustTake = !!rules.mustTake;
    this.keep = !!rules.keep;
    this.blast = !!rules.blast;
    this.checks = rules.checks ?? 0;
    this.stuck = rules.stuck === "wins" ? 1 : rules.stuck === "loses" ? -1 : 0;
    this.turns = state.left === undefined ? null : [movesPer(rules, "w"), movesPer(rules, "b")];
    this.goals = rules.goal && state.goals ? (["w", "b"] as const).map((c) => {
      const on = new Uint8Array(this.N);
      for (const s of state.goals![c]) on[s.r * cols + s.c] = 1;
      return on;
    }) as [Uint8Array, Uint8Array] : null;
    this.kingless = [!!state.kingless?.w, !!state.kingless?.b];
    this.ruled = !!this.goals || this.checks > 0 || this.lose || this.kingless[0] || this.kingless[1];
    this.wide = SIDEWAYS;
    this.around = WAYS.map((_, way) => aroundWay(way).map((o): [number, number] => [o.dr, o.dc]));
    this.room = this.N > 144 ? 256 : 144;
    this.LOST = 4096 + this.room * 32;
    this.MARKS = this.LOST + 2 * 64 * 12;
    // On boards up to 144 squares this is the slot it has always been.
    this.SECOND = this.N > 144 ? this.MARKS + this.room * 64 : 200;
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
    for (const t of this.types) this.addPowers(t);
    const who = rules.goal?.who;
    for (const { id, def } of this.types) {
      this.stays.push(counts(def));
      this.held.push(canBeHeld(def));
      this.runs.push(who === "any" ? counts(def) : who === "king" ? !!def.royal : id === who);
    }
    const some = (f: (p: PowerType) => boolean) => this.types.some((t) => t.powers.some((p) => p && f(p)));
    this.hasPower = some((p) => p.kind !== K_VOLLEY && p.kind !== K_AGAIN && p.kind !== K_DASH);
    this.hasReturn = some((p) => p.kind === K_PRETURN);
    if (some((p) => !!p.p.fell)) this.hasNecro = true;
    this.counts = some((p) => !!this.turns || p.fresh !== 0 || !!p.p.times || p.p.every !== 1 || p.p.when === "before" || p.kind === K_PFREEZE || p.kind === K_PSHIELD);
    for (const t of this.types) t.simple = !t.big && !t.shares && !t.slow && !t.def.faces && !t.steady.length && !t.dashes.length && t.special !== S_SHADOW && t.special !== S_TWIN;
    this.hasBreaks = this.types.some((t) => t.breaks > 0);
    // A gate lets its own side by, and that takes a closer look.
    if (this.types.some((t) => t.door)) for (const t of this.types) t.simple = false;
    this.hasBoost = this.types.some((t) => t.boosts.length > 0);
    if (this.hasBoost) for (const t of this.types) if (t.shots && !t.big) t.further = this.byWay(t, (way) => this.shotsFor(t.def, way, true)!);
    this.hasLeave = this.types.some((t) => t.leave >= 0);
    this.hasBurst = this.blast || this.types.some((t) => t.burst > 0);
    this.hasDoor = this.types.some((t) => t.door);
    this.hasShares = this.types.some((t) => t.shares);
    this.kingType = Math.max(0, this.types.findIndex((t) => t.royal));
    this.hasBig = this.types.some((t) => t.big);
    this.hasTurns = this.types.some((t) => t.faces?.how === "turn" && !t.faces.after);
    for (let s = 0; s < this.N; s++) { this.adj8.push(this.offsets(s, KING8)); this.splash.push(this.offsets(s, SPLASH)); }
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
    this.MORE = this.MARKS + this.room * 64 + (this.N > 144 ? this.room : 0);
    this.RULE = this.MORE + (this.types.some((t) => t.powers.length > 1 || t.follows) ? this.room * 69 : 0);
    this.WAY = this.RULE + 32;
    this.PARTS = this.WAY + (this.types.some((t) => t.faces) ? this.room * 9 : 0);
    this.BROKEN = this.PARTS + (this.hasBig ? this.room * 16 : 0);
    const misc = this.BROKEN + (this.hasBreaks ? this.room : 0);
    this.mA = new Int32Array(misc);
    this.mB = new Int32Array(misc);
    for (let i = 0; i < misc; i++) {
      this.mA[i] = rnd();
      this.mB[i] = rnd();
    }
  }

  /** Works something out for every way a piece can face. For one that doesn't turn that's two, or one that
   *  goes for both when `same` is set. */
  private byWay<T>(t: PieceType, make: (way: number) => T, same = false): ByWay<T> {
    const out: T[] = [];
    if (t.faces) for (let way = 0; way < 8; way++) out[way] = make(way);
    else {
      out[HOME[0]] = make(HOME[0]);
      out[HOME[1]] = same ? out[HOME[0]] : make(HOME[1]);
    }
    return out;
  }

  private addPowers(t: PieceType): void {
    const registry = Object.fromEntries(this.types.map((x) => [x.id, x.def]));
    if (t.special !== S_NONE) return;
    const turns = turnsInto(t.def, registry);
    if (turns.length) t.turns = turns.map((id) => this.typeIndex.get(id)!);
    const list = abilitiesOf(t.def);
    t.powers = list.map((p, i) => this.powerOf(t, p, i));
    t.gifted = list.length > 0;
    t.steady = list.flatMap((p, i) => (isSteady(p) ? [i] : []));
    t.follows = list.some((p) => p.when) || !!t.faces?.after;
    for (const { p, i } of dashesOf(t.def)) {
      t.dashes.push({ use: i, patterns: t.big ? [] : this.byWay(t, (way) => this.ways(p.options!, t.def, way), !t.def.facesForward), twin: t.shares ? this.byWay(t, (way) => this.ways(p.options!, t.def, way, true), !t.def.facesForward) : [], ways: t.big ? this.byWay(t, (way) => this.goings(p.options!, t.def, way)) : [] });
      t.restMask |= GONE << SLOT[i];
    }
    if (t.dashes.length) t.multi = true;
    if (t.dashes.some((d) => d.patterns.some((list) => list.some((x) => x.overs.some((o) => o.length > 0))))) t.overs = true;
    const type = (id: PieceId) => (this.types[this.typeIndex.get(id) ?? -1]?.brings ? this.typeIndex.get(id)! : -1);
    const bite = traitOf(t.def, "bite"), grow = traitOf(t.def, "grow"), leave = traitOf(t.def, "leave");
    if (bite) {
      const id = powerPieces(t.def, bite)?.[0];
      // One that names a piece that can't come into play does nothing.
      t.bite = id === undefined ? -1 : type(id) >= 0 ? type(id) : null;
    }
    if (grow) t.grow = [...new Set(powerPieces(t.def, grow)!)].flatMap((id) => (id === TOOK ? [-1] : type(id) >= 0 && id !== t.id ? [type(id)] : []));
    if (leave && !t.royal) t.leave = type(powerPieces(t.def, leave)![0]);
    if (leave?.each) t.leaves = this.ringOf(t, leave);
    const team = list.find((p) => p.does === "along" || p.does === "mirror");
    if (team && !t.shares) t.team = { mirror: team.does === "mirror", all: !!team.all, near: !!team.near, ok: this.teammates(t, team) };
    t.boosts = list.filter((p) => p.does === "boost" && !p.breaks && (hasSides(p.gain) || p.gain === "far")).map((p) => ({ gain: p.gain!, both: p.whose === "both", self: p.whose === "self", sides: sidesOf(p).reduce((x, s) => x | (1 << SIDES.indexOf(s)), 0) }));
    t.breaks = t.royal ? 0 : list.filter((p) => p.breaks).flatMap((p) => [...sidesOf(p)]).reduce((x, s) => x | (1 << SIDES.indexOf(s)), 0);
    t.burst = { one: 1, line: 0, ring: 0, blast: 2 }[traitOf(t.def, "burst")?.hits ?? "line"];
    t.door = !!traitOf(t.def, "door");
  }

  private teammates(t: PieceType, p: Power): boolean[] {
    const named = powerPieces(t.def, p);
    return this.types.map((x) => canTeam(x.def) && (!named || named.includes(x.id)));
  }

  /** The squares around each square that several pieces at once come on. */
  private ringOf(t: PieceType, p: Power): ByWay<Int16Array[]> {
    return this.byWay(t, (way) => {
      const list = aroundPlaces(p.dir)!.map((k) => this.around[way][k]);
      return Array.from({ length: this.N }, (_, s) => this.offsets(s, list));
    });
  }

  private powerOf(t: PieceType, power: Power, i: number): PowerType | null {
    if (power.does === "again" || power.does === "dash")
      return { kind: power.does === "dash" ? K_DASH : K_AGAIN, p: power, dirs: [], min: 1, max: 0, reach: [], wide: new Map(), ok: [], hits: [], types: [], fresh: waitBits(freshOf(power), i), ring: null };
    if (!isAction(power)) return null;
    const kind = isSteady(power) ? K_VOLLEY : KIND_NAME.indexOf(POWERS[power.does].kind);
    const named = powerPieces(t.def, power);
    const team = kind === K_TCASTLE || kind === K_TTHROW;
    const ok = team ? this.teammates(t, power) : this.types.map(
      (x) => swapsKing(power, x.def) ||
        (!named || named.includes(x.id)) &&
        (kindBrings(kind) || kind === K_PBECOME ? x.brings && !(kind === K_PBECOME && x === t) : worksOn(power.does, x.def)),
    );
    const reach: Int16Array[] = [];
    if (kind !== K_VOLLEY && kind !== K_PFIRE && !team)
      for (let s = 0; s < this.N; s++) {
        const out: number[] = [];
        for (let q = 0; q < this.N; q++) {
          const dr = ((q / this.cols) | 0) - ((s / this.cols) | 0),
            dc = (q % this.cols) - (s % this.cols);
          if (q !== s && !this.gone[q] && inReach(power, dr, dc)) out.push(q);
        }
        reach.push(Int16Array.from(out));
      }
    const dirs = this.byWay(t, (way) =>
      power.dir === "any" ? [] : fireDirs(power.dir)?.map((k) => this.around[way][k]) ?? [...(power.dir !== "diag" ? ORTH4 : []), ...(power.dir !== "orth" ? DIAG4 : [])],
    );
    return {
      kind,
      p: power,
      dirs,
      min: power.min ?? 1,
      max: power.max ?? 0,
      reach,
      wide: new Map(),
      ok,
      hits: power.crush ? this.types.map((x) => worksOn("take", x.def)) : [],
      types: this.types.flatMap((_, k) => (ok[k] ? [k] : [])),
      fresh: waitBits(freshOf(power), i),
      ring: power.does === "summon" && power.each ? this.ringOf(t, power) : null,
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
      paths: Int16Array[][] = [],
      overs: Over[][] = [];
    const full = Math.max(this.rows, this.cols);
    for (let s = 0; s < this.N; s++) {
      leaps.push(
        this.offsets(
          s,
          (spec.leaps ?? []).filter((l) => !l.over && !l.via).map((l) => [l.dr, l.dc]),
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
          .filter((d) => !d.exact && !d.hop)
          .map((d) => this.ray(s, d.dr, d.dc, d.max && d.max > 0 ? d.max : full))
          .filter((x) => x.length > 0),
      );
      paths.push([
        ...(spec.slides ?? []).flatMap((d) => {
          if (!d.exact || d.hop) return [];
          const path = this.ray(s, d.dr, d.dc, d.max!);
          // Shorter when it leaves the board before it gets there.
          return path.length === d.max ? [path] : [];
        }),
        ...(spec.leaps ?? []).flatMap((l) => {
          if (!l.via) return [];
          const all = [...l.via, l].map((o): [number, number] => [o.dr, o.dc]), path = this.offsets(s, all);
          return path.length === all.length ? [path] : [];
        }),
      ]);
      overs.push(
        (spec.slides ?? []).flatMap((d) => {
          if (!d.hop) return [];
          const sq = this.ray(s, d.dr, d.dc, d.max && d.max > 0 ? d.max : full);
          return (sq.length > 1 || d.hop === "run") && !(d.exact && sq.length < d.max!) ? [{ sq, hop: d.hop, who: !d.whose ? 0 : d.whose === "mine" ? 1 : 2, exact: !!d.exact }] : [];
        }),
      );
    }
    return {
      leaps,
      hops,
      rays,
      paths,
      overs,
      move: true,
      capture: true,
      startOnly: false,
      isOption: false,
      ...o,
    };
  }

  /** The ways a big piece goes: see big.ts. */
  private goings(options: MoveOption[], def: PieceDef, way: number): (Going & { startOnly: boolean })[] {
    return options.flatMap((o) => {
      const { spec, error } = compileOption(o);
      return error ? [] : [{ spec: this.facing(spec, def, way), move: o.kind !== "capture-only", capture: o.kind !== "move-only", startOnly: o.condition === "from-starting-square" }];
    });
  }
  private ways(options: MoveOption[], def: PieceDef, way: number, mirrored = false): Pattern[] {
    const out: Pattern[] = [];
    for (const opt of options) {
      const c = compileOption(opt);
      if (c.error) continue;
      out.push(
        this.pattern(mirrored ? inMirror(this.facing(c.spec, def, way)) : this.facing(c.spec, def, way), {
          move: opt.kind !== "capture-only" || mirrored,
          capture: opt.kind !== "move-only",
          startOnly: opt.condition === "from-starting-square" && !mirrored,
          isOption: true,
        }),
      );
    }
    return out;
  }
  private patternsFor(def: PieceDef, way: number): Pattern[] {
    const face = (spec: MovementSpec) => this.facing(spec, def, way);
    if (def.options && def.options.length > 0) return this.ways(def.options, def, way);
    if (!def.movement && !def.capture) return [];
    const mv = def.movement ?? {};
    return [
      this.pattern(face(mv), { capture: false }),
      this.pattern(face(def.capture ?? mv), { move: false }),
    ];
  }

  private shotsFor(def: PieceDef, way: number, extra = false): Int16Array[] | null {
    if (!def.rangedCapture) return null;
    const all = this.facing(def.rangedCapture.spec, def, way).leaps ?? [],
      leaps = extra ? oneFurther(all) : all;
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

  /** Same as `turnedToFace` in the rulebook: "up" in the piece builder is ahead of it. */
  private facing(spec: MovementSpec, def: PieceDef, way: number): MovementSpec {
    return def.facesForward ? specFacing(spec, way) : spec;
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
      pierces: id === "N" || /trebuchet/i.test(def.name ?? "") || hasGain(def, "pierce"),
      breaksBarricade: !(id === "P" || special === S_PAWN || special === S_ARCHER),
      flips:
        !def.royal &&
        special !== S_PRISM &&
        special !== S_JUGG &&
        special !== S_PORTAL &&
        special !== S_WIZARD &&
        special !== S_NECRO &&
        !sizeOf(def) &&
        !hasGain(def, "prism"),
      faces: facesOf(def) ?? null,
      big: sizeOf(def) ?? null,
      squares: squaresOf(def),
      ways: [],
      aims: null,
      patterns: [],
      shots: null,
      further: null,
      hit: [],
      units: [],
      slow: false,
      turns: null,
      powers: [],
      gifted: false,
      steady: [],
      dashes: [],
      restMask: 0,
      follows: false,
      bite: null,
      grow: null,
      leave: -1,
      leaves: null,
      team: null,
      boosts: [],
      breaks: 0,
      burst: 0,
      door: false,
      solid: special === S_PRISM || def.falls === "never",
      wall: !!def.immobile && def.falls !== "any",
      brings: canBeBrought(def),
      multi: false,
      overs: false,
      shares: sharesLife(def),
      simple: false,
      twin: [],
      runs: [...(def.options ?? []), ...dashesOf(def).flatMap(({ p }) => p.options!)].some((x) => x.steps.some((st) => st.hop === "run")),
      // The search weighs the power by itself, since it can be ready or used up.
      value: Math.round(getPiecePoints(id, def.power || def.abilities ? { ...def, power: undefined, abilities: def.abilities?.filter((p) => !isAction(p) || isSteady(p)) } : def) * 100),
    };
    // Each square of a big piece counts for its share.
    t.value = Math.round(t.value / t.squares);
    this.typeIndex.set(id, this.types.length);
    // A king that is only a piece like any other here.
    if (!t.royal && !t.immobile && t.value <= 0) t.value = 300;
    this.types.push(t);
    if (t.big) {
      if (t.immobile) return;
      t.slow = t.multi = true;
      t.ways = this.byWay(t, (way) => this.goings(def.options ?? [], def, way));
      if (def.rangedCapture) {
        const aims = (extra: boolean) => this.byWay(t, (way) => {
          const all = this.facing(def.rangedCapture!.spec, def, way).leaps ?? [];
          return (extra ? oneFurther(all) : all).map((l): [number, number] => [l.dr, l.dc]);
        });
        t.aims = { near: aims(false), further: aims(true) };
      }
      return;
    }
    const generic = special === S_NONE && !t.immobile;
    t.hit = this.byWay(t, () => new Uint8Array(N * N));
    t.patterns = this.byWay(t, (way) => (generic ? this.patternsFor(def, way) : []), !def.facesForward);
    if (t.shares) t.twin = this.byWay(t, (way) => this.ways(def.options!, def, way, true), !def.facesForward);
    t.overs = t.patterns.some((list) => list.some((p) => p.overs.some((x) => x.length > 0)));
    // A pawn can throw or shoot as well, such as the Snowman.
    if ((generic || special === S_PAWN || special === S_SHIFTER) && def.rangedCapture) t.shots = this.byWay(t, (way) => this.shotsFor(def, way)!, !def.facesForward);
    // Two ways round to the same square are one move.
    const round = def.options?.some((o) => o.steps.length > 1 && o.steps.some((s) => !s.jumps));
    const pats = t.patterns[HOME[0]];
    t.multi = !!pats[0]?.isOption && (pats.length > 1 || !!round);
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
    const put = (way: number, s: number, to: number, v: number) => {
      const h = t.hit[way],
        i = s * N + to;
      if (h[i] === 1 || h[i] === v) return;
      if (v === 1 || h[i] === 0) h[i] = v;
      else {
        t.slow = true;
      }
    };
    const BOTH = HOME;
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
              put(HOME[col], s, to, 1);
            for (const to of t.shots?.[HOME[col]][s] ?? []) put(HOME[col], s, to, 1);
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
            for (const way of t.faces ? WAYS.keys() : def.facesForward ? HOME : [NO_WAY]) {
              const spec = this.facing(plain, def, way),
                sides = way < 0 ? BOTH : [way];
              leap(
                s,
                (spec.leaps ?? []).filter((l) => !l.over && !l.via).map((l) => [l.dr, l.dc]),
                sides,
              );
              if (spec.leaps?.some((l) => l.over || l.via) || spec.slides?.some((d) => d.hop)) t.slow = true;
              for (const d of (spec.slides ?? []).filter((d) => !d.hop))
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
          // Whether it takes there depends on the other one.
          if (t.shares) t.slow = true;
          else if (def.options && def.options.length > 0) {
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
      d.special === "portal" ||
      sizeOf(d)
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
  if (state.pendingActions) return false;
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
    if (everyWay(d).some(o=>o.later||o.steps.some((s,i)=>s.hop==="through"||s.stop||s.take||i<o.steps.length-1&&s.each)) || abilitiesOf(d).some(p=>p.moveIds||p.order||p.count||p.must||p.use||p.hits==="ring")) return false;
    if (d.royal && d.immobile) return false;
    const sp = d.special ? SPECIAL[d.special] : S_NONE;
    if (sp === undefined) return false;
    if (FIXED_ID[sp] && FIXED_ID[sp] !== id) return false;
    if (abilitiesOf(d).length && d.special) return false;
    if ((id === "H" || id === "G" || id === "L" || id === "K" || id === "X") && d.special)
      return false;
  }
  return true;
}

const NOWHERE = new Int16Array(0);
const MAXU = 1 << 15;
/** `half` of a piece that may only turn now. */
const HALF_TURN = 5;

export class Position {
  readonly bd: Int32Array;
  /** What else there is to know about the piece on a square: see FACE. */
  readonly more: Int32Array;
  stm = 0;
  ep = -1;
  pending = -1;
  /** For a player's piece between two steps: 1 when it may go somewhere, otherwise 2 more than the
   *  place of the ability that is waiting. 0 for a King's Hand. */
  half = 0;
  /** Moves the side to move still has in this turn, and the checks given by each side. */
  left = 1;
  readonly given = [0, 0];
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
    this.more = new Int32Array(N);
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
    this.more.fill(0);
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
    this.half = state.pendingHand && state.pendingUse !== undefined ? state.pendingUse + 2 : 0;
    for (let r = 0; r < R.rows; r++)
      for (let c = 0; c < R.cols; c++) {
        const p = state.board[r][c];
        if (!p) continue;
        this.write(
          r * R.cols + c,
          this.mint(codeOf(R.typeIndex.get(p.id)!, p.color === "w" ? 0 : 1) | (p.raisedOnce ? RAISED : 0), waitBits(p.wait ?? 0, 0) | waitBits(p.wait2 ?? 0, 1) | waitBits(p.wait3 ?? 0, 2)) |
            ((p.frozen ?? 0) << FROZEN) |
            ((p.shield ?? 0) << SHIELD),
        );
        if (p.face !== undefined || p.part || p.cracked) this.setMore(r * R.cols + c, this.facingWay(wayOf(p, state.registry[p.id]), p.color === "w" ? 0 : 1) | (p.cracked ? CRACKED : 0) | ((p.part ?? 0) << PART));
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
      if (m.kind === "crack") continue;
      const col = m.piece.color === "w" ? 0 : 1;
      // One that only lost its armor hasn't gone anywhere.
      for (const q of [...(!m.captured && m.cracks?.some((x) => x.square.r === m.to.r && x.square.c === m.to.c) ? [] : [m.to]), ...(m.more ?? []), ...(m.kind === "pair" ? [m.mate!.from, m.mate!.to] : [])]) this.touched[q.r * R.cols + q.c]++;
      if (m.from) {
        this.touched[m.from.r * R.cols + m.from.c]++;
        if (m.piece.id === "R") this.rFrom[col][m.from.r * R.cols + m.from.c]++;
      }
      if (m.piece.id === "K") this.kMoved[col]++;
      if (m.piece.id === "J") this.jMoved[col]++;
    }
    for (let s = 0; s < R.N; s++) {
      const prism = this.bd[s] ? R.types[typeOf(this.bd[s])] : null;
      if (prism?.special === S_PRISM)
        for (const a of R.adj8[s]) {
          const q = this.bd[a];
          if (q && R.types[typeOf(q)].special === S_PRISM) continue;
          if (!this.aura[a]) this.auraList.push(a);
          // One bit for each color that changes sides there.
          this.aura[a] |= prism.def.turnsOnly === "foes" ? 2 >> colorOf(this.bd[s]) : 3;
        }
    }
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    if (this.stm) this.xorMisc(1);
    this.left = state.left ?? 1;
    this.given[0] = state.checks?.w ?? 0;
    this.given[1] = state.checks?.b ?? 0;
    this.xorRules();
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
    return this.pending < 0 ? 0 : this.half ? this.R.MORE + this.R.room * (63 + this.half) + this.pending : this.R.SECOND + this.pending;
  }
  private xorMisc(i: number): void {
    if (i) {
      this.hA ^= this.R.mA[i];
      this.hB ^= this.R.mB[i];
    }
  }
  private xorRules(): void {
    if (this.R.turns) this.xorMisc(this.R.RULE + this.left);
    if (this.R.checks) for (const c of [0, 1]) if (this.given[c]) this.xorMisc(this.R.RULE + 4 + c * 10 + this.given[c]);
  }
  private setRules(left: number, checker = -1): void {
    this.push(13, this.left, this.given[0] | (this.given[1] << 8));
    this.xorRules();
    this.left = left;
    if (checker >= 0) this.given[checker]++;
    this.xorRules();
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
    if (code & HELD) this.xorMisc(this.R.MARKS + s * 64 + 7);
    const marks = (code >> FROZEN) & 63;
    if (marks) this.xorMisc(this.R.MARKS + s * 64 + marks);
    if (code >> SLOT[1]) {
      if (waitIn(code, 1)) this.xorMisc(this.R.MORE + s * 32 + waitIn(code, 1));
      if (waitIn(code, 2)) this.xorMisc(this.R.MORE + (this.R.room + s) * 32 + waitIn(code, 2));
    }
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
  /** A piece as it arrives. One that was brought in never has actions of its own. */
  private fresh(code: number): number {
    let waits = 0;
    for (const p of this.R.types[typeOf(code)].powers) if (p) waits |= p.fresh;
    return this.mint(code, waits);
  }
  private mint(code: number, waits: number): number {
    const T = this.R.types[typeOf(code)];
    return !T.gifted ? code : code | (code & RAISED ? (T.restMask ? HELD | (waits & T.restMask) : waitBits(-1)) : waits);
  }
  /** Only what is counted in turns changes, so lists and sums can stay as they are. */
  private mark(s: number, code: number): void {
    const old = this.bd[s];
    this.push(10, s, old);
    if (old >> WAIT) this.xorWait(s, old);
    this.bd[s] = code;
    if (code >> WAIT) this.xorWait(s, code);
  }
  private setWait(s: number, i: number, wait: number): void {
    for (const q of this.body(s)) this.mark(q, (this.bd[q] & ~(GONE << SLOT[i])) | waitBits(wait, i));
  }
  /** Whether an ability can be used, as far as rests go. */
  private ready(code: number, i: number): boolean {
    const w = waitIn(code, i);
    return !(code & (RAISED | FROZEN_BITS)) && (w === 0 || w === GONE - 1 || w === GONE - 2);
  }

  /** Whether a way that rests is ready, also for a piece that was brought in. */
  private rested(code: number, i: number): boolean {
    const w = waitIn(code, i);
    return w === 0 || w === GONE - 1 || w === GONE - 2;
  }
  /** The piece once it went that way. The turn it's used in is still to be counted. */
  private spent(code: number, i: number): number {
    const w = waitIn(code, i),
      used = usedOf(this.R.types[typeOf(code)].powers[i]!.p, w > GONE - 3 ? w - GONE - 1 : 0);
    return (code & ~(GONE << SLOT[i])) | waitBits(used < 0 ? used : used + 1, i);
  }

  /** Raw board write that keeps lists, hash and sums in step. */
  private write(s: number, code: number): void {
    const R = this.R,
      N = R.N,
      old = this.bd[s];
    if (old) {
      const o = old & CODE,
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
      const o = code & CODE,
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

  /** The way the piece on a square faces. */
  way(s: number, code: number): number {
    const face = this.more[s] & FACE;
    return face ? face - 1 : HOME[code & 1];
  }
  /** `more` for a piece of a color that faces that way. */
  private facingWay(way: number, color: number): number {
    return way === HOME[color] ? 0 : way + 1;
  }
  /** Where a square is from another one: more than 0 is ahead of a piece there that faces that way. */
  private ahead(way: number, from: number, to: number): number {
    const cols = this.R.cols;
    return aheadBy(way, ((to / cols) | 0) - ((from / cols) | 0), (to % cols) - (from % cols));
  }
  private setMore(s: number, more: number): void {
    if (this.more[s]) this.xorMore(s, this.more[s]);
    this.more[s] = more;
    if (more) this.xorMore(s, more);
  }
  private xorMore(s: number, more: number): void {
    if (more & FACE) this.xorMisc(this.R.WAY + s * 9 + (more & FACE));
    if (more & CRACKED) this.xorMisc(this.R.BROKEN + s);
    if (more >> PART) this.xorMisc(this.R.PARTS + s * 16 + (more >> PART));
  }

  // ── Pieces on more than one square: see big.ts.
  private sq(s: number): Square {
    return { r: (s / this.R.cols) | 0, c: s % this.R.cols };
  }
  private on(q: Square): number {
    return q.r * this.R.cols + q.c;
  }
  /** Whether nothing counts this square, because another one of the same piece does. */
  counted(s: number): boolean {
    return ((this.more[s] >> PART) & 3) > 0;
  }
  /** The first square of the piece there. */
  private first(s: number, more = this.more[s]): number {
    return more >> PART ? this.on(firstOf(this.sq(s), more >> PART)) : s;
  }
  /** All squares of the piece there. */
  body(s: number, more = this.more[s]): number[] {
    const part = more >> PART;
    return part ? this.cells(this.first(s, more), part >> 2) : [s];
  }
  private cells(first: number, shape: number): number[] {
    return cellsOf(this.sq(first), shape).map((q) => this.on(q));
  }
  /** What goes with a piece when it's taken: the other half of a pair, or the rest of a big one. */
  private restOf(s: number, code: number): number[] {
    if (this.more[s] >> PART) return this.body(s).filter((q) => q !== s);
    const half = this.R.types[typeOf(code)].special === S_JUGG ? this.partner(s, code & 1) : this.twinOf(s, code);
    return half < 0 ? [] : [half];
  }
  /** The squares beside a big piece that are there, by their place as it sees them. */
  private ring(first: number, shape: number, way: number): number[][] {
    const { rows, cols, gone } = this.R;
    return ringOf(this.sq(first), shape, way).map((list) => list.filter((q) => q.r >= 0 && q.r < rows && q.c >= 0 && q.c < cols && !gone[this.on(q)]).map((q) => this.on(q)));
  }
  private wayIn(more: number, color: number): number {
    return more & FACE ? (more & FACE) - 1 : HOME[color];
  }
  /** Takes a big piece off its squares and puts it on others. */
  private stand(from: number, to: number, way: number, piece: number, size: Size): void {
    const face = this.facingWay(way, piece & 1) | (this.more[from] & CRACKED), shape = shapeOf(size, way);
    for (const q of this.body(from)) this.set(q, 0);
    this.cells(to, shape).forEach((q, i) => this.set(q, piece, face | ((shape * 4 + i) << PART)));
  }
  /** What a big piece takes where it lands, each piece once. */
  private under(from: number, to: number, way: number, size: Size): number[] {
    return this.each(this.cells(to, shapeOf(size, way)), this.bd[from] & 1);
  }
  /** The enemies on these squares, each once and in that order. */
  private each(squares: number[], us: number): number[] {
    const out: number[] = [], skip: number[] = [];
    for (const q of squares) {
      const t = this.bd[q];
      if (!t || (t & 1) === us || skip.includes(q)) continue;
      out.push(q);
      skip.push(q);
      if (this.more[q] >> PART || this.R.types[typeOf(t)].special) skip.push(...this.restOf(q, t));
    }
    return out;
  }
  /** What a move takes where that can be more than one: what a big piece lands on, or what one runs over. */
  private several(m: number): number[] {
    const from = mvFrom(m), to = mvTo(m), kind = mvKind(m), us = this.bd[from] & 1, T = this.R.types[typeOf(this.bd[from])];
    if (kind === K_BIG) return this.under(from, to, mvAux(m) & 7, T.big!);
    if (kind === K_PAIR) return this.each([to, this.mirror(to)], us);
    if (kind === K_BIGRUN) return this.each(ranOver(T.def, this.sq(from), this.more[from] >> (PART + 2), this.way(from, this.bd[from]), this.sq(to), mvAux(m) & 7).map((q) => this.on(q)), us);
    const step = this.unit(from, to), way: number[] = [];
    for (let q = from + step; q !== to + step; q += step) way.push(q);
    return this.each(way, us);
  }
  /** What a big piece has to know about the enemies it runs into. */
  private meets(from: number, T: PieceType): Meets | undefined {
    if (!T.runs) return undefined;
    return {
      who: (r, c) => { const q = this.on({ r, c }); return Math.min(q, ...this.restOf(q, this.bd[q])); },
      stops: (r, c) => this.halts(this.on({ r, c }), from, T),
    };
  }
  /** Whether a shield or armor keeps a piece from going on through the one on `q`. */
  private halts(q: number, from: number, T: PieceType): boolean {
    return this.armoured(q, this.bd[q], from, T) || this.breaksOn(q, from, T);
  }
  /** Goes along a way through every enemy, until something stops it. `at` hears of each square it could stop on:
   *  what it has taken by then, counting that one, and whether that is only what stands there. It returns true to end it. */
  private runs(pt: Pattern, o: Over, from: number, T: PieceType, us: number, at: (q: number, took: number, plain: boolean) => boolean | void): void {
    const { bd, R } = this, gone: number[] = [];
    let took = 0, plain = true;
    for (let i = 0; i < o.sq.length; i++) {
      const q = o.sq[i], t = bd[q], here = !o.exact || i + 1 === o.sq.length;
      if (t && !gone.includes(q)) {
        if (R.hasDoor && this.open(t, us)) continue;
        // Its own barricade, that it can knock down, stops it as well.
        const own = (t & 1) === us;
        if (!pt.capture || !this.couldTake(T, t, us) || ((own || this.halts(q, from, T)) && took)) return;
        took++;
        gone.push(q);
        if (this.more[q] >> PART || R.types[typeOf(t)].special) gone.push(...this.restOf(q, t));
        plain = took === 1;
        if (here && at(q, took, plain)) return;
        if (own || this.halts(q, from, T)) return;
      } else if (here && (took ? pt.capture : pt.move) && at(q, took, took === 0 || (plain && t !== 0))) return;
    }
  }
  private couldTake(T: PieceType, t: number, us: number): boolean {
    const V = this.R.types[typeOf(t)];
    return V.solid ? false : V.wall ? T.breaksBarricade : (t & 1) !== us;
  }
  private look(us: number): (r: number, c: number) => number {
    const { R, bd } = this;
    return (r, c) => {
      if (r < 0 || r >= R.rows || c < 0 || c >= R.cols) return OFF;
      const s = r * R.cols + c, t = bd[s];
      if (!t) return R.gone[s] ? OFF : FREE;
      return R.hasDoor && this.open(t, us) ? GATE : (t & 1) === us || R.types[typeOf(t)].solid ? STOP : FOE;
    };
  }
  /** The ways it can go right now, without those only for its first move once it has had that. */
  private goings(list: (Going & { startOnly: boolean })[], s: number): Going[] {
    return list.some((g) => g.startOnly) && this.body(s).some((q) => this.touched[q]) ? list.filter((g) => !g.startOnly) : list;
  }
  private genBig(s: number, T: PieceType, us: number, out: Int32Array, n: number, loud: boolean, stepsOnly: boolean): number {
    if (this.counted(s) || T.immobile) return n;
    const start = n, way = this.way(s, this.bd[s]), shape = this.more[s] >> (PART + 2), at = this.sq(s), look = this.look(us), { cols } = this.R;
    const go = (list: (Going & { startOnly: boolean })[], tag: number) =>
      goBig(this.goings(list, s), T.def, at, shape, way, look, (r, c, to, takes, ran) => {
        const q = r * cols + c;
        if ((loud && !takes) || (q === s && to === way)) return;
        n = this.add(out, n, start, true, mk(s, q, ran ? K_BIGRUN : K_BIG, to) | tag);
      }, this.meets(s, T));
    go(T.ways[way], 0);
    for (const { use, ways } of T.dashes) if (this.rested(this.bd[s], use)) go(ways[way], (use + 1) << REST);
    // What armor keeps it from.
    let k = start;
    for (let i = start; i < n; i++) if (mvKind(out[i]) === K_BIGRUN || this.under(s, mvTo(out[i]), mvAux(out[i]) & 7, T.big!).every((q) => !this.armoured(q, this.bd[q], s, T))) out[k++] = out[i];
    n = k;
    if (stepsOnly) return this.pastArmor(s, T, us, out, start, n, loud);
    if (T.aims) {
      const royal = (q: number) => this.R.types[typeOf(this.bd[q])].royal;
      for (const [q, extra] of this.aimed(s, T, way, this.boosted(s, "far")))
        if (this.bd[q] && this.canTake(s, T, q, this.bd[q], us) && !this.boosted(q, "shot", this.side(q, s)) && !(extra && royal(q))) out[n++] = mk(s, q, K_SHOOT);
    }
    for (const i of T.steady) n = this.genFire(s, this.bd[s], T, i, out, n);
    return this.pastArmor(s, T, us, out, start, n, loud);
  }
  /** The squares that shots of a big piece reach, and whether that is only with somebody's help. */
  private aimed(s: number, T: PieceType, way: number, further: boolean): Map<number, boolean> {
    const out = new Map<number, boolean>(), first = this.sq(s), shape = this.more[s] >> (PART + 2), body = this.body(s);
    for (const extra of further ? [false, true] : [false])
      for (const [dr, dc] of (extra ? T.aims!.further : T.aims!.near)[way])
        for (const b of body) {
          const q = this.shift(b, dr, dc), straight = !dr || !dc || Math.abs(dr) === Math.abs(dc);
          if (q >= 0 && !out.has(q) && !(straight && !goesOut(first, shape, this.sq(b), dr, dc))) out.set(q, extra);
        }
    return out;
  }
  /** Whether a big piece could take a king on `s`. */
  private bigHits(from: number, s: number, code: number, T: PieceType): boolean {
    if (this.counted(from) || T.immobile) return false;
    const way = this.way(from, code), us = code & 1, shape = this.more[from] >> (PART + 2), first = this.sq(from), { cols } = this.R;
    let hit = false;
    const lands = (list: (Going & { startOnly: boolean })[]) =>
      goBig(this.goings(list, from).filter((g) => g.capture), T.def, first, shape, way, this.look(us), (r, c, to, takes, ran) => {
        if (hit || !takes) return;
        if (ran) {
          hit = ranOver(T.def, first, shape, way, { r, c }, to).some((q) => this.on(q) === s);
          return;
        }
        const at = this.cells(r * cols + c, shapeOf(T.big!, to));
        // A shield under any of it stops all of it.
        hit = at.includes(s) && !at.some((q) => (this.bd[q] & 1) !== us && this.bd[q] & SHIELD_BITS);
      }, this.meets(from, T));
    lands(T.ways[way]);
    if (!hit) for (const d of T.dashes) if (this.rested(code, d.use)) lands(d.ways[way]);
    if (!hit && T.aims) hit = this.aimed(from, T, way, false).has(s);
    if (!hit && T.steady.length) {
      hit = this.body(from).some((b) => {
        const u = this.sq(b), y = ((s / cols) | 0) - u.r, x = (s % cols) - u.c;
        return goesOut(first, shape, u, y, x) && this.fireHits(b, s, code, T);
      });
    }
    return hit;
  }
  /** The squares in reach of an ability. */
  private reachOf(s: number, power: PowerType): Int16Array {
    if (!(this.more[s] >> PART)) return power.reach[s];
    const { R } = this, k = s * 16 + (this.more[s] >> PART);
    let out = power.wide.get(k);
    if (!out) {
      const body = this.body(s), at = body.map((q) => this.sq(q)), list: number[] = [];
      for (let q = 0; q < R.N; q++) if (!R.gone[q] && !body.includes(q) && reaches(power.p, at, (q / R.cols) | 0, q % R.cols)) list.push(q);
      power.wide.set(k, (out = Int16Array.from(list)));
    }
    return out;
  }
  /** Everyone in reach that a freeze or a shield works on right now, in the order of the board. */
  private charmed(s: number, power: PowerType): number[] {
    const { bd } = this, freeze = power.kind === K_PFREEZE, us = bd[s] & 1, side = freeze ? us ^ 1 : us, stop = freeze ? SHIELD_BITS | FROZEN_BITS : SHIELD_BITS;
    const out = [...(freeze ? [] : [s]), ...this.reachOf(s, power)].filter((q) => bd[q] !== 0 && (bd[q] & 1) === side && !(bd[q] & stop) && power.ok[typeOf(bd[q])]);
    return out.sort((a, b) => a - b);
  }
  /** The squares on which several things come at once. */
  private placesOf(s: number, code: number, power: PowerType): ArrayLike<number> {
    const way = this.way(s, code), part = this.more[s] >> PART;
    return part ? aroundPlaces(power.p.dir)!.flatMap((k) => this.ring(s, part >> 2, way)[k]) : power.ring![way][s];
  }
  /** Every line an attack of the piece on `s` follows: a square of its own, and a step. */
  private linesOf(s: number, power: PowerType): Array<[number, number, number]> {
    const dirs = power.dirs[this.way(s, this.bd[s])], part = this.more[s] >> PART;
    if (!part) return dirs.map(([dr, dc]) => [s, dr, dc]);
    const first = this.sq(s), body = this.body(s);
    return dirs.flatMap(([dr, dc]) => body.filter((b) => goesOut(first, part >> 2, this.sq(b), dr, dc)).map((b): [number, number, number] => [b, dr, dc]));
  }
  private dress(s: number, more: number): void {
    this.push(14, s, this.more[s]);
    this.setMore(s, more);
  }

  private push(tag: number, a: number, b: number): void {
    const u = this.u;
    u[this.up++] = tag;
    u[this.up++] = a;
    u[this.up++] = b;
  }
  /** `more` is what the piece brings along: nothing for one that is new, or the same as where it stood. */
  private set(s: number, code: number, more = 0): void {
    if (more || this.more[s]) this.dress(s, more);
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
    this.bump(4, captor * this.R.zCode + (code & CODE), this.pool);
    if (corpseToo && !(code & RAISED)) this.putCorpse(s, code & CODE);
  }

  private mirror(s: number): number {
    const c = s % this.R.cols;
    return s - c + (this.R.cols - 1 - c);
  }

  /** Where the other one stands that shares its life with the piece there, or -1. */
  private lifeTwin(s: number, code: number): number {
    if (!this.R.types[typeOf(code)].shares || code & RAISED) return -1;
    const m = this.mirror(s);
    return m !== s && this.bd[m] !== 0 && (this.bd[m] & (CODE | RAISED)) === (code & CODE) ? m : -1;
  }
  /** Goes for each move that the two of them can make together. */
  private together(s: number, tw: number, T: PieceType, us: number, pats: Pattern[], twin: Pattern[], each: (to: number, land: number) => boolean | void): void {
    if (this.bd[tw] & FROZEN_BITS) return;
    const fresh = !this.touched[s], a = this.genWays(pats, 0, s, T, us, this.pairA, 0, 0, false),
      b = this.genWays(twin.filter((_, i) => fresh || !pats[i].startOnly), 0, tw, T, us, this.pairB, 0, 0, false);
    const lands = new Set<number>();
    for (let i = 0; i < b; i++) lands.add(mvTo(this.pairB[i]));
    for (let i = 0; i < a; i++) {
      const to = mvTo(this.pairA[i]), land = this.mirror(to);
      if (to === land || !lands.has(land)) continue;
      if ([[to, s], [land, tw]].some(([q, from]) => this.bd[q] !== 0 && ((this.bd[q] & 1) === us || this.breaksOn(q, from, T)))) continue;
      if (each(to, land)) return;
    }
  }
  private readonly pairA = new Int32Array(1 << 12);
  private readonly pairB = new Int32Array(1 << 12);
  private genTogether(pats: Pattern[], twin: Pattern[], tag: number, s: number, tw: number, T: PieceType, us: number, out: Int32Array, start: number, n: number, loud: boolean): number {
    const was = n;
    this.together(s, tw, T, us, pats, twin, (to, land) => {
      const far = T.turns !== null && this.R.farSide(to, us);
      if (loud && !this.bd[to] && !this.bd[land] && !far) return;
      for (let i = start; i < was; i++) if (mvKind(out[i]) === K_PAIR && mvTo(out[i]) === to) return;
      for (const aux of far ? T.turns!.map((t) => t + 1) : [0]) n = this.add(out, n, start, true, mk(s, to, K_PAIR, aux) | tag);
    });
    return n;
  }
  /** Whether the two of them reach a king on `s`. A Prism on its own way cancels that, and not on the other's. */
  private pairHits(from: number, s: number, tw: number, code: number, T: PieceType, pats: Pattern[], twin: Pattern[]): boolean {
    const us = code & 1, empty = this.bd[s] === 0;
    let hit = false;
    // Somebody would have to stand there.
    if (empty) this.bd[s] = codeOf(this.R.kingType, us ^ 1);
    this.together(from, tw, T, us, pats, twin, (to, land) => {
      hit = (to === s && !(this.auraList.length && T.flips && !(this.aura[from] & (1 << us)) && this.crosses(from, s, us))) || land === s;
      // One that only moves there doesn't take.
      return hit;
    });
    if (empty) this.bd[s] = 0;
    return hit;
  }

  private twinOf(s: number, code: number): number {
    const sp = this.R.types[typeOf(code)].special;
    if (sp !== S_SHADOW && sp !== S_TWIN) return -1;
    const m = this.mirror(s);
    if (m === s) return -1;
    const t = this.bd[m];
    return t && (t & CODE) === (code & CODE) ? m : -1;
  }

  /** The other half of a Juggernaut. */
  partner(s: number, color: number): number {
    const R = this.R,
      cols = R.cols,
      bd = this.bd;
    const step = R.wide ? cols : 1,
      i = R.wide ? (s / cols) | 0 : s % cols,
      first = s - i * step;
    const o = otherHalf(i, R.wide ? R.N / cols : cols, (n) => {
      const t = bd[first + n * step];
      return t !== 0 && (t & 1) === color && R.types[typeOf(t)].special === S_JUGG;
    });
    return o < 0 ? -1 : first + o * step;
  }

  /** Capture bookkeeping for a victim standing on `s` (board still untouched). */
  private takeVictim(s: number, code: number, killJuggHalf: boolean): void {
    const R = this.R,
      sp = R.types[typeOf(code)].special;
    const necro = R.hasNecro;
    if (necro || R.hasReturn) this.bury(s, code, true);
    if (this.more[s] >> PART) {
      for (const q of this.restOf(s, code)) {
        if (necro && !(code & RAISED)) this.putCorpse(q, code & CODE);
        this.set(q, 0);
      }
    } else if (sp === S_JUGG) {
      const p = this.partner(s, code & 1);
      if (p >= 0) {
        if (necro && !(code & RAISED)) this.putCorpse(p, code & CODE);
        if (killJuggHalf) this.set(p, 0);
      }
    } else if (sp === S_SHADOW || sp === S_TWIN) {
      const p = this.twinOf(s, code);
      if (p >= 0) {
        if (necro) {
          this.bump(4, this.stm * R.zCode + (code & CODE), this.pool);
          if (!(code & RAISED)) this.putCorpse(p, code & CODE);
        }
        this.set(p, 0);
      }
    }
  }

  /** Whether a move takes something from the other side. */
  taking(m: number): boolean {
    const kind = mvKind(m), them = this.stm ^ 1;
    const foe = (code: number) => code !== 0 && (code & 1) === them;
    if (foe(this.victim(m))) return true;
    return (kind === K_SHADOW || kind === K_TWIN) && (foe(this.bd[mvTo(m)]) || foe(this.bd[this.mirror(mvTo(m))]));
  }
  private fallsToo(s: number, fell: number[] | null): void {
    if (s < 0) return;
    const code = this.bd[s];
    fell?.push(s, code, this.more[s]);
    this.bury(s, code, true, (code & 1) ^ 1);
    this.set(s, 0);
  }
  /** What our own pairs take: each square and what stood there. */
  private ranDown(m: number): [number, number][] {
    const kind = mvKind(m), from = mvFrom(m), to = mvTo(m), us = this.stm, out: number[] = [];
    if (kind === K_SHADOW || kind === K_TWIN) out.push(to, this.mirror(to));
    else {
      const p = this.partner(from, us), d = to - from, unit = kind === K_JCHARGE ? (this.R.wide ? 1 : this.R.cols) * (us === 0 ? 1 : -1) : d;
      for (let s = unit; Math.abs(s) <= Math.abs(d); s += unit) out.push(from + s, p + s);
    }
    return [...new Set(out)].filter((q) => this.bd[q] && (this.bd[q] & 1) !== us).map((q) => [q, this.bd[q]]);
  }
  /** What a move adds to the hand of the player who made it: see `handTaken` in the rulebook. */
  private keepTaken(m: number): void {
    const kind = mvKind(m), us = this.stm;
    const give = (code: number) => {
      if (!code || (code & 1) === us || !this.R.held[typeOf(code)]) return;
      const t = typeOf(code), n = this.reserves[us][t];
      this.push(5, us * 64 + t, n);
      this.setReserve(us, t, n + 1);
    };
    if (this.R.hasShares && kind !== K_BITE && kind !== K_JSHIFT && kind !== K_JCHARGE) {
      // Who falls with them because they share one life.
      const hit = kind === K_BIG || kind === K_RUN || kind === K_BIGRUN || kind === K_PAIR ? this.several(m) : kind === K_SHADOW || kind === K_TWIN ? this.ranDown(m).map(([q]) => q)
        : this.victim(m) ? [kind === K_JUMP ? mvTo(m) - this.unit(mvFrom(m), mvTo(m)) : kind === K_EP ? this.epVictim(mvFrom(m), mvTo(m)) : mvTo(m)] : [];
      for (const q of hit) {
        const at = this.lifeTwin(q, this.bd[q]);
        if (at >= 0 && !hit.includes(at)) give(this.bd[at]);
      }
    }
    if (kind === K_SHADOW || kind === K_TWIN) {
      const from = mvFrom(m), to = mvTo(m), p = this.mirror(from), q = this.mirror(to);
      if (to !== p) give(this.bd[to]);
      if (q !== from && q !== to) give(this.bd[q]);
    } else if (kind === K_JCHARGE) {
      // The first one it runs over, whatever the best of them is.
      const from = mvFrom(m), p = this.partner(from, us), unit = (this.R.wide ? 1 : this.R.cols) * (us === 0 ? 1 : -1);
      let first = 0;
      for (let s = unit, end = mvTo(m) - from; !first && Math.abs(s) <= Math.abs(end); s += unit) first = this.bd[from + s] || this.bd[p + s];
      give(first);
    } else if (kind === K_BIG || kind === K_RUN || kind === K_BIGRUN || kind === K_PAIR) for (const q of this.several(m)) give(this.bd[q]);
    else give(this.victim(m));
  }
  /** Deep in the question whether there's any move at all, nobody asks it again. */
  private probing = false;
  private deep = 0;
  private readonly any: Int32Array[] = [];
  private anyMove(): boolean {
    const was = this.probing, buf = (this.any[this.deep] ??= new Int32Array(1 << 14));
    this.probing = true;
    this.deep++;
    let found = false;
    for (let i = 0, n = this.gen(buf); i < n && !found; i++)
      if (this.make(buf[i])) {
        this.unmake();
        found = true;
      }
    this.probing = was;
    this.deep--;
    return found;
  }

  /** Play `m`. Returns false (and undoes it) when it leaves the mover's royal attacked. `last` ends the
   *  turn with it, however many moves were left. */
  make(m: number, last = false): boolean {
    const R = this.R,
      types = R.types,
      bd = this.bd,
      us = this.stm,
      them = us ^ 1;
    const from = m & 255,
      to = (m >> 8) & 255,
      kind = (m >> 16) & 63,
      aux = (m >> 22) & 127,
      rest = mvRest(m);
    const base = this.up;
    this.push(9, this.hA, this.hB);
    this.push(8, this.ep, this.pending | (this.half << 16));
    let check = true,
      flip = true,
      newEp = -1,
      newPending = -1,
      newHalf = 0;
    const piece = kind === K_DROP ? codeOf(aux, us) : rest ? this.spent(bd[from], rest - 1) : bd[from];
    this.mover = piece & CODE;
    const T = types[typeOf(piece)];
    // What it brings along to where it stops: the way it faces, or the way it goes.
    const own = kind === K_DROP ? 0 : this.more[from], way = this.way(from, piece),
      gone = T.faces?.how === "moved" ? this.facingWay(this.wayTo(from, to), us) | (own & CRACKED) : own;
    // What a taken piece leaves behind is worked out once it's gone: its square, its code and the way it stood.
    const fell: number[] = [];
    const falls = (s: number) => fell.push(s, bd[s], this.more[s]);
    // Of a big piece, one square counts for all of it.
    const fall = (s: number) => { if (!this.counted(s)) falls(s); };
    if (this.auraList.length && kind !== K_DROP && T.flips && !(this.aura[from] & (1 << us))) {
      // What the Prism stops isn't check, so it can't take a king either.
      const royal = (s: number) => bd[s] !== 0 && (bd[s] & 1) === them && types[typeOf(bd[s])].royal;
      const hit = kind === K_JUMP ? to - this.unit(from, to) : to;
      const linked = T.special === S_SHADOW || T.special === S_TWIN;
      if (kind === K_RUN && this.several(m).some((q) => royal(q) && this.crosses(from, q, us))) {
        this.undoTo(base);
        return false;
      }
      if ((royal(hit) || (linked && royal(this.mirror(to)))) && this.crosses(from, hit, us)) {
        this.undoTo(base);
        return false;
      }
    }

    const quietly = R.hasShares && (kind === K_SHADOW || kind === K_TWIN || kind === K_JSHIFT || kind === K_JCHARGE) ? this.ranDown(m) : [];
    if (R.keep) this.keepTaken(m);
    // What it's used on only loses its armor, and stays where it was.
    const breaks = this.onlyBreaks(kind, from, to);
    switch (kind) {
      case K_HIT:
        if (rest) for (const q of this.body(from)) this.mark(q, piece);
        this.crack(to);
        break;
      case K_PASS:
        check = false;
        break;
      case K_DROP:
        this.push(5, us * 64 + aux, this.reserves[us][aux]);
        this.setReserve(us, aux, this.reserves[us][aux] - 1);
        this.set(to, piece);
        break;
      case K_DRAGON:
        falls(to);
        this.takeVictim(to, bd[to], true);
        this.set(to, 0);
        break;
      case K_SHOOT:
      case K_PTAKE:
        if (breaks) {
          this.crack(to);
          break;
        }
        falls(to);
        this.takeVictim(to, bd[to], true);
        this.set(to, 0);
        // It turns into something as it takes, and stays where it is.
        if (kind === K_SHOOT && aux) this.set(from, codeOf(aux - 1, us) | (piece & SHIELD_BITS));
        break;
      case K_VOLLEY:
      case K_PFIRE: {
        const [more, cracked] = this.alsoHit(from, to, T.powers[mvUse(m)]!);
        if (!breaks) falls(to);
        for (const q of more) fall(q);
        if (!breaks) {
          this.takeVictim(to, bd[to], true);
          this.set(to, 0);
        }
        for (const q of breaks ? [to, ...cracked] : cracked) this.crack(q);
        for (const q of more) this.bury(q, bd[q], true);
        for (const q of more) this.set(q, 0);
        break;
      }
      case K_BITE:
        this.takeVictim(to, bd[to], true);
        if (rest) this.mark(from, piece);
        this.set(to, this.fresh(codeOf(aux & 63, us) | RAISED));
        break;
      case K_PRETURN: {
        const t = aux & 63, p = T.powers[mvUse(m)]!.p;
        if (p.fell) this.raise(to);
        else {
          const side = p.whose === "foes" || (p.whose === "both" && this.lost[us * 64 + t] <= 0) ? us ^ 1 : us;
          this.push(12, side, t);
          this.addLost(side, t, -1);
          if (R.hasNecro) {
            const code = codeOf(t, side), i = this.pool[(side ^ 1) * R.zCode + code] > 0 ? (side ^ 1) * R.zCode + code : side * R.zCode + code;
            this.push(6, i, 0);
            this.pool[i]--;
          }
        }
        this.set(to, this.fresh(codeOf(t, us) | RAISED));
        break;
      }
      case K_PSUMMON: {
        const power = T.powers[mvUse(m)]!,
          comes = this.fresh(codeOf(aux & 63, us) | (power.p.gifts ? 0 : RAISED));
        if (power.ring) this.putAround(this.placesOf(from, piece, power), comes, to);
        else this.set(to, comes);
        break;
      }
      case K_PBECOME:
        this.set(from, codeOf(aux & 63, us) | (piece & SHIELD_BITS));
        break;
      case K_TCASTLE: {
        const d = this.unit(from, to);
        let k = from + d;
        while (!bd[k]) k += d;
        const mate = bd[k], its = this.more[k];
        this.set(from, 0);
        this.set(k, 0);
        this.set(to - d, mate, its);
        this.set(to, piece, own);
        break;
      }
      case K_TTHROW: {
        // Pulled, it comes from the first square in that line where something stands.
        const step = this.unit(from, to);
        let at = from + step;
        if (T.powers[mvUse(m)]!.p.pull) while (!bd[at]) at += step;
        const mate = bd[at], its = this.more[at];
        this.set(at, 0);
        this.set(to, mate, its);
        break;
      }
      case K_PSWAP: {
        const q = bd[to], its = this.more[to];
        this.set(to, piece, own);
        this.set(from, q, its);
        break;
      }
      case K_PTELEPORT:
        this.set(from, 0);
        this.set(to, piece, own);
        break;
      case K_PTURN:
        // It goes on facing the same way.
        this.set(to, this.fresh(codeOf(typeOf(bd[to]), us) | RAISED), (types[typeOf(bd[to])].faces ? this.facingWay(this.way(to, bd[to]), us) : 0) | (this.more[to] & CRACKED));
        break;
      case K_PFREEZE:
      case K_PSHIELD: {
        // The turn a shield is given in counts as well.
        const power = T.powers[mvUse(m)]!, bits = kind === K_PFREEZE ? (power.p.turns ?? FROZEN_FOR) << FROZEN : ((power.p.turns ?? SHIELDED_FOR) + 1) << SHIELD;
        for (const s of power.p.all ? this.charmed(from, power) : [to]) this.mark(s, bd[s] | bits);
        break;
      }
      case K_ROTATE:
        if (T.big) this.stand(from, to, aux, piece, T.big);
        else this.dress(from, this.facingWay(aux, us) | (own & CRACKED));
        break;
      case K_PAIR: {
        const all = this.several(m), at = this.mirror(from), land = this.mirror(to), its = rest ? this.spent(bd[at], rest - 1) : bd[at],
          faced = T.faces?.how === "moved" ? this.facingWay(this.wayTo(at, land), us) | (this.more[at] & CRACKED) : this.more[at];
        for (const q of all) falls(q);
        for (const q of all) {
          this.takeVictim(q, bd[q], true);
          this.set(q, 0);
        }
        this.set(from, 0);
        this.set(at, 0);
        if (aux) this.set(to, codeOf((aux & 63) - 1, us) | (piece & SHIELD_BITS));
        else this.set(to, piece, gone);
        if (aux && R.farSide(land, us)) this.set(land, codeOf((aux & 63) - 1, us) | (its & SHIELD_BITS));
        else this.set(land, its, faced);
        break;
      }
      case K_BIGRUN:
      case K_RUN: {
        const all = this.several(m);
        for (const q of all) falls(q);
        for (const q of all) {
          this.takeVictim(q, bd[q], true);
          this.set(q, 0);
        }
        if (kind === K_BIGRUN) this.stand(from, to, aux & 7, piece, T.big!);
        else {
          this.set(from, 0);
          if (aux) this.set(to, codeOf((aux & 63) - 1, us) | (piece & SHIELD_BITS));
          else this.set(to, piece, gone);
        }
        break;
      }
      case K_BIG: {
        const face = aux & 7, hit = this.under(from, to, face, T.big!), shape = own >> (PART + 2);
        const beside = T.team && !(piece & RAISED) ? this.ring(from, shape, way) : null;
        for (const q of hit) falls(q);
        for (const q of hit) {
          this.takeVictim(q, bd[q], true);
          this.set(q, 0);
        }
        this.stand(from, to, face, piece, T.big!);
        if (beside) {
          const next = shapeOf(T.big!, face), by = wentBy(isTrain(T.def), this.sq(from), shape, way, this.sq(to), next, face);
          this.bringMate(from, to, us, way, T.team!, { around: beside, seats: this.ring(to, next, way), dr: by.dr, dc: by.dc });
        }
        break;
      }
      case K_PBLAST: {
        const all = this.blast(from);
        for (const s of all) fall(s);
        for (const s of all) this.bury(s, bd[s], true, (bd[s] & 1) ^ 1);
        for (const s of all) this.set(s, 0);
        break;
      }
      case K_PORTAL: {
        const q = bd[to], its = this.more[to];
        this.set(to, piece & (CODE | SHIELD_BITS));
        this.set(from, q, its);
        break;
      }
      case K_RAISE: {
        const cp = this.corpse[to];
        this.raise(to);
        this.set(to, this.fresh(codeOf(typeOf(cp), us) | RAISED));
        break;
      }
      case K_CASTLE: {
        const d = Math.sign(to - from) * (R.wide ? R.cols : 1);
        let rk = from + d;
        while (!bd[rk]) rk += d;
        const rook = bd[rk] & (CODE | SHIELD_BITS);
        this.set(from, 0);
        this.set(rk, 0);
        this.set(to, piece & CODE);
        this.set(from + d, rook);
        break;
      }
      case K_JCASTLE: {
        const d = Math.sign(to - from) * (R.wide ? R.cols : 1);
        let j = from + d;
        while (!bd[j]) j += d;
        const jg = bd[j] & CODE;
        this.set(from, 0);
        this.set(j, 0);
        this.set(j + d, 0);
        this.set(to, piece & CODE);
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
        const q = bd[p] & CODE;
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
              if (types[typeOf(code)].special === S_JUGG && !(code & RAISED)) {
                const jp = this.partner(sq, code & 1);
                if (jp >= 0) this.putCorpse(jp, code & CODE);
              }
              if (this.more[sq] >> PART && !(code & RAISED)) for (const q of this.restOf(sq, code)) this.putCorpse(q, code & CODE);
              if (tw >= 0) {
                this.bump(4, us * R.zCode + (code & CODE), this.pool);
                if (!(code & RAISED)) this.putCorpse(tw, code & CODE);
              }
            }
        }
        const halves = [[to, cap], [pTo, pCap]].flatMap(([sq, code]) =>
          code && (types[typeOf(code)].special === S_JUGG || this.more[sq] >> PART) ? this.restOf(sq, code) : [],
        );
        this.set(from, 0);
        if (p !== from) this.set(p, 0);
        this.set(to, piece & CODE);
        this.set(pTo, q);
        for (const h of halves) if (h >= 0 && h !== to && h !== pTo) this.set(h, 0);
        // A twin dies with its partner only if it still stands there afterwards.
        if (v1 >= 0 && bd[v1] && (bd[v1] & CODE) === (cap & CODE)) this.set(v1, 0);
        if (v2 >= 0 && bd[v2] && (bd[v2] & CODE) === (pCap & CODE)) this.set(v2, 0);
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
            this.putCorpse(to, first & CODE);
            const tw = this.twinOf(to, first);
            if (tw >= 0) this.putCorpse(tw, first & CODE);
          }
          for (const lane of [from, p])
            for (let s = 1; s <= steps; s++) {
              const q = lane + s * unit;
              if (q === from || q === p || !bd[q]) continue;
              this.bury(q, bd[q], true);
            }
        }
        // All of a big piece goes, whichever of its squares they run over.
        if (R.hasBig)
          for (const lane of [from, p])
            for (let s = 1; s <= steps; s++) if (this.more[lane + s * unit] >> PART) for (const q of this.body(lane + s * unit)) this.set(q, 0);
        this.set(from, 0);
        this.set(p, 0);
        for (let s = 1; s <= steps; s++) {
          if (bd[from + s * unit]) this.set(from + s * unit, 0);
          if (bd[p + s * unit]) this.set(p + s * unit, 0);
        }
        this.set(to, piece & CODE);
        this.set(p + d, piece & CODE);
        break;
      }
      case K_JUMP: {
        const cs = to - this.unit(from, to);
        falls(cs);
        this.takeVictim(cs, bd[cs], true);
        this.set(from, 0);
        this.set(cs, 0);
        if (aux) this.set(to, codeOf((aux & 63) - 1, us) | (piece & SHIELD_BITS));
        else this.set(to, piece, gone);
        break;
      }
      case K_EP: {
        const cs = this.epVictim(from, to);
        falls(cs);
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
          cap !== 0 && (cap & 1) === us && (rest > 0 || (T.patterns[way].length > 0 && T.patterns[way][0].isOption));
        if (cap && !silent) {
          falls(to);
          this.takeVictim(to, cap, true);
        }
        this.set(from, 0);
        if (kind === K_SHAPE || kind === K_PROMO) this.set(to, codeOf(aux & 63, us) | (piece & SHIELD_BITS));
        else this.set(to, piece, gone);
        if (T.team && !(piece & RAISED) && (kind === K_NORMAL || kind === K_PROMO || kind === K_SHAPE)) this.bringMate(from, to, us, way, T.team);
        if (kind === K_DOUBLE) newEp = (from + to) >> 1;
        if (T.hand && kind === K_NORMAL && this.pending < 0) {
          flip = false;
          newPending = to;
          newEp = this.ep;
          if (!T.royal) check = false;
        }
      }
    }

    // Who shares its life with what fell goes as well. A pair of our own and a Juggernaut take without a blast.
    if (R.hasShares) {
      for (let i = 0, n = fell.length; i < n; i += 3) this.fallsToo(this.lifeTwin(fell[i], fell[i + 1]), fell);
      for (const q of quietly) this.fallsToo(this.lifeTwin(q[0], q[1]), null);
    }
    if (R.hasBurst && fell.length) {
      this.burst(fell, kind < K_PTAKE && kind !== K_SHOOT && kind !== K_DRAGON && kind !== K_VOLLEY ? to : -1, to);
      if (newPending === to && !bd[to]) {
        // It went up with what it took, so there is no second step.
        flip = check = true;
        newPending = newEp = -1;
      }
    }
    if (R.hasLeave && fell.length) this.leaveBehind(fell);

    // History-dependent rights. Nobody goes anywhere when armor breaks.
    if (!breaks && kind !== K_HIT) this.bump(2, to, this.touched);
    if (kind !== K_DROP && kind !== K_HIT) this.bump(2, from, this.touched);
    if (kind === K_PAIR) {
      this.bump(2, this.mirror(to), this.touched);
      this.bump(2, this.mirror(from), this.touched);
    }
    if (kind === K_HIT) {
      // Nothing to note.
    } else if (T.id === "K") {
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
      return this.replayHand2(m, last);
    }

    const prism = this.auraList.length > 0;
    this.changed = (kind === K_SHOOT || kind === K_JUMP || kind === K_RUN || kind === K_PAIR) && aux > 0;
    if (T.follows && flip && kind !== K_DROP && kind !== K_PASS) {
      const use = (this.pending < 0 || this.half > 1 ? this.followUp(m, piece, (fell.length > 0 && !breaks) || kind === K_BITE) : 0) || (T.faces?.after ? this.mayTurn(m, piece, T) : 0);
      if (use) {
        flip = false;
        newPending = wentThere(kind) ? to : from;
        newHalf = use;
        newEp = this.ep;
      }
    }
    const more = flip && !last && this.goesOn(them);
    this.finish(kind, from, to, flip && !more, more ? -1 : newEp, newPending, them, base, mvUse(m), newHalf, more);
    if (newHalf) {
      // Leaving it at that is always allowed, unless a Prism then turns a piece against the own king.
      if (!prism) return true;
      if (this.make(mk(newPending, newPending, K_PASS))) {
        this.unmake();
        return true;
      }
      this.unmake();
      return false;
    }
    if (newPending >= 0 ? (prism || !T.royal) && !this.handCanSave() : this.flipped && this.royalAttacked(us)) {
      this.unmake();
      return false;
    }
    return !more || this.hasMore(m);
  }

  /** Whether the turn isn't over yet with this move. Giving check always ends it. */
  private goesOn(them: number): boolean {
    return this.left > 1 && !this.royalAttacked(them);
  }
  /** More moves in this turn, but nothing to do with them: then it's over after all. */
  private hasMore(m: number): boolean {
    if ((this.probing && !this.auraList.length) || this.anyMove()) return true;
    this.unmake();
    return this.make(m, true);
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
  private replayHand2(m: number, last: boolean): boolean {
    const from = m & 255,
      to = (m >> 8) & 255,
      us = this.stm,
      bd = this.bd;
    const base = this.up,
      piece = bd[from];
    this.push(9, this.hA, this.hB);
    this.push(8, this.ep, this.pending | (this.half << 16));
    const cap = bd[to], fell = [to, cap, this.more[to]];
    if (this.R.keep) this.keepTaken(m);
    if (cap) this.takeVictim(to, cap, true);
    this.set(from, 0);
    this.set(to, piece);
    if (cap && this.R.hasShares) this.fallsToo(this.lifeTwin(to, cap), fell);
    if (cap && this.R.hasBurst) this.burst(fell, to, to);
    if (cap && this.R.hasLeave) this.leaveBehind(fell);
    this.bump(2, to, this.touched);
    this.bump(2, from, this.touched);
    const more = !last && this.goesOn(us ^ 1);
    this.finish(K_HAND2, from, to, !more, -1, -1, us ^ 1, base, 0, 0, more);
    if (this.flipped && this.royalAttacked(us)) {
      this.unmake();
      return false;
    }
    return !more || this.hasMore(m);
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
    use = 0,
    newHalf = 0,
    more = false,
  ): void {
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    this.ep = newEp;
    this.pending = newPending;
    const was = this.half;
    this.half = newHalf;
    this.xorMisc(this.miscEp());
    this.xorMisc(this.miscPending());
    this.flipped = false;
    if ((flip || newHalf || more) && this.R.counts) this.countTurn(kind, from, to, them ^ 1, flip, use, was);
    if (this.auraList.length) this.prism(kind, from, to, flip);
    if (flip) {
      this.stm = them;
      this.xorMisc(1);
      const checker = this.R.checks && this.royalAttacked(them) ? them ^ 1 : -1;
      if (this.R.turns || checker >= 0) this.setRules(this.R.turns?.[them] ?? 1, checker);
    } else if (more) this.setRules(this.left - 1);
    this.frames[this.fp++] = flip ? base : base | (1 << 30);
  }

  /** The pieces of `us` wait one turn less once its turn is over, and a used ability starts waiting. */
  private countTurn(kind: number, from: number, to: number, us: number, over: boolean, use: number, was: number): void {
    const l = this.list[us],
      bd = this.bd;
    if (over)
      for (let i = this.count[us] - 1; i >= 0; i--) {
        const code = bd[l[i]];
        if (!(code >> WAIT)) continue;
        let less = (code & FROZEN_BITS ? 1 << FROZEN : 0) + (code & SHIELD_BITS ? 1 << SHIELD : 0);
        for (let k = 0; k < 3; k++) {
          const w = waitIn(code, k);
          if (w > 0 && w < GONE - 2) less += 1 << SLOT[k];
        }
        if (less) this.mark(l[i], code - less);
      }
    if (was > 1 && kind < K_PTAKE && kind !== K_PASS && kind !== K_PROMO && kind !== K_SHAPE && !((kind === K_JUMP || kind === K_RUN || kind === K_PAIR) && this.changed)) {
      const s = kind === K_BITE || kind === K_HIT ? from : to,
        p = bd[s] && (bd[s] & CODE) === this.mover ? this.R.types[typeOf(bd[s])].powers[was - 2] : null;
      if (p?.kind === K_AGAIN && !goesOn(p.p)) {
        const w = waitIn(bd[s], was - 2),
          used = usedOf(p.p, w > GONE - 3 ? w - GONE - 1 : 0) & GONE;
        if (w !== used) this.setWait(s, was - 2, used);
      }
    }
    if (kind === K_ROTATE) return;
    if (kind >= K_PTAKE && kind !== K_PBECOME) {
      // Nothing is left of one that blew up.
      if (kind === K_PBLAST) return;
      const s = kind === K_PSWAP || kind === K_PTELEPORT || kind === K_TCASTLE ? to : from;
      // Something else may stand there, left behind by a piece that went up with it.
      if (!bd[s] || (bd[s] & CODE) !== this.mover) return;
      const w = waitIn(bd[s], use);
      const used = usedOf(this.R.types[typeOf(bd[s])].powers[use]!.p, w > GONE - 3 ? w - GONE - 1 : 0);
      // Used before the move, it rests from the end of this turn on.
      const next = over || used < 0 ? used : used + 1;
      if (waitIn(bd[s], use) !== (next & GONE)) this.setWait(s, use, next);
    } else if (kind === K_DROP || kind === K_PROMO || kind === K_SHAPE || kind === K_PBECOME || kind === K_SHOOT || kind === K_JUMP || kind === K_RUN || kind === K_PAIR) {
      const s = kind === K_SHOOT ? from : to;
      // A shot changes the piece only when it turns into something by it. Then it has nothing yet.
      if (((kind === K_SHOOT || kind === K_JUMP || kind === K_RUN || kind === K_PAIR) && !this.changed) || (!bd[s] && kind !== K_PAIR)) return;
      const renew = (q: number) => {
        const want = this.fresh(bd[q] & (CODE | RAISED | FROZEN_BITS | SHIELD_BITS));
        if (want !== bd[q]) this.mark(q, want);
      };
      if (bd[s]) renew(s);
      const land = this.mirror(to);
      if (kind === K_PAIR && bd[land] && this.R.farSide(land, us)) renew(land);
    }
  }
  private changed = false;
  /** The kind and the side of the piece that moves. */
  private mover = 0;

  /** Which second step a move opens for a player's piece, as in the rulebook: 0 for none, 1 to go
   *  somewhere, or 2 more than the place of an ability. */
  private followUp(m: number, piece: number, took: boolean): number {
    const kind = mvKind(m),
      went = wentThere(kind),
      us = piece & 1;
    if (!went && kind !== K_PFIRE && kind !== K_SHOOT && kind !== K_VOLLEY && kind !== K_BITE) return 0;
    const from = mvFrom(m),
      at = went ? mvTo(m) : from,
      code = this.bd[at];
    if ((code & CODE) !== (piece & CODE) || code & (RAISED | FROZEN_BITS)) return 0;
    const T = this.R.types[typeOf(code)];
    const on = this.pending >= 0 ? this.half - 2 : -1;
    if (on >= 0 && !(took && goesOn(T.powers[on]?.p))) return 0;
    if (went && this.auraList.length && T.flips && !(this.aura[from] & (1 << us)) && !(this.aura[at] & (1 << us)) && this.crosses(from, at, us)) return 0;
    if (on >= 0) return this.genAgain(at, T, us, T.powers[on]!, this.scrap, 0) > 0 ? on + 2 : 0;
    if (kind === K_PFIRE) return T.powers[mvUse(m)]!.p.when === "before" && this.genSteps(at, T, us, this.scrap, 0) > 0 ? 1 : 0;
    for (let i = 0; i < T.powers.length; i++) {
      const p = T.powers[i];
      if (!p?.p.when || !(p.p.when === "take" ? took : p.p.when === "after" && went)) continue;
      if ((p.kind === K_AGAIN ? (this.ready(code, i) ? this.genAgain(at, T, us, p, this.scrap, 0) : 0) : this.genUse(at, code, T, i, this.scrap, 0)) > 0) return i + 2;
    }
    return 0;
  }
  /** For a piece that turns after it moves: HALF_TURN once it has gone where it goes. */
  private mayTurn(m: number, piece: number, T: PieceType): number {
    const kind = mvKind(m), from = mvFrom(m), at = mvTo(m), code = this.bd[at], us = piece & 1;
    if (!wentThere(kind) || (code & CODE) !== (piece & CODE) || code & FROZEN_BITS) return 0;
    return this.auraList.length && T.flips && !(this.aura[from] & (1 << us)) && !(this.aura[at] & (1 << us)) && this.crosses(from, at, us) ? 0 : HALF_TURN;
  }
  private readonly scrap = new Int32Array(1 << 13);

  private wayTo(a: number, b: number): number {
    const cols = this.R.cols;
    return wayBy(((b / cols) | 0) - ((a / cols) | 0), (b % cols) - (a % cols));
  }
  /** One step from a square toward another in a straight or slanted line. */
  private unit(a: number, b: number): number {
    const cols = this.R.cols;
    return Math.sign(((b / cols) | 0) - ((a / cols) | 0)) * cols + Math.sign((b % cols) - (a % cols));
  }

  /** The pieces that come along with one that went `from` one square `to` another: see `matesFor` in the rulebook. */
  private bringMate(from: number, to: number, us: number, way: number, team: Team, big?: { around: number[][]; seats: number[][]; dr: number; dc: number }): void {
    const { R, bd } = this,
      cols = R.cols;
    const comes = (at: number): boolean => {
      const mate = at < 0 || at === to ? 0 : bd[at];
      return !!mate && (mate & 1) === us && !(mate & FROZEN_BITS) && team.ok[typeOf(mate)];
    };
    const room = (code: number, land: number): boolean =>
      land >= 0 && !R.gone[land] && !bd[land] && !(R.farSide(land, us) && this.walks(R.types[typeOf(code)]));
    const goes = (at: number, land: number): boolean => {
      const mate = bd[at], its = this.more[at];
      if (at === land || !room(mate, land)) return false;
      this.set(at, 0);
      this.set(land, mate, its);
      return true;
    };
    if (team.mirror) {
      if (this.mirror(from) !== from && comes(this.mirror(from))) goes(this.mirror(from), this.mirror(to));
      return;
    }
    const dr = big ? big.dr : ((to / cols) | 0) - ((from / cols) | 0),
      dc = big ? big.dc : (to % cols) - (from % cols);
    const around = big ? big.around : R.around[way].map(([r, c]) => [this.shift(from, r, c)]),
      seats = big ? big.seats : R.around[way].map(([r, c]) => [this.shift(to, r, c)]);
    // Who is beside it, and their place around it.
    const place = around.flatMap((list, k) => list.map(() => k)), at = around.flat().map((s) => (comes(s) ? s : -1));
    if (!team.all) {
      for (const s of at) if (s >= 0 && goes(s, this.shift(s, dr, dc))) return;
    } else {
      // They set off together. One that finds no room goes back, and may be in the way of another.
      const code = at.map((s) => (s < 0 ? 0 : bd[s])), its = at.map((s) => (s < 0 ? 0 : this.more[s])), left = at.map((s) => s >= 0);
      at.forEach((s, k) => left[k] && this.set(s, 0));
      for (let again = true; again; ) {
        again = false;
        at.forEach((s, k) => {
          if (!left[k] || room(code[k], this.shift(s, dr, dc))) return;
          left[k] = false;
          again = true;
          this.set(s, code[k], its[k]);
        });
      }
      at.forEach((s, k) => {
        if (!left[k]) return;
        this.set(this.shift(s, dr, dc), code[k], its[k]);
        at[k] = -1;
      });
    }
    if (!team.near) return;
    for (let k = 0; k < at.length; k++) {
      const s = at[k];
      if (s < 0 || seats.some((list) => list.includes(s))) continue;
      if (NEAREST[place[k]].some((n) => seats[n].some((q) => goes(s, q))) && !team.all) return;
    }
  }

  /** What goes with taken pieces that blow up: see `burstBy` in the rulebook. `taker` is where the piece
   *  that took them stands now, or -1 for one that hit from afar. What goes is added to `fell`. */
  private burst(fell: number[], taker: number, to: number): void {
    const { R, bd } = this;
    const gone: number[] = [];
    const add = (s: number) => {
      if (s >= 0 && !gone.includes(s)) gone.push(s);
    };
    for (let i = 0; i < fell.length; i += 3) {
      const code = fell[i + 1],
        how = R.blast ? 2 : code & RAISED ? 0 : R.types[typeOf(code)].burst;
      const part = fell[i + 2] >> PART, first = part ? this.first(fell[i], fell[i + 2]) : 0;
      const near = part ? [...this.cells(first, part >> 2), ...this.ring(first, part >> 2, 0).flat()] : [fell[i], ...R.splash[fell[i]]];
      for (const s of how === 2 ? near : how && taker >= 0 ? [taker] : []) {
        const t = bd[s];
        if (!t || t & SHIELD_BITS) continue;
        const T = R.types[typeOf(t)];
        if ((T.royal && !R.open) || T.solid || (R.blast && T.special === S_PAWN && s !== fell[i] && s !== to)) continue;
        add(s);
        for (const q of this.restOf(s, t)) add(q);
        add(this.lifeTwin(s, t));
      }
    }
    for (const s of gone) if (!this.counted(s)) fell.push(s, bd[s], this.more[s]);
    for (const s of gone) this.bury(s, bd[s], true, (bd[s] & 1) ^ 1);
    for (const s of gone) this.set(s, 0);
  }

  /** The same piece on each of these squares that is free and where it wouldn't be stuck. With `to`, what
   *  comes there has had its first move, as anything has that's put on the board. */
  private putAround(squares: ArrayLike<number>, code: number, to = -1): void {
    const walks = this.walks(this.R.types[typeOf(code)]);
    for (let i = 0; i < squares.length; i++) {
      const q = squares[i];
      if (this.bd[q] || (walks && this.R.farSide(q, code & 1))) continue;
      this.set(q, code);
      if (to >= 0 && q !== to) this.bump(2, q, this.touched);
    }
  }

  /** What the taken pieces leave: on their own square, or else beside it, from behind on. */
  private leaveBehind(fell: number[]): void {
    const { R, bd } = this;
    for (let i = 0; i < fell.length; i += 3) {
      const s = fell[i],
        code = fell[i + 1],
        id = code & RAISED ? -1 : R.types[typeOf(code)].leave;
      if (id < 0) continue;
      const c = code & 1,
        way = this.wayIn(fell[i + 2], c),
        part = fell[i + 2] >> PART,
        a = R.around[way],
        walks = this.walks(R.types[id]),
        { leaves } = R.types[typeOf(code)];
      if (part) {
        // Under a big piece first, or else beside it, in the same order.
        const first = this.first(s, fell[i + 2]), ring = this.ring(first, part >> 2, way), p = traitOf(R.types[typeOf(code)].def, "leave")!, comes = this.fresh(codeOf(id, c) | RAISED);
        if (leaves) this.putAround(aroundPlaces(p.dir)!.flatMap((k) => ring[k]), comes);
        else {
          const q = [this.cells(first, part >> 2), ...[2, 4, 5, 0, 1, 6, 7, 3].map((k) => ring[k])].flat().find((x) => !bd[x] && !(walks && R.farSide(x, c)));
          if (q !== undefined) this.set(q, comes);
        }
        continue;
      }
      if (leaves) {
        this.putAround(leaves[way][s], this.fresh(codeOf(id, c) | RAISED));
        continue;
      }
      for (const o of [null, a[2], a[4], a[5], a[0], a[1], a[6], a[7], a[3]]) {
        const q = o ? this.shift(s, o[0], o[1]) : s;
        if (q < 0 || bd[q] || (walks && R.farSide(q, c))) continue;
        this.set(q, this.fresh(codeOf(id, c) | RAISED));
        break;
      }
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
      // Shots leave the piece where it is.
      kind !== K_DRAGON &&
      kind !== K_SHOOT &&
      kind !== K_BITE &&
      kind !== K_HIT &&
      kind !== K_VOLLEY &&
      kind < K_PTAKE
    ) {
      const mine = 1 << this.stm;
      if (!(aura[from] & mine) && !(aura[to] & mine) && this.crosses(from, to, this.stm)) this.flipAt(to);
    }
    if (!endOfTurn) return;
    for (let i = 0; i < this.auraList.length; i++) {
      const s = this.auraList[i];
      if (this.bd[s] && aura[s] & (1 << (this.bd[s] & 1))) this.flipAt(s);
    }
  }
  private flipAt(s: number): void {
    const p = this.bd[s];
    if (p && this.R.types[typeOf(p)].flips) {
      this.set(s, p ^ 1, (this.R.types[typeOf(p)].faces ? this.facingWay(this.way(s, p), (p & 1) ^ 1) : 0) | (this.more[s] & CRACKED));
      this.flipped = true;
    }
  }
  /** Does the straight line from a to b pass, strictly between them, over a square where a piece of
   *  that color changes sides? */
  private crosses(a: number, b: number, color: number): boolean {
    const cols = this.R.cols;
    const dr = ((b / cols) | 0) - ((a / cols) | 0),
      dc = (b % cols) - (a % cols);
    const aR = Math.abs(dr),
      aC = Math.abs(dc);
    if (!(aR === 0 || aC === 0 || aR === aC)) return false;
    const n = Math.max(aR, aC);
    if (n < 2) return false;
    const step = Math.sign(dr) * cols + Math.sign(dc);
    for (let s = 1; s < n; s++) if (this.aura[a + s * step] & (1 << color)) return true;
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
          this.pending = b < 0 ? -1 : b & 0xffff;
          this.half = b < 0 ? 0 : b >> 16;
          break;
        case 9:
          this.hA = a;
          this.hB = b;
          break;
        case 10:
          this.bd[a] = b;
          break;
        case 14:
          this.more[a] = b;
          break;
        case 11:
          if (canBeBrought(this.R.types[b].def)) this.lost[a * 64 + b]--;
          break;
        case 13:
          this.left = a;
          this.given[0] = b & 255;
          this.given[1] = b >> 8;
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
    this.push(8, this.ep, this.pending | (this.half << 16));
    this.xorMisc(this.miscEp());
    this.ep = -1;
    this.stm ^= 1;
    this.xorMisc(1);
    if (this.R.turns) this.setRules(this.R.turns[this.stm]);
    this.frames[this.fp++] = base;
  }

  private epVictim(from: number, to: number): number {
    const cols = this.R.cols;
    // Tall boards: same row as `from`, column of `to`. Wide: row of `to`, column of `from`.
    return this.R.wide ? to - (to % cols) + (from % cols) : from - (from % cols) + (to % cols);
  }

  // ── Attacks ────────────────────────────────────────────────────────────
  royalAttacked(color: number): boolean {
    return !this.R.open && this.kingHit(color);
  }
  /** The same where kings can be taken and nobody calls it check. */
  kingHit(color: number): boolean {
    const ro = this.royals[color];
    for (let i = 0; i < ro.length; i++) if (this.attacked(ro[i], color ^ 1)) return true;
    return false;
  }

  private alive(c: number): boolean {
    const { stays } = this.R;
    for (let i = 0; i < this.count[c]; i++) if (stays[typeOf(this.bd[this.list[c][i]])]) return true;
    const res = this.reserves[c];
    for (let t = 0; t < res.length; t++) if (res[t] > 0 && stays[t]) return true;
    return false;
  }
  private there(c: number): boolean {
    const on = this.R.goals![c], { runs } = this.R;
    for (let i = 0; i < this.count[c]; i++) {
      const s = this.list[c][i];
      if (on[s] && runs[typeOf(this.bd[s])]) return true;
    }
    return false;
  }
  /** The side that has won already, or -1. In the order of `gameStatus`. */
  winner(): number {
    const { R } = this, now = this.stm, last = now ^ 1;
    if (R.ruled) {
      if (R.goals) {
        if (this.there(last)) return last;
        if (this.there(now)) return now;
      }
      if (R.checks) {
        if (this.given[last] >= R.checks) return last;
        if (this.given[now] >= R.checks) return now;
      }
      if (R.lose) {
        if (!this.alive(last)) return last;
        if (!this.alive(now)) return now;
      } else {
        if (R.kingless[now] && !this.alive(now)) return last;
        if (R.kingless[last] && !this.alive(last)) return now;
      }
    }
    if (!R.kingless[now] && !this.royals[now].length) return last;
    if (!R.kingless[last] && !this.royals[last].length) return now;
    return -1;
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
    if (T.simple) {
      const h = T.hit[HOME[code & 1]][from * R.N + s];
      if (h === 0) return false;
      if (h > 1) {
        const [dr, dc] = T.units[h - 2], step = dr * R.cols + dc;
        let q = from + step;
        while (q !== s && !bd[q]) q += step;
        if (q !== s) return false;
      }
      return !(this.auraList.length && T.flips && !(this.aura[from] & (1 << (code & 1))) && this.crosses(from, s, code & 1));
    }
    if (T.big) return this.bigHits(from, s, code, T);
    if (T.special === S_SHADOW || T.special === S_TWIN) return this.linkHit(from, s, code, T);
    let ok = false;
    const tw = T.shares ? this.lifeTwin(from, code) : -1;
    if (tw >= 0) {
      const w = this.way(from, code);
      if (this.pairHits(from, s, tw, code, T, T.patterns[w], T.twin[w])) return true;
      for (const d of T.dashes) if (this.rested(code, d.use) && this.pairHits(from, s, tw, code, T, d.patterns[w], d.twin[w])) return true;
    }
    const way = this.way(from, code), h = T.hit[way][from * R.N + s];
    if (h !== 0) {
      if (h === 1) ok = true;
      else {
        // A gate lets the plain pieces of its own side go by. Two king steps, fire and magic need it empty.
        const doors = R.hasDoor && T.special === S_NONE && !T.hand;
        const un = T.units[h - 2],
          step = un[0] * R.cols + un[1];
        let q = from + step;
        while (q !== s && (!bd[q] || (doors && this.open(bd[q], code & 1)))) q += step;
        ok = q === s;
      }
    }
    if (!ok && T.slow && tw < 0) ok = this.slowHit(from, s, code, T);
    if (!ok && T.steady.length) ok = this.fireHits(from, s, code, T);
    if (!ok && tw < 0) for (const d of T.dashes) if (this.rested(code, d.use) && this.patternHits(d.patterns[way], from, s, code)) { ok = true; break; }
    if (ok && this.auraList.length && T.flips && !(this.aura[from] & (1 << (code & 1))) && this.crosses(from, s, code & 1))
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
        if (this.patternHits(T.patterns[this.way(from, code)], from, s, code)) return true;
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

  private patternHits(patterns: Pattern[], from: number, s: number, code: number): boolean {
    const { R, bd } = this;
    for (const pt of patterns) {
      if (!pt.capture || (pt.startOnly && this.touched[from])) continue;
      for (const q of pt.leaps[from]) if (q === s) return true;
      for (const hop of pt.hops[from]) if (hop[hop.length - 1] === s && !this.empty(hop)) return true;
      for (const ray of pt.rays[from])
        for (const q of ray) {
          if (q === s) return true;
          if (bd[q] && !(R.hasDoor && this.open(bd[q], code & 1))) break;
        }
      for (const path of pt.paths[from])
        if (path[path.length - 1] === s && this.clear(path, code & 1)) return true;
      for (const o of pt.overs[from]) if (o.hop === "run" ? this.runsAt(pt, o, from, s, code) : this.jumpsAt(o, s, code & 1)) return true;
    }
    return false;
  }

  /** The place in its squares behind the piece it goes over, or 0 when there's none it can go over. */
  private behind(o: Over, us: number): number {
    const { sq } = o;
    for (let i = 0; i < sq.length - 1; i++) {
      const t = this.bd[sq[i]];
      if (this.past(sq[i], us)) continue;
      return o.who && (o.who === 1) !== ((t & 1) === us) ? 0 : i + 1;
    }
    return 0;
  }
  /** Whether one that takes everything in its way gets to `s`, and to where it has to stop. */
  private runsAt(pt: Pattern, o: Over, from: number, s: number, code: number): boolean {
    const i = o.sq.indexOf(s);
    if (i < 0) return false;
    const T = this.R.types[typeOf(code)], us = code & 1;
    let hit = false;
    if (!this.bd[s]) {
      // Somebody would have to stand there.
      if (o.exact) return false;
      this.runs(pt, { ...o, sq: o.sq.subarray(0, i) }, from, T, us, () => {});
    }
    this.runs(pt, o, from, T, us, (q) => { hit = o.exact || q === s; return hit; });
    return hit;
  }
  /** Whether a way over a piece takes on `s`. */
  private jumpsAt(o: Over, s: number, us: number): boolean {
    const { sq } = o;
    let i = this.behind(o, us);
    if (!i) return false;
    if (o.hop === "take") return sq[i - 1] === s && !this.bd[sq[i]] && (!o.exact || i + 1 === sq.length);
    for (; i < sq.length; i++) {
      const open = this.R.hasDoor && this.bd[sq[i]] !== 0 && this.open(this.bd[sq[i]], us);
      if (open && o.hop === "past") continue;
      if (sq[i] === s) return !o.exact || i + 1 === sq.length;
      if (o.hop !== "past" || this.bd[sq[i]]) return false;
    }
    return false;
  }

  /** Whether an attack that never rests reaches a king on `s`. */
  private fireHits(from: number, s: number, code: number, T: PieceType): boolean {
    const cols = this.R.cols,
      dr = ((s / cols) | 0) - ((from / cols) | 0),
      dc = (s % cols) - (from % cols),
      n = Math.max(Math.abs(dr), Math.abs(dc));
    if (!n || (dr && dc && Math.abs(dr) !== Math.abs(dc))) return false;
    const a = Math.sign(dr),
      b = Math.sign(dc);
    const way = this.way(from, code);
    for (const i of T.steady) {
      const p = T.powers[i]!;
      if (n < p.min || (p.max && n > p.max) || !p.dirs[way].some((d) => d[0] === a && d[1] === b)) continue;
      if (!p.p.blocked || p.p.hits === "line") return true;
      let k = 1;
      while (k < n && this.past(from + k * (a * cols + b), code & 1)) k++;
      if (k === n) return true;
    }
    return false;
  }
  /** A gate of this color: its own pieces go past it. */
  private open(t: number, color: number): boolean {
    return (t & 1) === color && this.R.types[typeOf(t)].door;
  }
  private past(s: number, color: number): boolean {
    return !this.bd[s] || (this.R.hasDoor && this.open(this.bd[s], color));
  }

  /** What a fire does to the piece on `s`: 0 nothing, 1 takes it, 2 it's a king. */
  private burns(s: number, from: number, code: number, T: PieceType): number {
    const t = this.bd[s];
    if (!t || (t & 1) === (code & 1) || t & SHIELD_BITS) return 0;
    const V = this.R.types[typeOf(t)];
    if (V.solid || (V.wall && !T.breaksBarricade) || this.armoured(s, t, from, T) || this.boosted(s, "shot", this.side(s, from))) return 0;
    return V.royal ? 2 : 1;
  }
  /** How far a fire of this piece goes right now. */
  private range(from: number, p: PowerType): number {
    return p.max ? p.max + (this.boosted(from, "far") ? 1 : 0) : 32;
  }
  /** What goes besides the piece on `to`: the rest of the line or of the blast, and the other halves of pairs.
   *  Then what only loses its armor. */
  private alsoHit(from: number, to: number, p: PowerType): [number[], number[]] {
    if (p.p.hits === "one") return [[], []];
    const { bd, R } = this,
      code = bd[from],
      T = R.types[typeOf(code)];
    const skip = [to, ...this.restOf(to, bd[to])],
      gone = new Set<number>(), cracked: number[] = [];
    const add = (s: number) => {
      if (skip.includes(s) || this.burns(s, from, code, T) !== 1) return;
      if (this.breaksOn(s, from, T)) {
        if (!cracked.some((q) => this.body(q).includes(s))) cracked.push(s);
        return;
      }
      gone.add(s);
      for (const h of this.restOf(s, bd[s])) if (!skip.includes(h)) gone.add(h);
    };
    if (p.p.hits === "blast") for (const s of R.splash[to]) add(s);
    else {
      const cols = R.cols,
        max = this.range(from, p);
      // A big piece may get there on more than one line. The first one counts.
      const line = this.more[from] >> PART ? this.linesOf(from, p).find(([b, y, x]) => {
        const n = Math.max(Math.abs(((to / cols) | 0) - ((b / cols) | 0)), Math.abs((to % cols) - (b % cols)));
        return b + n * (y * cols + x) === to && ((b / cols) | 0) + n * y === ((to / cols) | 0) && n >= p.min && n <= max && !(R.types[typeOf(bd[to])].royal && p.max && n > p.max);
      }) : undefined;
      const at = line ? line[0] : from,
        dr = line ? line[1] : Math.sign(((to / cols) | 0) - ((from / cols) | 0)),
        dc = line ? line[2] : Math.sign((to % cols) - (from % cols));
      const r = (at / cols) | 0,
        c = at % cols;
      for (let n = p.min; n <= max; n++) {
        const y = r + n * dr,
          x = c + n * dc;
        if (y < 0 || y >= R.rows || x < 0 || x >= cols) break;
        add(y * cols + x);
      }
    }
    return [[...gone].sort((a, b) => a - b), cracked];
  }
  /** Whether a piece stands beside something that strengthens it that way. Never a king. */
  private boosted(s: number, gain: string, sides = 15): boolean {
    const R = this.R;
    if (!R.hasBoost) return false;
    const t = this.bd[s];
    if (!t || R.types[typeOf(t)].royal) return false;
    if (R.types[typeOf(t)].boosts.some((x) => x.self && x.gain === gain && x.sides & sides)) return true;
    const body = this.more[s] >> PART ? this.body(s) : null;
    for (const at of body ?? [s])
      for (const q of R.adj8[at]) {
        const b = this.bd[q];
        if (b && !body?.includes(q) && R.types[typeOf(b)].boosts.some((x) => x.gain === gain && !x.self && x.sides & sides && (x.both || ((b ^ t) & 1) === 0))) return true;
      }
    return false;
  }

  /** Linked pairs: either half may land on `s`. A Prism on the mover's own path cancels it. */
  private linkHit(from: number, s: number, code: number, T: PieceType): boolean {
    const p = this.linkPartner(from, code);
    if (p < 0) return false;
    const pm = this.mirror(s);
    const clear = (to: number) =>
      !(this.auraList.length && !(this.aura[from] & (1 << (code & 1))) && this.crosses(from, to, code & 1));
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
    const part = this.more[from] >> PART, gone = this.body(from);
    const add = (s: number) => {
      if (s >= 0 && !gone.includes(s)) gone.push(s);
    };
    for (const s of part ? this.ring(this.first(from), part >> 2, 0).flat() : this.R.adj8[from]) {
      const t = this.bd[s];
      if (!t || t & SHIELD_BITS) continue;
      const T = this.R.types[typeOf(t)];
      if (T.royal || T.solid) continue;
      add(s);
      for (const q of this.restOf(s, t)) add(q);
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
    return T.solid || T.special === S_JUGG || T.wall || this.stopsFrom(q, color === 0 ? -1 : 1, 0);
  }

  /** The side of the piece on `s` that something on `from` is on, as a bit. */
  private side(s: number, from: number): number {
    const cols = this.R.cols;
    if ((this.more[s] | this.more[from]) >> PART) return 1 << sideBetween(this.body(s).map((q) => this.sq(q)), this.way(s, this.bd[s]), this.body(from).map((q) => this.sq(q)));
    return 1 << sideOf(this.way(s, this.bd[s]), ((from / cols) | 0) - ((s / cols) | 0), (from % cols) - (s % cols));
  }
  /** Whether the armor of the piece on `q` stops something that runs into it from that side, as the
   *  board is when White's pieces go up it. */
  private stopsFrom(q: number, ahead: number, aside: number): boolean {
    if (!(this.R.hasBoost || this.R.hasBreaks) || !this.bd[q]) return false;
    const way = this.way(q, this.bd[q]), side = 1 << (this.R.wide ? sideOf(way, aside, ahead) : sideOf(way, ahead, aside));
    return this.boosted(q, "front", side) || this.unbroken(q, side);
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
    return t && (t & CODE) === (code & CODE) ? m : -1;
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
    if (a && ((a & 1) === us || types[typeOf(a)].solid)) return 0;
    if (b && ((b & 1) === us || types[typeOf(b)].solid)) return 0;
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
  /** The last one that fell on `s` gets up: it isn't lost any more, and nobody lies there. */
  private raise(s: number): void {
    const cp = this.corpse[s], i = ((cp & 1) ^ 1) * this.R.zCode + cp;
    this.push(6, i, 0);
    this.pool[i]--;
    if (this.R.hasReturn && this.lost[(cp & 1) * 64 + typeOf(cp)] > 0) {
      this.push(12, cp & 1, typeOf(cp));
      this.addLost(cp & 1, typeOf(cp), -1);
    }
    this.putCorpse(s, 0);
  }
  private raisable(s: number): boolean {
    const cp = this.corpse[s];
    if (!cp || this.bd[s]) return false;
    const T = this.R.types[typeOf(cp)];
    if (T.special === S_JUGG || T.special === S_PORTAL || T.immobile || T.big) return false;
    return this.pool[((cp & 1) ^ 1) * this.R.zCode + cp] > 0;
  }

  /** A shield, or front armour: Juggernauts and barricades can't be taken from ahead. */
  private armoured(victimSq: number, victim: number, from: number, T: PieceType): boolean {
    if (victim & SHIELD_BITS) return true;
    if (T.pierces) return false;
    const V = this.R.types[typeOf(victim)];
    if ((V.special === S_JUGG || V.wall) && this.side(victimSq, from) === 1) return true;
    return this.R.hasBoost && this.boosted(victimSq, "front", this.side(victimSq, from));
  }

  /** Whether an attack from `from` breaks the armor of the piece on `s` instead of taking it. */
  private breaksOn(s: number, from: number, T: PieceType): boolean {
    return this.R.hasBreaks && !T.pierces && !!this.bd[s] && this.unbroken(s, this.side(s, from));
  }
  /** Whether an ability breaks the armor of the piece it's used on. */
  private onlyBreaks(kind: number, from: number, to: number): boolean {
    return this.R.hasBreaks && (kind === K_PTAKE || kind === K_PFIRE || kind === K_VOLLEY) && this.breaksOn(to, from, this.R.types[typeOf(this.bd[from])]);
  }
  private unbroken(s: number, side: number): boolean {
    const V = this.R.types[typeOf(this.bd[s])];
    return (V.breaks & side) > 0 && !(this.more[s] & CRACKED) && !V.royal;
  }
  /** Breaks the armor of the piece there, on every square of it. */
  private crack(s: number): void {
    for (const q of this.body(s)) this.dress(q, this.more[q] | CRACKED);
  }
  /** An attack that breaks armor leaves the piece where it is: see `pastArmor` in the rulebook. */
  private pastArmor(s: number, T: PieceType, us: number, out: Int32Array, start: number, end: number, loud: boolean): number {
    if (!this.R.hasBreaks || T.pierces) return end;
    let n = start;
    const hits: number[] = [];
    const add = (q: number, rest: number) => {
      if (loud) return;
      const k = hits.findIndex((m) => mvTo(m) === q);
      if (k < 0) hits.push(mk(s, q, K_HIT) | rest);
      else if (!rest) hits[k] = mk(s, q, K_HIT);
    };
    for (let i = start; i < end; i++) {
      const m = out[i], kind = mvKind(m), to = mvTo(m);
      if (kind === K_HIT) { hits.push(m); continue; }
      if (kind === K_BIG) {
        const on = this.under(s, to, mvAux(m) & 7, T.big!).filter((q) => this.breaksOn(q, s, T));
        if (on.length) for (const q of on) add(q, m & REST_BITS);
        else out[n++] = m;
        continue;
      }
      const at = kind === K_JUMP ? to - this.unit(s, to) : to;
      const stops = (kind === K_NORMAL || kind === K_JUMP || kind === K_SHOOT || kind === K_DRAGON || kind === K_PROMO || kind === K_SHAPE || kind === K_HAND2) && this.bd[at] !== 0 && (this.bd[at] & 1) !== us && this.breaksOn(at, s, T);
      if (stops) add(at, m & REST_BITS);
      else out[n++] = m;
    }
    for (const m of hits) out[n++] = m;
    return n;
  }

  /** The squares a big piece stands on after its move. */
  lands(m: number): number[] {
    return this.cells((m >> 8) & 255, shapeOf(this.R.types[typeOf(this.bd[m & 255])].big!, mvAux(m) & 7));
  }
  /** What a move takes besides the best of it, in points. */
  besides(m: number): number {
    const kind = mvKind(m);
    if (kind !== K_BIG && kind !== K_RUN && kind !== K_BIGRUN && kind !== K_PAIR) return 0;
    let sum = 0, best = 0;
    for (const q of this.several(m)) {
      const v = this.value[this.bd[q] & CODE] * this.R.types[typeOf(this.bd[q])].squares;
      sum += v;
      if (v > best) best = v;
    }
    return sum - best;
  }

  /** What `m` takes, as a piece code (0 if nothing). */
  victim(m: number): number {
    const kind = (m >> 16) & 63,
      to = (m >> 8) & 255,
      from = m & 255;
    if (
      kind === K_HIT ||
      kind === K_DROP ||
      kind === K_PORTAL ||
      kind === K_RAISE ||
      kind === K_PASS ||
      kind === K_CASTLE ||
      kind === K_JCASTLE ||
      this.onlyBreaks(kind, from, to) ||
      (kind >= K_PRETURN && kind !== K_PFIRE)
    )
      return 0;
    if (kind === K_EP) return this.bd[this.epVictim(from, to)];
    if (kind === K_JUMP) return this.bd[to - this.unit(from, to)];
    if (kind === K_JSHIFT || kind === K_JCHARGE) return mvAux(m);
    if (kind === K_BIG || kind === K_RUN || kind === K_BIGRUN || kind === K_PAIR) {
      // The best of what it lands on, or runs over.
      let best = 0;
      for (const q of this.several(m)) {
        const t = this.bd[q];
        if (!best || this.R.types[typeOf(t)].royal || (this.value[t & CODE] > this.value[best & CODE] && !this.R.types[typeOf(best)].royal)) best = t;
      }
      return best;
    }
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
      if (this.half) {
        const again = this.half > 1 ? T.powers[this.half - 2] : null;
        n = this.half === 1 ? this.genSteps(s, T, us, out, 0) : again?.kind === K_AGAIN ? this.genAgain(s, T, us, again, out, 0) : this.genUse(s, code, T, this.half - 2, out, 0);
        if (T.faces?.after && this.half > 1) n = this.genTurns(s, code, T, out, n);
        out[n++] = mk(s, s, K_PASS);
        return n;
      }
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
    if (R.hasTurns && !onlyLoud)
      for (let i = 0; i < this.count[us]; i++) {
        const s = l[i],
          code = this.bd[s],
          T = R.types[typeOf(code)];
        if (T.faces && !T.faces.after) n = this.genTurns(s, code, T, out, n);
      }
    if (!onlyLoud) n = this.genDrops(out, n);
    return R.mustTake && !onlyLoud ? this.onlyTaking(out, n) : n;
  }
  /** The ways the piece on `s` can be turned. */
  private genTurns(s: number, code: number, T: PieceType, out: Int32Array, n: number): number {
    if (T.faces!.how !== "turn" || code & FROZEN_BITS) return n;
    if (T.big) {
      if (this.counted(s)) return n;
      const way = this.way(s, code), look = this.look(code & 1), free = (r: number, c: number) => look(r, c) === FREE, start = n;
      for (const q of this.body(s))
        for (const x of swings(T.def, this.sq(q), this.more[q] >> PART, turnsTo(T.faces!, way, T.big !== "square"), free, way)) n = this.add(out, n, start, true, mk(s, this.on(x.first), K_ROTATE, x.way));
      return n;
    }
    for (const way of turnsTo(T.faces!, this.way(s, code))) out[n++] = mk(s, s, K_ROTATE, way);
    return n;
  }
  /** Where taking is forced, only that is left once there's a legal way to do it. */
  private onlyTaking(out: Int32Array, n: number): number {
    const was = this.probing;
    let k = 0, forced = false;
    this.probing = true;
    for (let i = 0; i < n && !forced; i++)
      if (this.taking(out[i]) && this.make(out[i])) {
        this.unmake();
        forced = true;
      }
    this.probing = was;
    if (!forced) return n;
    for (let i = 0; i < n; i++) if (this.taking(out[i])) out[k++] = out[i];
    return k;
  }

  private genPowers(out: Int32Array, n: number): number {
    const R = this.R,
      us = this.stm,
      l = this.list[us];
    for (let i = 0; i < this.count[us]; i++) {
      const s = l[i],
        code = this.bd[s],
        T = R.types[typeOf(code)];
      if (T.big && this.counted(s)) continue;
      for (let k = 0; k < T.powers.length; k++) {
        const p = T.powers[k];
        if (p && p.kind !== K_VOLLEY && p.kind !== K_DASH && (!p.p.when || p.p.when === "before")) n = this.genUse(s, code, T, k, out, n);
      }
    }
    return n;
  }

  /** Everything ability `use` of the piece on `s` could do right now. */
  private genUse(s: number, code: number, T: PieceType, use: number, out: Int32Array, n: number): number {
    const R = this.R,
      us = code & 1,
      bd = this.bd,
      power = T.powers[use];
    if (!power || !this.ready(code, use)) return n;
    const kind = power.kind,
      reach = kind === K_VOLLEY || kind === K_PFIRE ? NOWHERE : this.reachOf(s, power),
      tag = use << 6;
    if (kind === K_VOLLEY || kind === K_PFIRE) return this.genFire(s, code, T, use, out, n);
    if (kind === K_TCASTLE) return this.genTeamCastle(s, T, us, power, tag, out, n);
    if (kind === K_TTHROW) {
      for (const [dr, dc] of KING8) {
        if (power.p.pull) {
          let k = 1,
            at = this.shift(s, dr, dc);
          const q = at;
          while (at >= 0 && !bd[at] && ++k <= power.p.far!) at = this.shift(s, k * dr, k * dc);
          if (k > 1 && k <= power.p.far! && at >= 0 && this.joins(at, us, power) && !(this.walks(R.types[typeOf(bd[at])]) && R.farSide(q, bd[at] & 1)))
            out[n++] = mk(s, q, kind, tag);
          continue;
        }
        const at = this.shift(s, dr, dc);
        if (at < 0 || !this.joins(at, us, power)) continue;
        const stuck = this.walks(R.types[typeOf(bd[at])]),
          its = bd[at] & 1;
        let edge = false;
        for (let k = 1; k <= power.p.far!; k++) {
          const q = this.shift(at, k * dr, k * dc);
          if (power.p.crush && !edge && q < 0) {
            edge = true;
            if (its !== us && power.hits[typeOf(bd[at])] && !(bd[at] & SHIELD_BITS) && !this.armoured(at, bd[at], s, T) && !this.boosted(at, "shot", this.side(at, s))) out[n++] = mk(s, at, K_PTAKE, tag);
          }
          if (q >= 0 && !bd[q] && !(stuck && R.farSide(q, its))) out[n++] = mk(s, q, kind, tag);
        }
      }
      return n;
    }
    if (kind === K_PBLAST) {
      out[n++] = mk(s, s, kind, tag);
      return n;
    }
    if (kind === K_PBECOME) {
      for (const type of power.types) if (!(R.farSide(s, us) && this.walks(R.types[type]))) out[n++] = mk(s, s, kind, type | tag);
      return n;
    }
    if (kind === K_PTELEPORT) {
      const stuck = this.walks(T);
      for (let j = 0; j < reach.length; j++)
        if (!bd[reach[j]] && !(stuck && R.farSide(reach[j], us))) out[n++] = mk(s, reach[j], kind, tag);
      return n;
    }
    if (power.p.all && (kind === K_PFREEZE || kind === K_PSHIELD)) {
      // One move for all of them, to the first.
      const all = this.charmed(s, power);
      if (all.length) out[n++] = mk(s, all[0], kind, tag);
      return n;
    }
    if (!kindBrings(kind)) {
      const side = (kind === K_PSWAP && power.p.whose !== "foes") || kind === K_PSHIELD ? us : us ^ 1,
        both = kind === K_PSWAP && power.p.whose === "both";
      const stop = kind === K_PSWAP ? 0 : kind === K_PFREEZE ? SHIELD_BITS | FROZEN_BITS : SHIELD_BITS;
      if (kind === K_PSHIELD && power.ok[typeOf(code)] && !(code & SHIELD_BITS)) out[n++] = mk(s, s, kind, tag);
      for (let j = 0; j < reach.length; j++) {
        const q = reach[j],
          t = bd[q];
        if (!t || ((t & 1) !== side && !both) || t & stop || !power.ok[typeOf(t)]) continue;
        // Only its own King trades places.
        if (both && (t & 1) !== us && R.types[typeOf(t)].royal) continue;
        if (kind === K_PTAKE && (this.armoured(q, t, s, T) || this.boosted(q, "shot", this.side(q, s)))) continue;
        if (kind === K_PTURN && R.farSide(q, us) && this.walks(R.types[typeOf(t)])) continue;
        if (
          kind === K_PSWAP &&
          ((R.farSide(s, t & 1) && this.walks(R.types[typeOf(t)])) || (R.farSide(q, us) && this.walks(T)))
        )
          continue;
        out[n++] = mk(s, q, kind, tag);
      }
      return n;
    }
    if (power.p.fell) {
      for (let j = 0; j < reach.length; j++) {
        const q = reach[j], cp = this.corpse[q], type = typeOf(cp), whose = power.p.whose;
        if (!cp || bd[q] || !power.ok[type] || (whose !== "both" && ((cp & 1) === us) === (whose === "foes")) || this.pool[((cp & 1) ^ 1) * R.zCode + cp] <= 0) continue;
        if (!(this.walks(R.types[type]) && R.farSide(q, us))) out[n++] = mk(s, q, kind, type | tag);
      }
      return n;
    }
    for (const type of power.types) {
      // A maker can allow more than anyone could look through.
      if (n + reach.length > out.length) return n;
      if (kind === K_PRETURN && (power.p.whose === "foes" || this.lost[us * 64 + type] <= 0) && (!power.p.whose || this.lost[(us ^ 1) * 64 + type] <= 0)) continue;
      const walks = this.walks(R.types[type]),
        squares = power.ring ? this.placesOf(s, code, power) : reach;
      for (let j = 0; j < squares.length; j++) {
        const q = squares[j];
        if (bd[q] || (walks && R.farSide(q, us))) continue;
        out[n++] = mk(s, q, kind, type | tag);
        // All at once: the first free square stands for the others.
        if (power.ring) break;
      }
    }
    return n;
  }

  /** One move for each piece an attack can hit, as in the rulebook. */
  private genFire(s: number, code: number, T: PieceType, use: number, out: Int32Array, n: number): number {
    const R = this.R,
      bd = this.bd,
      us = code & 1,
      power = T.powers[use]!,
      { p, kind } = power,
      steady = kind === K_VOLLEY,
      tag = use << 6;
    if (p.dir === "any") {
      const l = this.list[us ^ 1];
      for (let i = 0; i < this.count[us ^ 1]; i++) if (this.burns(l[i], s, code, T) === 1) out[n++] = mk(s, l[i], kind, tag);
      return n;
    }
    const max = this.range(s, power), big = this.more[s] >> PART > 0, start = n;
    for (const [at, dr, dc] of this.linesOf(s, power)) {
      const r = (at / R.cols) | 0,
        c = at % R.cols;
      for (let k = 1; k <= max; k++) {
        const y = r + k * dr,
          x = c + k * dc;
        if (y < 0 || y >= R.rows || x < 0 || x >= R.cols) break;
        const q = y * R.cols + x;
        if (k >= power.min) {
          const hit = this.burns(q, s, code, T);
          if (hit === 1 || (hit === 2 && steady && !(power.max && k > power.max))) n = this.add(out, n, start, big, mk(s, q, kind, tag));
        }
        if (p.blocked && p.hits !== "line" && !this.past(q, us)) break;
      }
    }
    return n;
  }

  /** A piece of the own side that may go along in a castle or a throw. */
  private joins(s: number, us: number, power: PowerType): boolean {
    const t = this.bd[s];
    const { whose } = power.p;
    return t !== 0 && (whose === "both" || (whose === "foes") !== ((t & 1) === us)) && !(t & FROZEN_BITS) && power.ok[typeOf(t)];
  }
  private genTeamCastle(s: number, T: PieceType, us: number, power: PowerType, tag: number, out: Int32Array, n: number): number {
    const R = this.R,
      bd = this.bd,
      p = power.p,
      far = p.far!;
    if (p.first && this.touched[s]) return n;
    let looked = false;
    for (const [dr, dc] of ORTH4) {
      let k = 1,
        at = this.shift(s, dr, dc);
      while (at >= 0 && !bd[at]) at = this.shift(s, ++k * dr, k * dc);
      if (at < 0 || !this.joins(at, us, power) || (p.beside && k > 1) || (p.first && this.touched[at])) continue;
      let open = true;
      for (let i = k + 1; i <= far && open; i++) {
        const q = this.shift(s, i * dr, i * dc);
        open = q >= 0 && !bd[q];
      }
      if (!open) continue;
      const step = dr * R.cols + dc,
        to = s + far * step;
      if ((this.walks(T) && R.farSide(to, us)) || (this.walks(R.types[typeOf(bd[at])]) && R.farSide(to - step, us))) continue;
      if (!p.bold) {
        if (!looked) {
          if (this.attacked(s, us ^ 1)) return n;
          looked = true;
        }
        let safe = true;
        for (let i = 1; i <= far && safe; i++) safe = this.castleSafe(s, s + i * step, us ^ 1);
        if (!safe) continue;
      }
      out[n++] = mk(s, to, K_TCASTLE, tag);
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
      if (res[t] <= 0 || R.types[t].big) continue;
      const behind = R.types[t].id === "X" || R.types[t].def.inFront ? (us === 0 ? -R.cols : R.cols) : 0;
      for (let s = 0; s < R.N; s++) {
        if (bd[s] || R.gone[s]) continue;
        // Where hands fill up as you play, a pawn isn't put down where it would be stuck.
        if (R.keep && R.farSide(s, us) && this.walks(R.types[t])) continue;
        if (behind) {
          const b = s + behind;
          if (b < 0 || b >= R.N || !bd[b] || (bd[b] & 1) !== us) continue;
        }
        out[n++] = mk(0, s, K_DROP, t);
      }
    }
    return n;
  }

  private genPiece(s: number, code: number, T: PieceType, out: Int32Array, n: number, loud: boolean): number {
    const end = this.genAny(s, code, T, out, n, loud);
    return this.R.hasBreaks && T.special !== S_NONE ? this.pastArmor(s, T, code & 1, out, n, end, loud) : end;
  }
  private genAny(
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
    if (T.big) return this.genBig(s, T, us, out, n, loud, false);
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
            if (!canTake(to, t) || types[typeOf(t)].wall) continue;
            if (T.special === S_SHIFTER && !types[typeOf(t)].big) out[n++] = mk(s, to, K_SHAPE, typeOf(t));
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
          if (b >= 0 && bd[b] && canTake(b, bd[b]) && !this.boosted(b, "shot", this.side(b, s))) out[n++] = mk(s, b, K_DRAGON);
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
          if (t.immobile || t.special === S_JUGG || t.big) continue;
          out[n++] = mk(s, q, K_PORTAL);
        }
        return n;
      }
      case S_NECRO: {
        for (const q of R.adj8[s]) {
          const diag = T.hit[HOME[us]][s * R.N + q] === 1;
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
            if ((bd[q] & 1) === us || bd[q] & SHIELD_BITS || V.solid || V.special === S_JUGG || V.wall || this.stopsFrom(q, 0, -sign)) {
              blocked = true;
              break;
            }
            first = bd[q] & CODE;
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
              (!best || this.value[bd[q] & CODE] > this.value[best] || types[typeOf(bd[q])].royal)
            )
              best = bd[q] & CODE;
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
        const hits = (q: number, t: number) => canTake(q, t) && !R.types[typeOf(t)].wall;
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
            if (q >= 0 && bd[q] && hits(q, bd[q]) && !this.boosted(q, "shot", this.side(q, s))) out[n++] = mk(s, q, K_SHOOT);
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
          if (direct && (this.armoured(to, direct, s, T) || this.breaksOn(to, s, T))) return;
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
    if (T.shots) {
      const way = this.way(s, this.bd[s]);
      n = this.shootAt(T.shots[way][s], s, T, us, out, n, false);
      if (T.further && this.boosted(s, "far")) n = this.shootAt(T.further[way][s], s, T, us, out, n, true);
    }
    for (const i of T.steady) n = this.genFire(s, this.bd[s], T, i, out, n);
    return n;
  }
  private shootAt(squares: Int16Array, s: number, T: PieceType, us: number, out: Int32Array, n: number, extra: boolean): number {
    for (const q of squares) {
      const t = this.bd[q];
      if (!t || !this.canTake(s, T, q, t, us) || this.boosted(q, "shot", this.side(q, s))) continue;
      const V = this.R.types[typeOf(t)];
      if ((!T.breaksBarricade && V.wall) || (extra && V.royal)) continue;
      const bite = this.breaksOn(q, s, T) ? -1 : this.bites(T, q, t, us);
      if (bite >= 0) {
        out[n++] = mk(s, q, K_BITE, bite);
        continue;
      }
      const was = n;
      if (T.grow) for (const type of this.grows(T, s, t, us)) out[n++] = mk(s, q, K_SHOOT, type + 1);
      if (n === was) out[n++] = mk(s, q, K_SHOOT);
    }
    return n;
  }
  /** What the victim on `q` turns into instead of being replaced, or -1. */
  private bites(T: PieceType, q: number, t: number, us: number): number {
    if (T.bite === null || (t & 1) === us) return -1;
    const types = this.R.types,
      into = T.bite < 0 ? typeOf(t) : T.bite;
    if (types[typeOf(t)].royal || !types[into].brings || (this.walks(types[into]) && this.R.farSide(q, us))) return -1;
    return into;
  }
  /** What the piece can turn into as it takes `t` and ends up on `at`. */
  private grows(T: PieceType, at: number, t: number, us: number): number[] {
    const types = this.R.types,
      far = this.R.farSide(at, us),
      took = typeOf(t);
    const into = T.grow!.map((x) => (x < 0 ? took : x));
    return into.filter(
      (x, i) =>
        into.indexOf(x) === i && types[x] !== T && types[x].brings && !(x === took && types[x].immobile) && !(far && this.walks(types[x])),
    );
  }

  private genPattern(
    s: number,
    T: PieceType,
    us: number,
    out: Int32Array,
    n: number,
    loud: boolean,
    stepsOnly = false,
  ): number {
    const start = n, way = this.way(s, this.bd[s]);
    const tw = T.shares ? this.lifeTwin(s, this.bd[s]) : -1;
    n = tw < 0 ? this.genWays(T.patterns[way], 0, s, T, us, out, start, n, loud) : this.genTogether(T.patterns[way], T.twin[way], 0, s, tw, T, us, out, start, n, loud);
    for (let k = 0; k < T.dashes.length; k++) {
      const { use, patterns, twin } = T.dashes[k],
        tag = (use + 1) << REST;
      if (this.rested(this.bd[s], use)) n = tw >= 0 ? this.genTogether(patterns[way], twin[way], tag, s, tw, T, us, out, start, n, loud) : this.genWays(patterns[way], tag, s, T, us, out, start, n, loud);
    }
    if (this.R.hasBreaks) n = this.pastArmor(s, T, us, out, start, n, loud);
    if (T.turns || T.bite !== null || T.grow) n = this.become(s, T, us, out, start, n);
    if (stepsOnly) return n;
    n = this.genShots(s, T, us, out, n);
    if (T.hand && this.pending < 0)
      for (let i = 0; i < 8; i++) {
        const a = this.shift(s, KING8[i][0], KING8[i][1]);
        if (a < 0 || this.bd[a]) continue;
        const q = this.shift(a, KING8[i][0], KING8[i][1]);
        if (q < 0) continue;
        const t = this.bd[q];
        if (t ? this.canTake(s, T, q, t, us) : !loud) out[n++] = mk(s, q, K_HAND2);
      }
    if (T.isKing && !loud && us === this.stm && !this.kMoved[us])
      n = this.genCastles(s, us, out, n);
    return this.R.hasBreaks ? this.pastArmor(s, T, us, out, start, n, loud) : n;
  }
  /** Where these ways go, each move with `tag`. What `out` has from `start` on isn't said again. */
  private genWays(pats: Pattern[], tag: number, s: number, T: PieceType, us: number, out: Int32Array, start: number, n: number, loud: boolean): number {
    const bd = this.bd,
      multi = T.multi;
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
          n = this.add(out, n, start, multi, s | (q << 8) | tag);
      }
      const hops = pt.hops[s];
      for (let j = 0; j < hops.length; j++) {
        const hop = hops[j],
          q = hop[hop.length - 1],
          t = bd[q];
        if ((t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud)) && !this.empty(hop))
          n = this.add(out, n, start, multi, s | (q << 8) | tag);
      }
      const rays = pt.rays[s];
      for (let j = 0; j < rays.length; j++) {
        const ray = rays[j];
        for (let i = 0; i < ray.length; i++) {
          const q = ray[i],
            t = bd[q];
          if (t === 0) {
            if (quiet || (far && this.R.farSide(q, us))) n = this.add(out, n, start, multi, s | (q << 8) | tag);
            continue;
          }
          if (this.R.hasDoor && this.open(t, us)) continue;
          if (this.takes(pt, T, s, q, t, us, loud))
            n = this.add(out, n, start, multi, s | (q << 8) | tag);
          break;
        }
      }
      const paths = pt.paths[s];
      for (let j = 0; j < paths.length; j++) {
        const path = paths[j],
          q = path[path.length - 1],
          t = bd[q];
        if (this.R.hasDoor && t && this.open(t, us)) continue;
        if ((t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud)) && this.clear(path, us))
          n = this.add(out, n, start, multi, s | (q << 8) | tag);
      }
    }
    if (T.overs) for (let k = 0; k < pats.length; k++) {
      const pt = pats[k];
      if ((pt.startOnly && this.touched[s]) || (loud && !pt.capture)) continue;
      const quiet = pt.move && !loud, far = loud && pt.move && T.turns !== null;
      for (const o of pt.overs[s]) {
        const { sq, hop } = o;
        if (hop === "run") {
          this.runs(pt, o, s, T, us, (q, took, plain) => {
            if (!took ? !quiet && !(far && this.R.farSide(q, us)) : plain && !this.takes(pt, T, s, q, bd[q], us, loud)) return;
            n = this.add(out, n, start, multi, mk(s, q, plain ? K_NORMAL : K_RUN) | tag);
          });
          continue;
        }
        let i = this.behind(o, us);
        if (!i) continue;
        if (hop === "take") {
          const t = bd[sq[i - 1]];
          if (!bd[sq[i]] && (!o.exact || i + 1 === sq.length) && (t & 1) !== us && this.takes(pt, T, s, sq[i - 1], t, us, loud)) n = this.add(out, n, start, multi, mk(s, sq[i], K_JUMP) | tag);
          continue;
        }
        for (; i < sq.length; i++) {
          const q = sq[i], t = bd[q];
          if (t && this.R.hasDoor && this.open(t, us)) { if (hop === "past") continue; break; }
          if ((!o.exact || i + 1 === sq.length) && (t === 0 ? quiet || (far && this.R.farSide(q, us)) : this.takes(pt, T, s, q, t, us, loud))) n = this.add(out, n, start, multi, s | (q << 8) | tag);
          if (t || hop !== "past") break;
        }
      }
    }
    return n;
  }
  /** What a move does besides going there: a victim turns, or the piece does. */
  private become(s: number, T: PieceType, us: number, out: Int32Array, start: number, n: number): number {
    for (let i = start, end = n; i < end; i++) {
      if (mvKind(out[i]) === K_HIT || mvKind(out[i]) === K_PAIR) continue;
      const to = (out[i] >> 8) & 255,
        over = mvKind(out[i]) === K_JUMP || mvKind(out[i]) === K_RUN,
        rest = out[i] & REST_BITS,
        t = mvKind(out[i]) === K_RUN ? this.bd[this.several(out[i])[0]] : over ? this.victim(out[i]) : this.bd[to],
        took = t !== 0 && (t & 1) !== us;
      if (over) {
        const far = !!T.turns && this.R.farSide(to, us), into = far ? T.turns! : T.grow ? this.grows(T, to, t, us) : [];
        for (let j = 0; j < into.length; j++) {
          const m = mk(s, to, mvKind(out[i]), (into[j] + 1) | (far ? 0 : JUMP_SHAPE)) | rest;
          if (j) out[n++] = m; else out[i] = m;
        }
        continue;
      }
      const bite = took ? this.bites(T, to, t, us) : -1;
      if (bite >= 0) out[i] = mk(s, to, K_BITE, bite) | rest;
      else if (T.turns && this.R.farSide(to, us)) {
        out[i] = mk(s, to, K_PROMO, T.turns[0]) | rest;
        for (let j = 1; j < T.turns.length; j++) out[n++] = mk(s, to, K_PROMO, T.turns[j]) | rest;
      } else if (took && T.grow) {
        const into = this.grows(T, to, t, us);
        if (into.length) out[i] = mk(s, to, K_SHAPE, into[0]) | rest;
        for (let j = 1; j < into.length; j++) out[n++] = mk(s, to, K_SHAPE, into[j]) | rest;
      }
    }
    return n;
  }
  /** Where a player's piece can go in the second half of its turn. */
  private genSteps(s: number, T: PieceType, us: number, out: Int32Array, n: number): number {
    return T.big ? this.genBig(s, T, us, out, n, false, true) : this.genPattern(s, T, us, out, n, false, true);
  }
  /** Where it can go when it goes again: never onto a king, and maybe only where it takes something. */
  private genAgain(s: number, T: PieceType, us: number, p: PowerType, out: Int32Array, n: number): number {
    const end = this.genSteps(s, T, us, out, n);
    for (let i = n; i < end; i++) {
      const v = this.victim(out[i]);
      if (v ? !this.R.types[typeOf(v)].royal && (!p.p.only || (v & 1) !== us) : !p.p.only) out[n++] = out[i];
    }
    return n;
  }
  /** Nothing stands on the squares before the last one, or only gates of its own side. */
  private clear(path: Int16Array, us: number): boolean {
    for (let i = 0; i < path.length - 1; i++) if (!this.past(path[i], us)) return false;
    return true;
  }
  private empty(path: Int16Array): boolean {
    for (let i = 0; i < path.length - 1; i++) if (this.bd[path[i]]) return false;
    return true;
  }
  /** Overlapping patterns can reach the same square twice. */
  private add(out: Int32Array, n: number, start: number, multi: boolean, m: number): number {
    if (multi) for (let i = start; i < n; i++) if ((out[i] & ~REST_BITS) === (m & ~REST_BITS)) return n;
    out[n] = m;
    return n + 1;
  }
  private canTake(s: number, T: PieceType, q: number, t: number, us: number): boolean {
    return (
      (t & 1) !== us && !this.R.types[typeOf(t)].solid && !this.armoured(q, t, s, T)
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
    if (V.solid) return false;
    if (V.wall) {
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
        if (p < 0 || p !== q + d) continue;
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
  const key = coreKey(m, R);
  return legal.find((x) => moveKeyOf(x, R) === key) ?? null;
}

export function moveKeyOf(x: Move, R: Rules): string {
  const on = (q: Square) => q.r * R.cols + q.c, def = x.piece.part ? R.types[R.typeIndex.get(x.piece.id)!].def : undefined;
  // Whichever square of a big piece was tapped, it's the same move.
  const from = x.from && def ? firstOf(x.from, x.piece.part) : x.from, f = from ? on(from) : 0;
  const to = x.cells ? on(x.cells[0]) : def && x.from && on(x.from) === on(x.to) ? f : on(x.to);
  const k = x.cells && (!x.kind || x.kind === "run") ? `${x.kind ?? "goes"}${x.face ?? wayOf(x.piece, def)}` : x.kind === "normal" ? "" : x.kind === "rotate" ? `rotate${x.face}` : (x.kind ?? "");
  const brings = k.startsWith("power") || k === "bite" ? x.resurrectPieceId : "";
  return `${f}>${to}:${k}:${x.promotion ?? ""}:${x.shapeshiftTo ?? ""}:${x.dropPieceId ?? brings ?? ""}:${x.ability || ""}`;
}
export function coreKey(m: number, R: Rules): string {
  const kind = mvKind(m),
    aux = mvAux(m),
    type = R.types[mvType(m) - (kind === K_JUMP || kind === K_RUN || kind === K_PAIR ? 1 : 0)]?.id,
    jump = (kind === K_JUMP || kind === K_RUN || kind === K_PAIR) && aux ? (aux & JUMP_SHAPE ? "shape" : "far") : "";
  const uses = kind >= K_PTAKE || kind === K_VOLLEY;
  return `${mvFrom(m)}>${mvTo(m)}:${kind === K_BIG ? `goes${aux & 7}` : kind === K_BIGRUN ? `run${aux & 7}` : (KIND_NAME[kind] ?? "")}${kind === K_ROTATE ? aux : ""}:${kind === K_PROMO || kind === K_PBECOME || jump === "far" ? type : ""}:${
    kind === K_SHAPE || jump === "shape" ? type : kind === K_SHOOT && aux ? R.types[aux - 1].id : ""
  }:${kind === K_DROP || kind === K_BITE || kindBrings(kind) ? type : ""}:${(uses ? mvUse(m) : mvRest(m) && mvRest(m) - 1) || ""}`;
}
export function colorIndex(c: Color): number {
  return c === "w" ? 0 : 1;
}
