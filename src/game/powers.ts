import { sizeOf } from "./big";
import { SIDES, type Side } from "./facing";
import { compileOption, type MoveOption } from "./customMovement";
import type { Color, GameState, Move, MoveKind, Piece, PieceDef, PieceId, Square } from "./types";

/**
 * Abilities: what a player-made piece can do besides moving. "Power" is the older word for them.
 *
 * Every ability is the same few settings (what it does, when, which pieces, how far, how often), so
 * the piece maker, the Wizard, the rules, the computer and the piece card all read this one file. A
 * piece has up to three. To add an action, add it to POWERS, say in moves.ts what it does to the
 * board, and in ai/core.ts the same on the fast board. To add a reach, add a line to REACHES.
 *
 * There are two sorts. An ACTION is used on purpose, and mostly takes the turn. A TRAIT just
 * happens, such as turning into whatever it takes.
 *
 * No ability touches a King, except an attack that never rests: that one gives check like a move.
 */
export type PowerAction =
  | "take" | "freeze" | "turn" | "blast" | "shield" | "swap" | "teleport" | "return" | "summon"
  | "fire" | "become" | "castle" | "throw";
export type Trait = "grow" | "bite" | "leave" | "along" | "mirror" | "boost" | "door" | "burst" | "again" | "dash";
/** Ways a fire goes that depend on where the other side is. */
export type FireWay = "fwd" | "back" | "side" | "fdiag" | "bdiag";
export type PowerReach = "next" | "near" | "line" | "anywhere";

export interface Power {
  moveIds?: string[];
  order?: number;
  /** Extra actions in this turn, not uses per game. */
  count?: number;
  must?: true;
  /** Again: only with these ways to move, by their ids. Left out: with any it has. */
  use?: string[];
  does: PowerAction | Trait;
  /** Which pieces. Left out means any, and a summon always names them. SELF is the piece itself, and
   *  TOOK the one it just took. */
  pieces?: PieceId[];
  reach: PowerReach;
  /** 0 is once a game. Otherwise once in this many of its owner's turns, and 1 is every turn. */
  every: number;
  /** This many times a game, with no rest in between. 2 or 3, and then `every` doesn't count. */
  times?: number;
  /** Left out: instead of moving. Otherwise in the same turn: as it takes a piece, or before or
   *  after it moves. Then the turn has a second step, and nobody has to use it. */
  when?: "take" | "before" | "after";
  /** Dash: the ways of moving that rest after it goes that way. Those that never rest are in
   *  `PieceDef.options`. */
  options?: MoveOption[];
  /** Summon and leave: one on each of the free squares beside it that `dir` names, all at once. */
  each?: true;
  /** Along: everyone beside it comes, not only the first one that can. Freeze and shield: all of them in
   *  reach at once. */
  all?: true;
  /** Along: one with no room on its own side gets off on the nearest free square beside where it lands. */
  near?: true;
  /** Mirror: it shares one life with another of its kind on the mirrored square. See `sharesLife`. */
  bound?: true;
  /** Fire: which way, from the side of the piece: orth, diag, all, a `FireWay`, or a few directions with
   *  commas between, such as "N,E". "any" is anywhere on the board. */
  dir?: string;
  /** From this many squares away, up to this many. For a fire, no `max` is any distance. For the
   *  others they go with the reach: `max` in place of the 3 of "near", and `min` with any of them. */
  min?: number;
  max?: number;
  /** Fire: one enemy, every enemy in the line, or one enemy and those beside it. A ring is everything within
   *  `max` squares all around, its own side too when `whose` is "both", and it stays alive itself. Burst: only what took
   *  it, or everything around as well. */
  hits?: "one" | "line" | "blast" | "ring";
  /** Fire: a piece in the way stops it. Otherwise it goes over. */
  blocked?: true;
  /** Castle and throw: how many squares. */
  far?: number;
  /** Castle: only a piece right beside it. Otherwise any in line with it, with nothing between. */
  beside?: true;
  /** Castle: only while neither has moved. */
  first?: true;
  /** Castle: also out of danger, and through it. */
  bold?: true;
  /** Swap, throw and boost: pieces of both sides, or only the other side's. A boost for the piece itself
   *  and nobody else is "self". Return: a piece that the other side lost, or that either side did. Left out: your own. */
  whose?: "both" | "foes" | "self";
  /** Return: only on the square where that piece fell, and only the last one that fell there, as with a Necromancer. */
  fell?: true;
  /** Swap: the player's own King can trade places too, as with a Portal. */
  kings?: true;
  /** Throw: the other way round. The first piece in a line, up to so far away, comes right beside it. */
  pull?: true;
  /** Throw, of the other side's pieces: one that reaches the edge of the board before it has gone that far is
   *  crushed there, and taken. Otherwise it only lands where there's room. */
  crush?: true;
  /** Freeze and shield: for this many turns. Left out: 2. */
  turns?: number;
  /** Again: the extra move has to take something. */
  only?: "take";
  /** Summon: what it brings in keeps its own abilities. Without it, nothing that is brought in has any. */
  gifts?: true;
  /** Boost: shoot one square further, can't be shot, or ("front") can't be taken. For the piece itself
   *  also: goes through armor as a Knight does ("pierce"), and a Prism can't turn it ("prism"). */
  gain?: "far" | "shot" | "front" | "pierce" | "prism";
  /** Boost: from which sides it can't be taken or shot, such as "F,R", in the order of SIDES in facing.ts.
   *  Left out: the front for "front", and every side for "shot". */
  sides?: string;
  /** Boost, for the piece itself: the first attack from one of those sides breaks it, and takes nothing. */
  breaks?: true;
}

/** In a list of pieces: a copy of the piece that has the power. */
export const SELF = "self";
/** In a list of pieces: whatever the piece has just taken. */
export const TOOK = "took";
/** How many a piece can have. */
export const MAX_ABILITIES = 3;

interface ActionInfo {
  kind: MoveKind;
  /** In the piece maker. */
  label: string;
  /** On the button beside the piece. */
  button: string;
  /** Beside its name, in a word or two. */
  short: string;
  /** With the pieces it is about, as in "take any piece" or "bring back a Queen". */
  verb: string;
  /** What it does when it names no pieces. */
  any: string;
  /** Said after where it reaches. */
  after?: string;
  /** What else a player should know, on the piece's card. */
  note?: string;
  /** What the board is waiting for once the power is picked, and what it says with nowhere to go. */
  ask: string;
  none: string;
  /** What it is used on: a piece of the other side, one of its own, or an empty square. `around`
   *  is every square beside it at once, `itself` the piece alone, and `way` a square it goes or
   *  throws to with another piece. */
  on: "enemy" | "own" | "empty" | "around" | "itself" | "way";
  /** Puts a piece on an empty square. */
  brings: boolean;
  /** Works on the piece itself as well. */
  self?: boolean;
  starts: Omit<Power, "does">;
}

export const POWERS: Record<PowerAction, ActionInfo> = {
  take: {
    kind: "powerTake",
    label: "Take a piece",
    button: "Take a piece",
    short: "Takes",
    verb: "take",
    any: "any piece",
    note: "A King is safe from that, and so is a piece with the same power.",
    ask: "Tap a piece to take it.",
    none: "There's nothing in reach to take right now.",
    on: "enemy",
    brings: false,
    starts: { reach: "anywhere", every: 0 },
  },
  freeze: {
    kind: "powerFreeze",
    label: "Freeze an enemy",
    button: "Freeze",
    short: "Freezes",
    verb: "freeze",
    any: "any enemy piece",
    note: "A frozen piece can't move, take, give check or use a power for two turns. A King can't be frozen.",
    ask: "Tap a piece to freeze it for two turns.",
    none: "There's nothing in reach to freeze right now.",
    on: "enemy",
    brings: false,
    starts: { reach: "near", every: 5 },
  },
  turn: {
    kind: "powerTurn",
    label: "Turn an enemy to your side",
    button: "Turn a piece",
    short: "Turns pieces",
    verb: "turn",
    any: "any enemy piece",
    after: "to your side",
    note: "A King is safe from that, and so is a piece with the same power. A turned piece has no power of its own.",
    ask: "Tap a piece to turn it to your side.",
    none: "There's nothing in reach to turn right now.",
    on: "enemy",
    brings: false,
    starts: { reach: "next", every: 0 },
  },
  blast: {
    kind: "powerBlast",
    label: "Blow itself up",
    button: "Blow up",
    short: "Blows up",
    verb: "blow itself up",
    any: "",
    note: "Every piece next to it goes too, yours as well. A King always survives, and so does a piece with a shield.",
    ask: "Everything in a ring goes. Tap a ring to blow it up.",
    none: "It can't blow up right now, because your king would be in check.",
    on: "around",
    brings: false,
    self: true,
    starts: { reach: "next", every: 0 },
  },
  shield: {
    kind: "powerShield",
    label: "Shield a piece",
    button: "Shield",
    short: "Shields",
    verb: "shield",
    any: "itself or one of your pieces",
    note: "For two turns, nothing can take a shielded piece, freeze it, turn it or blow it up.",
    ask: "Tap a piece to shield it for two turns.",
    none: "There's nothing in reach to shield right now.",
    on: "own",
    brings: false,
    self: true,
    starts: { reach: "next", every: 5 },
  },
  swap: {
    kind: "powerSwap",
    label: "Swap places with your own piece",
    button: "Swap places",
    short: "Swaps",
    verb: "swap places with",
    any: "any of your pieces",
    ask: "Tap a piece to swap places with it.",
    none: "There's no piece in reach to swap with right now.",
    on: "own",
    brings: false,
    starts: { reach: "anywhere", every: 5 },
  },
  teleport: {
    kind: "powerTeleport",
    label: "Teleport to an empty square",
    button: "Teleport",
    short: "Teleports",
    verb: "teleport",
    any: "to any empty square",
    ask: "Tap a square to teleport there.",
    none: "There's no free square in reach right now.",
    on: "empty",
    brings: false,
    starts: { reach: "anywhere", every: 5 },
  },
  return: {
    kind: "powerReturn",
    label: "Bring back a lost piece",
    button: "Bring one back",
    short: "Brings back",
    verb: "bring back",
    any: "any piece you've lost",
    note: "Each piece comes back only once.",
    ask: "Tap a square to bring a piece back.",
    none: "There's no lost piece to bring back here right now.",
    on: "empty",
    brings: true,
    starts: { reach: "next", every: 0 },
  },
  summon: {
    kind: "powerSummon",
    label: "Summon a new piece",
    button: "Summon",
    short: "Summons",
    verb: "summon",
    any: "a piece",
    ask: "Tap a square to summon a piece there.",
    none: "There's no free square in reach right now.",
    on: "empty",
    brings: true,
    starts: { reach: "next", every: 5, pieces: ["P"] },
  },
  fire: {
    kind: "powerFire",
    label: "Hit from where it stands",
    button: "Attack",
    short: "Attacks",
    verb: "hit",
    any: "an enemy",
    ask: "Tap an enemy to hit it.",
    none: "There's nothing in reach to hit right now.",
    on: "enemy",
    brings: false,
    starts: { reach: "line", every: 3, dir: "orth", min: 1, max: 3, hits: "one" },
  },
  become: {
    kind: "powerBecome",
    label: "Turn into another piece",
    button: "Change",
    short: "Changes",
    verb: "turn into",
    any: "another piece",
    ask: "Tap the piece again to change it.",
    none: "It can't change right now.",
    on: "itself",
    brings: false,
    self: true,
    starts: { reach: "next", every: 1, pieces: ["Q"] },
  },
  castle: {
    kind: "teamCastle",
    label: "Castle",
    button: "Castle",
    short: "Castles",
    verb: "castle with",
    any: "any of your pieces",
    ask: "Tap where it goes. The other piece lands on its other side.",
    none: "It can't castle right now.",
    on: "way",
    brings: false,
    starts: { reach: "line", every: 1, pieces: ["R"], far: 2, first: true },
  },
  throw: {
    kind: "teamThrow",
    label: "Throw",
    button: "Throw",
    short: "Throws",
    verb: "throw",
    any: "any of your pieces",
    ask: "Tap where it lands.",
    none: "There's nobody it can throw or pull right now.",
    on: "way",
    brings: false,
    starts: { reach: "next", every: 3, pieces: ["P"], far: 3 },
  },
};

/** What each trait starts with in the piece maker. */
export const TRAITS: Record<Trait, { label: string; starts: Omit<Power, "does"> }> = {
  grow: { label: "Turns into something when it takes", starts: { reach: "next", every: 1, pieces: [TOOK] } },
  bite: { label: "Turns what it takes", starts: { reach: "next", every: 1, pieces: [SELF] } },
  leave: { label: "Leaves a piece when it's taken", starts: { reach: "next", every: 1, pieces: ["P"] } },
  along: { label: "A piece comes along", starts: { reach: "next", every: 1, pieces: ["P"] } },
  mirror: { label: "A piece mirrors it", starts: { reach: "next", every: 1, pieces: [SELF] } },
  boost: { label: "Strengthens the pieces beside it", starts: { reach: "next", every: 1, gain: "far" } },
  door: { label: "Your own pieces go past it", starts: { reach: "next", every: 1 } },
  burst: { label: "Blows up when it's taken", starts: { reach: "next", every: 1, hits: "blast" } },
  again: { label: "Goes again in the same turn", starts: { reach: "next", every: 1, when: "take", only: "take" } },
  dash: { label: "A move that rests", starts: { reach: "next", every: 3 } },
};
export const isTrait = (does: Power["does"]): does is Trait => does in TRAITS;
/** An ability that is used on purpose. */
export type Action = Power & { does: PowerAction };
export const isAction = (p: Power): p is Action => !isTrait(p.does);

interface ReachInfo {
  label: string;
  /** In a sentence, after the action. */
  words: string;
  test: (dr: number, dc: number) => boolean;
}

const far = (dr: number, dc: number) => Math.max(Math.abs(dr), Math.abs(dc));

export const REACHES: Record<PowerReach, ReachInfo> = {
  next: { label: "Next to it", words: "next to it", test: (dr, dc) => far(dr, dc) === 1 },
  near: { label: "Up to 3 squares away", words: "up to 3 squares away", test: (dr, dc) => far(dr, dc) <= 3 },
  line: {
    label: "In a straight or diagonal line",
    words: "in a straight or diagonal line from it",
    test: (dr, dc) => !dr || !dc || Math.abs(dr) === Math.abs(dc),
  },
  anywhere: { label: "Anywhere on the board", words: "anywhere on the board", test: () => true },
};

/** Whether an ability gets as far as a square this many rows and columns away. */
export function inReach(p: Power, dr: number, dc: number): boolean {
  const n = far(dr, dc);
  return n >= (p.min ?? 1) && (p.reach === "near" && p.max ? n <= p.max : REACHES[p.reach].test(dr, dc));
}
/** The same from a piece that covers these squares: from any of them, and as far off as the nearest one. */
export const reaches = (p: Power, body: Square[], r: number, c: number): boolean =>
  body.some((s) => inReach(p, r - s.r, c - s.c)) && (body.length < 2 || body.every((s) => far(r - s.r, c - s.c) >= (p.min ?? 1)));

/** How often, as offered in the piece maker. The rules take any number up to MAX_EVERY. */
export const EVERY_CHOICES = [0, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20];
export const MAX_EVERY = 29;

export const everyLabel = (every: number) =>
  every === 0 ? "Once a game" : every === 1 ? "Every turn" : `Every ${every} turns`;

/** Whether its maker picks the pieces it works on, and how far it reaches. */
export const picksPieces = (does: PowerAction) => POWERS[does].brings || POWERS[does].on === "enemy" || POWERS[does].on === "own";
export const picksReach = (does: PowerAction) => POWERS[does].on !== "around";

/** How many of its owner's turns a piece stays frozen or shielded. */
export const FROZEN_FOR = 2;
export const SHIELDED_FOR = 2;

/** The most turns something can be set to stay frozen or shielded, and the most squares a throw or a castle goes. */
export const MAX_TURNS = 6;
export const MAX_FAR = 8;

const whole = (n: unknown, from: number, to: number) => Number.isInteger(n) && (n as number) >= from && (n as number) <= to;
/** The furthest a fire can be set to reach. No number at all is any distance. */
export const MAX_RANGE = 15;

/** A power as saved with a piece, or nothing when it isn't one the rules know. */
export function knownPower(p: Power | undefined): Power | undefined {
  if (!p || typeof p !== "object" || !(p.does in POWERS || p.does in TRAITS) || !(p.reach in REACHES)) return undefined;
  if (!whole(p.every, 0, p.when ? MAX_EVERY - 1 : MAX_EVERY) || (p.times !== undefined && !whole(p.times, 2, 3))) return undefined;
  if (p.moveIds !== undefined && (!Array.isArray(p.moveIds) || p.moveIds.length > 10 || p.moveIds.some(x=>typeof x!=="string"))) return undefined;
  if (p.order !== undefined && !whole(p.order, 1, 3)) return undefined;
  if (p.count !== undefined && !whole(p.count, 1, 3)) return undefined;
  if (p.must !== undefined && p.must !== true) return undefined;
  if (p.pieces !== undefined && !(Array.isArray(p.pieces) && p.pieces.length <= 40 && p.pieces.every((x) => typeof x === "string"))) return undefined;
  if (p.when !== undefined && !(p.when in WHENS)) return undefined;
  if ((p.min !== undefined && !whole(p.min, 1, MAX_RANGE)) || (p.max !== undefined && !whole(p.max, p.min ?? 1, MAX_RANGE))) return undefined;
  const names = !!p.pieces?.length;
  switch (p.does) {
    case "dash": return (p.every > 1 || p.every === 0 || !!p.times) && p.every < MAX_EVERY && !p.when && !names && goodWays(p.options) ? p : undefined;
    case "summon": return p.pieces && (!p.each || aroundPlaces(p.dir)) ? p : undefined;
    case "return": return p.whose !== "self" && (p.fell === undefined || p.fell === true) ? p : undefined;
    case "become":
    case "grow": return names && !p.when ? p : undefined;
    case "leave": return names && !p.when && (!p.each || aroundPlaces(p.dir)) ? p : undefined;
    case "castle":
    case "throw": return whole(p.far, 1, MAX_FAR) && !p.when && (p.whose === undefined || (p.does === "throw" && p.whose !== "self")) && (p.crush === undefined || (p.crush === true && p.does === "throw" && !p.pull && !!p.whose)) ? p : undefined;
    case "swap": return p.whose !== "self" && (p.kings === undefined || (p.kings === true && p.whose !== "foes")) ? p : undefined;
    case "freeze":
    case "shield": return (p.all === undefined || p.all === true) && (p.turns === undefined || whole(p.turns, 1, MAX_TURNS)) ? p : undefined;
    case "burst": return ["one", "blast"].includes(p.hits!) && !p.when ? p : undefined;
    case "again": return (p.when === "take" || p.when === "after") && (p.only === undefined || p.only === "take") && (p.use === undefined || (Array.isArray(p.use) && p.use.length > 0 && p.use.length <= 10 && p.use.every((x) => typeof x === "string"))) ? p : undefined;
    case "fire":
      return (["orth", "diag", "all", "any"].includes(p.dir!) || !!fireDirs(p.dir)) && ["one", "line", "blast", "ring"].includes(p.hits!) && !(p.dir === "any" && (p.hits === "line" || p.hits === "ring")) && (p.hits !== "ring" || whole(p.max, 1, 3)) ? p : undefined;
    case "boost": return (["far", "shot", "front"].includes(p.gain!) || (["pierce", "prism"].includes(p.gain!) && p.whose === "self")) && (p.sides === undefined || (hasSides(p.gain) && p.sides === sidesText(p.gain!, sidesIn(p.sides), p.breaks))) && (p.breaks === undefined || (p.breaks === true && p.gain === "front" && p.whose === "self")) ? p : undefined;
    case "mirror": return p.bound === undefined || (p.bound === true && p.pieces?.length === 1 && p.pieces[0] === SELF) ? p : undefined;
    default: return p;
  }
}
/** The sides in a setting such as "F,R", in their order. */
export const sidesIn = (text: string): Side[] => { const all = text.split(","); return SIDES.filter((s) => all.includes(s)); };
/** From which sides a boost works. */
export const sidesOf = (p: Pick<Power, "gain" | "sides">): readonly Side[] => (p.sides ? sidesIn(p.sides) : p.gain === "front" ? ["F"] : SIDES);
/** Whether a boost is about some sides of a piece. */
export const hasSides = (gain?: string): boolean => gain === "front" || gain === "shot";
/** Whether a piece goes through armor, or stays on its side beside a Prism, by an ability of its own. */
export const hasGain = (def: PieceDef | undefined, gain: "pierce" | "prism"): boolean => abilitiesOf(def).some((p) => p.does === "boost" && p.gain === gain);
/** Sides as a setting: nothing for the usual ones, or for what can't be. What can't be taken has a side
 *  left where it can, unless its armor breaks. */
export const sidesText = (gain: string, sides: readonly Side[], breaks?: boolean): string | undefined => {
  const all = sides.join(",");
  return !hasSides(gain) || !all || all === (gain === "front" ? "F" : SIDES.join(",")) || (gain === "front" && sides.length > 3 && !breaks) ? undefined : all;
};
/** Their places among the eight squares around a piece: left, right, behind, ahead, then the
 *  corners, behind left, behind right, ahead left and ahead right. */
export const FIRE_WAYS: Record<FireWay, number[]> = { fwd: [3], back: [2], side: [0, 1], fdiag: [6, 7], bdiag: [4, 5] };
/** Those places by the direction as the piece maker calls it, N being ahead. */
const PLACES = ["W", "E", "S", "N", "SW", "SE", "NW", "NE"];
/** Where a fire that doesn't go straight, slanted or every way goes, as places around the piece. */
export function fireDirs(dir: string | undefined): number[] | undefined {
  if (!dir) return undefined;
  if (dir in FIRE_WAYS) return FIRE_WAYS[dir as FireWay];
  const all = dir.split(",").map((d) => PLACES.indexOf(d));
  return all.includes(-1) || new Set(all).size < all.length ? undefined : all;
}
/** The squares beside a piece that something is put on, in the order they fill up. */
export function aroundPlaces(dir: string | undefined): number[] | undefined {
  return dir === "orth" ? [3, 2, 0, 1] : dir === "diag" ? [6, 7, 4, 5] : dir === "all" ? [3, 2, 0, 1, 6, 7, 4, 5] : fireDirs(dir);
}
/** Those eight places in squares: ahead, then to the left. */
export const AT = [[0, 1], [0, -1], [-1, 0], [1, 0], [-1, 1], [-1, -1], [1, 1], [1, -1]];
/** For each of those eight places, all of them with the nearest first: where one that comes along looks for room. */
export const NEAREST: number[][] = AT.map(([f, s]) => AT.map(([g, t], i) => ({ i, d: (f - g) ** 2 + (s - t) ** 2 })).sort((a, b) => a.d - b.d || a.i - b.i).map((x) => x.i));
const goodWays = (options: MoveOption[] | undefined) =>
  Array.isArray(options) && options.length > 0 && options.length <= 10 && options.every((o) => o?.condition === "none" && Array.isArray(o.steps) && o.steps.every((s) => s?.direction) && !compileOption(o).error);
const WHENS = { take: 1, before: 1, after: 1 };

/** What a piece on more than one square can't do: it would have to change places with something, or turn into it. */
export const NOT_BIG = new Set<Power["does"]>(["swap", "teleport", "castle", "throw", "become", "grow", "bite", "mirror"]);

const listed = new WeakMap<PieceDef, Power[]>();
const NONE: Power[] = [];
/** Everything a piece can do besides moving, shooting and turning at the far side: what the new
 *  piece maker saved, and before it the one power of an older piece. Their places in this list never
 *  change, because each piece on the board counts its rests by them. */
export function abilitiesOf(def: PieceDef | undefined): Power[] {
  if (!def || (!def.power && !def.abilities?.length)) return NONE;
  let list = listed.get(def);
  if (!list) {
    const big = !!sizeOf(def);
    list = [def.power, ...(Array.isArray(def.abilities) ? def.abilities : [])].filter((p): p is Power => !!p && !!knownPower(p) && !(big && NOT_BIG.has(p.does))).slice(0, MAX_ABILITIES);
    listed.set(def, list);
  }
  return list;
}
export function traitOf(def: PieceDef | undefined, does: Trait): Power | undefined {
  // Asked for every piece on every move, and most pieces have none.
  if (!def || (!def.power && !def.abilities?.length)) return undefined;
  return abilitiesOf(def).find((p) => p.does === does);
}

/** The ways of moving that rest, with their places in `abilitiesOf`. Where two of them reach the same
 *  square, it uses the first, which is back the soonest. */
export function dashesOf(def: PieceDef | undefined): { p: Power; i: number }[] {
  if (!def?.abilities?.length) return NO_DASH;
  let list = dashed.get(def);
  if (!list) {
    const back = (p: Power) => (p.times ? 100 - p.times : p.every || 200);
    list = abilitiesOf(def).flatMap((p, i) => (p.does === "dash" ? [{ p, i }] : [])).sort((a, b) => back(a.p) - back(b.p) || a.i - b.i);
    dashed.set(def, list);
  }
  return list;
}
/** Every way a piece can move, those that rest as well. */
export const everyWay = (def: PieceDef | undefined): MoveOption[] => [...(def?.options ?? []), ...dashesOf(def).flatMap(({ p }) => p.options!)];
const dashed = new WeakMap<PieceDef, { p: Power; i: number }[]>();
const NO_DASH: { p: Power; i: number }[] = [];

/** An attack that is always ready and that the piece makes instead of moving. It counts as one of its
 *  moves, so it gives check and has no button. */
export const isSteady = (p: Power) => p.does === "fire" && p.hits !== "ring" && p.every === 1 && !p.times && !p.when && p.dir !== "any";
/** Abilities with a button of their own under the board. */
export const buttonsOf = (def: PieceDef | undefined) =>
  abilitiesOf(def).flatMap((p, i) => (isAction(p) && !isSteady(p) && (!p.when || p.when === "before") ? [{ power: p, i }] : []));

const POWER_KINDS = new Set<MoveKind | undefined>(Object.values(POWERS).map((p) => p.kind));
export const isPowerMove = (m: Pick<Move, "kind">) => POWER_KINDS.has(m.kind);
export const powerOfMove = (m: Pick<Move, "kind">): PowerAction | undefined =>
  (Object.keys(POWERS) as PowerAction[]).find((a) => POWERS[a].kind === m.kind);

/** The pieces an ability names, with the piece itself in place of SELF. */
export const powerPieces = (def: PieceDef, power: Power | undefined = abilitiesOf(def)[0]): PieceId[] | undefined =>
  power?.pieces?.map((id) => (id === SELF ? def.id : id));

/** What a power, or reaching the far side, can turn up that wasn't on the board. */
export const pieceIdsFrom = (def: PieceDef | undefined): PieceId[] =>
  def ? [...abilitiesOf(def).flatMap((p) => powerPieces(def, p) ?? []), ...(def.promotes ?? [])].filter((id) => id !== TOOK) : [];

/** Pieces that never come back or get summoned: kings, pairs that share one life, the Prism, and pieces on more
 *  than one square. */
const PAIRED = new Set(["prism", "juggernaut", "shadowKnight", "twinTower"]);
export const canBeBrought = (def: PieceDef | undefined) =>
  !!def && !def.royal && !(def.special && PAIRED.has(def.special)) && !sizeOf(def);

/** Whether a piece trades places with this King of its own side. One on two squares stays, as with a Portal. */
export const swapsKing = (p: Power, def: PieceDef | undefined): boolean => p.does === "swap" && !!p.kings && !!def?.royal && !def.immobile && !(def.special && PAIRED.has(def.special)) && !sizeOf(def);

/** Whether a power can be used on this kind of piece at all. Kings are always safe, and nothing
 *  can take or turn a piece that has the same power. A Barricade, a Prism and pairs that share one
 *  life can be taken, but not frozen, turned, shielded or swapped. */
export function worksOn(does: PowerAction, def: PieceDef | undefined): boolean {
  if (!def || def.royal || def.special === "prism") return false;
  const has = (a: PowerAction) => abilitiesOf(def).some((p) => p.does === a);
  if (def.falls === "never") return false;
  if (does === "take") return !has("take");
  return !def.immobile && canBeBrought(def) && !(does === "turn" && has("turn"));
}

/** Whether a piece can move along with another, be thrown, or castle. */
export const canTeam = (def: PieceDef | undefined) => !!def && !def.immobile && canBeBrought(def);

const sharing = new WeakMap<PieceDef, boolean>();
/** Whether two of this kind on mirrored squares share one life, as our Shadow Knights and Twin Towers do. They
 *  move together or not at all, each can take where it lands, and when one is taken both are gone. One without
 *  another on the mirrored square goes by itself. It isn't for what takes more than where it lands, or changes
 *  what it takes: see `problemWith`. */
export function sharesLife(def: PieceDef | undefined): boolean {
  if (!def) return false;
  let on = sharing.get(def);
  if (on === undefined) {
    const list = abilitiesOf(def), ways = [...(def.options ?? []), ...list.flatMap((p) => p.options ?? [])];
    on = list.some((p) => p.does === "mirror" && p.bound) && !!def.options?.length && !def.special && !def.size && canTeam(def)
      && !list.some((p) => p.does === "bite" || p.does === "grow") && !ways.some((o) => o.steps.some((s) => s.hop === "take" || s.hop === "run"));
    sharing.set(def, on);
  }
  return on;
}

// ── Ready or not. `Piece.wait` is the number of its owner's turns still to go for its first ability,
// `wait2` and `wait3` for the others. -1 is used up. For one with a few uses a game, -2 is one left
// and -3 is two. A piece an ability or a Necromancer brought in never has actions of its own, but it
// does move like any other of its kind, so it keeps the ways of moving that rest.

const SLOTS = ["wait", "wait2", "wait3"] as const;
export const waitAt = (piece: Piece, i: number) => piece[SLOTS[i]] ?? 0;
export const withWaitAt = (piece: Piece, i: number, wait: number): Piece => {
  const { [SLOTS[i]]: _, ...rest } = piece;
  return wait ? { ...rest, [SLOTS[i]]: wait } : rest;
};

/** What an ability starts with on a new piece. "Every 5 turns" is first ready on its owner's fifth turn. */
export const freshOf = (p: Power) => ((isAction(p) || p.does === "again" || p.does === "dash") && !p.times && p.every > 1 ? p.every - 1 : 0);
/** Goes on taking for as long as there is something to take. */
export const goesOn = (p: Power | undefined) => p?.does === "again" && p.only === "take" && p.every === 1 && !p.times;
/** What it goes to once it's used, from what it stood at. */
export const usedOf = (p: Power, was = 0) =>
  p.times ? (was < -1 ? was + 1 : p.times > 1 ? -p.times : -1) : p.every === 0 ? -1 : p.every - 1;
/** A piece as it comes onto the board, with nothing used yet. */
export function freshPiece(piece: Piece, def: PieceDef | undefined): Piece {
  const { wait: _a, wait2: _b, wait3: _c, ...rest } = piece;
  let out: Piece = rest;
  abilitiesOf(def).forEach((p, i) => { if (freshOf(p) && (!piece.raisedOnce || p.does === "dash")) out = withWaitAt(out, i, freshOf(p)); });
  return out;
}

export const hasPower = (piece: Piece | null | undefined, registry: GameState["registry"]) =>
  !!piece && !piece.raisedOnce && buttonsOf(registry[piece.id]).length > 0;
/** Whether one ability of a piece can be used right now, as far as rests go. */
export const readyAt = (piece: Piece, i: number) => !piece.raisedOnce && !piece.frozen && rested(piece, i);
/** Whether it's done resting, whatever else is in the way. */
export const rested = (piece: Piece, i: number) => waitAt(piece, i) === 0 || waitAt(piece, i) < -1;

/** The piece a turn of its owner's later: nearer to its abilities, to thawing, and to losing a shield. */
export function turnOlder(piece: Piece): Piece {
  const rests = SLOTS.some((k) => (piece[k] ?? 0) > 0);
  if (!(rests || piece.frozen || piece.shield)) return piece;
  const { frozen, shield, ...rest } = piece;
  let out: Piece = {
    ...rest,
    ...(frozen && frozen > 1 ? { frozen: frozen - 1 } : {}),
    ...(shield && shield > 1 ? { shield: shield - 1 } : {}),
  };
  if (rests) SLOTS.forEach((k, i) => { if ((piece[k] ?? 0) > 0) out = withWaitAt(out, i, piece[k]! - 1); });
  return out;
}

const forTurns = (n: number) => (n === 1 ? "for one more turn" : `for ${n} turns`);

/** What an ability has done to it, and its own abilities, as they stand now. Null when there's nothing to say. */
export function readyLine(piece: Piece, def: PieceDef | undefined): string | null {
  if (piece.frozen) return `Frozen ${forTurns(piece.frozen)}`;
  if (piece.shield) return `Shielded ${forTurns(piece.shield)}`;
  const own = abilitiesOf(def).flatMap((p, i) => ((isAction(p) && !isSteady(p)) || (p.does === "again" && (p.every !== 1 || p.times)) || p.does === "dash" ? [{ p, wait: waitAt(piece, i) }] : []));
  if (!own.length) return null;
  if (piece.raisedOnce && !own.some(({ p }) => p.does === "dash")) return "No power, because it was brought in";
  const say = (name: string, wait: number) =>
    wait === 0 || wait < -1 ? `${name} ready${wait < -1 ? `, ${-wait - 1} left` : ""}` : wait < 0 ? `${name} used` : wait === 1 ? `${name} ready next turn` : `${name} ready in ${wait} turns`;
  const list = piece.raisedOnce ? own.filter(({ p }) => p.does === "dash") : own;
  return list.length === 1 && list[0].p.does !== "dash" ? say("Power", list[0].wait) : list.map(({ p, wait }) => say(isAction(p) ? POWERS[p.does].button : p.does === "dash" ? "Special move" : "Extra move", wait)).join(". ");
}

/** The lost pieces of a side that a power can bring back, one entry for each piece. */
export const lostPieces = (state: Pick<GameState, "captured">, color: Color): Piece[] =>
  [...state.captured.w, ...state.captured.b].filter((p) => p.color === color && !p.raisedOnce);
/** Whether it brings back what this side lost, for a piece of `own`. */
export const bringsFrom = (p: Power, own: Color, lost: Color): boolean => p.whose === "both" || (lost === own) !== (p.whose === "foes");
/** Whether a piece brings others back on the squares where they fell. */
export const raises = (def: PieceDef | undefined): boolean => def?.special === "necromancer" || abilitiesOf(def).some((p) => p.does === "return" && p.fell);
const raising = new WeakMap<object, boolean>();
/** Whether anything in this game does, so that it matters who fell where. */
export const hasRaising = (registry: Record<PieceId, PieceDef>): boolean => {
  let on = raising.get(registry);
  if (on === undefined) raising.set(registry, (on = Object.values(registry).some((d) => abilitiesOf(d).some((p) => p.does === "return" && p.fell))));
  return on;
};
