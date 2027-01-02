/**
 * A piece as sentences. Each way it moves and each ability is one sentence with a few words that can
 * be changed, such as "It hits *every enemy in the line*, *straight*, *any distance*, *every 3 turns*."
 *
 * The piece maker draws these sentences, the Wizard fills in the same ones, and `build` turns them
 * into what the rules read (see `Power` in powers.ts and customMovement.ts). `linesOf` goes the other
 * way for a piece that was made before. Anything it can't say exactly is kept as it is.
 */
import { FREE, goBig, isTrain, shapeOf, SIZES, sizeOf, type Size } from "./big";
import { compileOption, type MoveOption, type MoveStep, type RangedAttack, type StepDirAbs } from "./customMovement";
import type { Faces, Side } from "./facing";
import { abilityInWords, aPiece, AROUND, count, list, pathInWords, sidesInWords } from "./explain";
import { ALL_BUILTIN_IDS, nameOfPiece, PIECE_LIBRARY } from "./pieces";
import { abilitiesOf, canBeBrought, hasSides, knownPower, MAX_ABILITIES, MAX_FAR, MAX_RANGE, MAX_TURNS, NOT_BIG, SELF, sidesIn, sidesOf, sidesText, TOOK, type Power, type PowerReach } from "./powers";
import type { Hop, Offset, PieceDef, PieceId } from "./types";

export type AbilityKind = "attack" | "change" | "place" | "magic" | "guard" | "again" | "team";
export type StructureKind = "block" | "carry" | "flip" | "boost";
export type LineKind = "own" | "path" | "body" | AbilityKind | StructureKind | "stand" | "fall" | "kept";
export interface Line {
  id?: string;
  /** An older ranged definition that no current picker expresses exactly. */
  legacyShot?: PieceDef["rangedCapture"];
  k: LineKind;
  /** What each changeable word is set to. Pieces are their ids with commas between, and "" is any. */
  v: Record<string, string>;
  /** A way to move made of several steps. */
  steps?: MoveStep[];
  /** An ability of an older piece that no sentence fits. It can be taken off, not changed. */
  raw?: Power;
}
export interface Opt {
  value: string;
  /** In the sentence. */
  words: string;
  /** On its button. */
  label: string;
  /** Behind "More". */
  more?: true;
}
export interface PartInfo {
  ask: string;
  options?: Opt[];
  /** A choice of pieces instead. */
  pick?: { many: boolean; any?: string; self?: string; took?: boolean };
  /** With a distance from and to that can be set exactly. */
  range?: true;
  /** Any number of squares, up to that many ("4") or exactly ("x4"). */
  squares?: true;
  /** Any number from one to the other. */
  number?: [from: number, to: number];
  /** Any mix of the eight directions, such as "N,E". */
  compass?: true;
  /** Any mix of the four sides of a piece, such as "F,L", and how many it can have at most. */
  sides?: number;
}
/** Names that a sentence needs. */
export interface Context { name?: string }
export type Word = string | { part: string; words: string };

export const MAX_WAYS = 10;
export const ABILITY_KINDS: AbilityKind[] = ["attack", "change", "place", "magic", "guard", "again", "team"];
export const STRUCTURE_KINDS: StructureKind[] = ["block", "carry", "flip", "boost"];
export const isAbility = (l: Line) => l.k !== "own" && l.k !== "path" && l.k !== "body" && l.k !== "stand" && l.k !== "fall";
export const isWay = (l: Line) => l.k === "own" || l.k === "path";

const o = (value: string, words: string, label: string, more?: boolean): Opt => ({ value, words, label, ...(more ? { more: true as const } : {}) });

// ── Words that several sentences share ─────────────────────────────────────

const OFTEN = [
  o("1", "every turn", "Every turn"), o("2", "every 2 turns", "2 turns"), o("3", "every 3 turns", "3 turns"), o("5", "every 5 turns", "5 turns"),
  o("10", "every 10 turns", "10 turns"), o("0", "once a game", "Once a game"), o("x2", "twice a game", "Twice a game"), o("x3", "3 times a game", "3 times a game"),
  ...["4", "6", "7", "8", "9", "12", "15", "20"].map((n) => o(n, `every ${n} turns`, `${n} turns`, true)),
];
/** What a way to move that rests can be set to, after any time and its first move. */
const RESTS = OFTEN.filter((x) => x.value !== "1").map((x) => ({ ...x, label: x.words.charAt(0).toUpperCase() + x.words.slice(1), ...(["10", "x2", "x3"].includes(x.value) ? { more: true as const } : {}) }));
const REST = /^(x[23]|\d+)$/;
/** Whether a way to move has to rest after it. Then it's one of the piece's abilities. */
export const isResting = (l: Line) => isWay(l) && REST.test(l.v.when ?? "");
/** How long a way to move rests, as one of the words for it: every turn is any time. */
export const restWord = (v: string) => (v === "1" ? "any" : knownOften(v) ? v : "3");
/** How many of the abilities a piece can have these take up. */
export const abilityCount = (lines: Line[]) => lines.filter((l) => isAbility(l) || isResting(l)).length;
/** With "when it takes a piece", every turn is every time. */
const oftenFor = (v: Line["v"]) => (v.when === "cap" ? OFTEN.map((x) => (x.value === "1" ? o("1", "every time", "Every time") : x)) : OFTEN);
const REACH = [
  o("next", "next to it", "Next to it"), o("near", "up to 3 squares away", "Up to 3 squares"),
  o("anywhere", "anywhere on the board", "Anywhere"), o("line", "in a straight or diagonal line", "In a line"),
];
const EXACT = /^\d+-\d*$/;
/** How far an ability gets: one of those, or a distance of its own such as "1-2" or "2-". */
const reachPart = (ask: string, v = ""): PartInfo => ({ ask, range: true, options: [...REACH, ...(EXACT.test(v) ? [o(v, farWords(v), "Set it myself")] : [])] });
/** A distance that one of the words above already says is that word. */
const reachWord = (v: string) => {
  const s = v.replace(new RegExp(`-${MAX_RANGE}$`), "-");
  return { "1-1": "next", "1-3": "near", "1-": "anywhere" }[s] ?? s;
};
const DIRS: [string, string, string, StepDirAbs[], boolean?][] = [
  ["all", "any way", "Any way", ["any-8"]],
  ["orth", "straight", "Straight", ["any-orth"]],
  ["diag", "diagonally", "Diagonally", ["any-diag"]],
  ["fwd", "forward", "Forward", ["N"]],
  ["fdiag", "diagonally forward", "Diagonally forward", ["NE", "NW"]],
  ["back", "back", "Back", ["S"], true],
  ["bdiag", "diagonally back", "Diagonally back", ["SE", "SW"], true],
  ["side", "sideways", "Sideways", ["E", "W"], true],
];
/** One direction only. */
const ONE_WAY: typeof DIRS = [
  ["E", "to the right", "Right", ["E"], true], ["W", "to the left", "Left", ["W"], true],
  ["NE", "forward to the right", "Forward right", ["NE"], true], ["NW", "forward to the left", "Forward left", ["NW"], true],
  ["SE", "back to the right", "Back right", ["SE"], true], ["SW", "back to the left", "Back left", ["SW"], true],
];
/** The eight directions as the compass has them, ahead first. */
export const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const FAMILY: Record<string, string[]> = { "any-orth": ["N", "E", "S", "W"], "any-diag": ["NE", "SE", "SW", "NW"], "any-8": [...COMPASS] };
/** Every direction that one setting stands for. */
export const dirsOf = (dir: string): string[] => {
  const named = [...DIRS, ...ONE_WAY].find((d) => d[0] === dir);
  return named ? named[3].flatMap((d) => FAMILY[d] ?? [d]) : dir.split(",").filter((d) => (COMPASS as readonly string[]).includes(d));
};
/** A few directions as one setting: by its name where it has one. */
export const dirFrom = (dirs: string[]): string => {
  const all = COMPASS.filter((d) => dirs.includes(d));
  return [...DIRS, ...ONE_WAY].find((d) => { const its = dirsOf(d[0]); return its.length === all.length && its.every((x) => (all as string[]).includes(x)); })?.[0] ?? all.join(",");
};
/** "forward, to the right or diagonally back". */
const dirWords = (dir: string): string => {
  const named = [...DIRS, ...ONE_WAY].find((d) => d[0] === dir);
  if (named) return named[1];
  let left = dirsOf(dir);
  if (left.length > 5) return `any way but ${dirWords(dirFrom(COMPASS.filter((d) => !left.includes(d))))}`;
  const out: string[] = [];
  for (const d of [...DIRS, ...ONE_WAY]) {
    const its = dirsOf(d[0]);
    if (!its.every((x) => left.includes(x))) continue;
    out.push(d[1]);
    left = left.filter((x) => !its.includes(x));
  }
  return list(out);
};
const dirPart = (v: Line["v"]): PartInfo => ({ ask: "Which way?", compass: true, options: [
  ...[...DIRS, ...ONE_WAY].map(([value, w, l, , more]) => o(value, w, l, more)),
  ...(v.dir?.includes(",") ? [o(v.dir, dirWords(v.dir), dirWords(v.dir))] : []),
] });
const stepDirs = (dir: string): StepDirAbs[] => {
  const named = [...DIRS, ...ONE_WAY].find((d) => d[0] === dir);
  if (named) return named[3];
  let left = dirsOf(dir);
  const out: StepDirAbs[] = [];
  for (const f of ["any-orth", "any-diag"] as const) if (FAMILY[f].every((d) => left.includes(d))) { out.push(f); left = left.filter((d) => !FAMILY[f].includes(d)); }
  return [...out, ...(left as StepDirAbs[])];
};

/** Where several pieces at once come, beside the one that puts them down. */
const SIDES: Record<string, string> = { orth: "All 4 sides", diag: "All 4 corners", all: "All around it", side: "Left and right" };
const sidesPart = (v: Line["v"]): PartInfo => ({ ask: "Where around it?", compass: true, options: [
  ...Object.entries(SIDES).map(([value, l]) => o(value, AROUND[value], l)),
  ...[...DIRS, ...ONE_WAY].filter(([d]) => !(d in SIDES)).map(([value, w, l]) => o(value, `next to it, ${w}`, l, true)),
  ...(v.dir?.includes(",") ? [o(v.dir, `next to it, ${dirWords(v.dir)}`, dirWords(v.dir))] : []),
] });

/** "4" is up to 4 squares and "x4" exactly 4. */
const SQUARES = /^x?\d+$/;
const squaresOpt = (far: string): Opt => { const n = +far.replace("x", ""); return n === 1 ? o("1", "1 square", "1 square") : far[0] === "x" ? o(far, `exactly ${n} squares`, `Exactly ${n}`) : o(far, `up to ${n} squares`, `Up to ${n}`); };

/** Magic that can be on everyone in reach. */
const charms = (v: Line["v"]) => v.does === "freeze" || v.does === "shield";
/** Whether a King can trade places too. */
const KINGS: PartInfo = { ask: "And a King?", options: [o("no", "A King stays where it is", "A King stays"), o("yes", "Your King can trade places too", "Your King too")] };
const kingSay = (v: Line["v"], open: boolean) => (v.whose !== "foes" && (open || v.kings === "yes") ? [" ", "kings", "."] : []);

/** From which sides armor helps. Saved pieces from before it could be set have none, which is the usual ones. */
const armorPart = (v: Line["v"]): PartInfo | undefined => {
  if (!hasSides(v.gain)) return undefined;
  const now = v.sides ?? "", sides: readonly Side[] = sidesOf({ gain: v.gain as Power["gain"], ...(now ? { sides: now } : {}) }), words = sidesInWords(sides).trim() || "from any side";
  return { ask: "From which sides?", sides: v.gain === "front" && v.strong !== "once" ? 3 : 4, options: [o(now, words, words)] };
};
/** Only its own armor can break, and only where it can't be taken. */
const canBreak = (v: Line["v"]) => v.gain === "front" && v.who === "self";
const armorOpts = [o("front", "can't be taken", "Can't be taken"), o("shot", "can't be shot", "Can't be shot")];
/** The sides a line of armor is set to. */
export const armoredSides = (l: Line): readonly Side[] => sidesOf({ gain: l.v.gain as Power["gain"], ...(l.v.sides ? { sides: l.v.sides } : {}) });
/** Its sides, said when they aren't every one of them. */
const armorSay = (v: Line["v"], open: boolean) => (!hasSides(v.gain) || (!open && v.gain === "shot" && !v.sides) ? [] : [" ", "sides"]);
const armorSides = (v: Line["v"]): Pick<Power, "sides"> => (v.sides ? { sides: v.sides } : {});

const ids = (v: string): PieceId[] => (v ? v.split(",") : []);
const MANY = 4;
/** "a Pawn or a Knight", with what the piece calls itself. */
const some = (v: string, c: Context, any: string, self = "a copy of itself") => {
  const all = ids(v);
  if (!all.length) return any;
  if (all.length > MANY) return `any of ${all.length} pieces`;
  return list(all.map((id) => (id === SELF ? self : id === TOOK ? "what it took" : aPiece([id]))));
};
/** "Pawn or Knight", after "a new". */
const bare = (v: string, any: string) => {
  const all = ids(v);
  return !all.length ? any : all.length > MANY ? `piece, one of ${all.length}` : list(all.map((id) => (id === SELF ? "copy of itself" : nameOfPiece(id))));
};
const another = (c: Context) => (c.name ? `another ${c.name}` : "another one like it");

/** "2-3" is from 2 to 3 squares away, "1-" any distance, and "board" anywhere. */
export const rangeOf = (far: string): [number, number | undefined] => {
  if (far === "next") return [1, 1];
  if (far === "near") return [1, 3];
  const [a, b] = far.split("-");
  return [Number(a) || 1, b ? Number(b) : undefined];
};
const farWords = (far: string) => {
  if (far === "board") return "anywhere on the board";
  const [min, max] = rangeOf(far);
  return !max ? (min > 1 ? `${min} or more squares away` : "any distance") : min === max ? (max === 1 ? "next to it" : `exactly ${count(max)} away`) : min === 1 ? `up to ${count(max)} away` : `${min} to ${max} squares away`;
};
const FAR = [["1-1", "Next to it"], ["1-2", "Up to 2 squares"], ["1-3", "Up to 3 squares"], ["1-", "Any distance"], ["board", "Anywhere"]];

// ── The kinds ──────────────────────────────────────────────────────────────

interface KindInfo {
  name: string;
  /** Under its name, where it's added. */
  line: string;
  /** The word that's open right after adding it. */
  first: string;
  start: Record<string, string>;
  say: (v: Line["v"], open: boolean) => string[];
  part: (part: string, v: Line["v"], c: Context) => PartInfo | undefined;
}

const L_JUMP = /^L/;
/** Only a piece somebody made has abilities it could keep. */
/** Whether it puts down a piece that somebody lost. */
const isBack = (v: Line["v"]) => v.when !== "hit" && ["lost", "theirs", "any"].includes(v.from);
const canGift = (v: Line["v"]) => v.from === "new" && v.when !== "hit" && ids(v.what).some((id) => id === SELF || !(id in PIECE_LIBRARY));
const WHEN = [o("turn", "Instead of moving", "Instead of moving"), o("cap", "When it takes a piece", "When it takes a piece"), o("before", "Before it moves", "Before it moves", true), o("after", "After it moves", "After it moves", true)];

export const KIND: Record<Exclude<LineKind, "path" | "kept">, KindInfo> = {
  own: {
    name: "How it moves", line: "", first: "far",
    start: { does: "both", far: "1", dir: "all", jump: "no", when: "any" },
    // Closed, it leaves out what goes without saying. Open, every word is there to tap.
    say: (v, open) => {
      const bent = L_JUMP.test(v.far), over = !bent && v.far !== "1";
      return [
        ...(over && v.jump === "take" ? ["It goes "] : ["It ", "does", " "]), "far", ...(bent ? [] : [", ", "dir"]), ...(open || v.when !== "any" ? [", ", "when"] : []), ".",
        ...(over && (open || v.jump !== "no") ? [" ", "jump", "."] : []),
        ...(over && (v.jump === "hop" || v.jump === "past") && (open || (v.whose ?? "any") !== "any") ? [" ", "whose", "."] : []),
      ];
    },
    part: (part, v): PartInfo | undefined => ({
      does: { ask: "What can it do there?", options: L_JUMP.test(v.far)
        ? [o("both", "jumps", "Move or take"), o("move", "jumps, without taking,", "Only move"), o("take", "takes with a jump of", "Only take")]
        : [o("both", "moves or takes", "Move or take"), o("move", "only moves", "Only move"), o("take", "only takes", "Only take")] },
      far: { ask: "How far?", squares: true as const, options: [
        squaresOpt("1"), squaresOpt("2"), squaresOpt("3"), o("any", "any distance", "Any distance"),
        squaresOpt("x2"), squaresOpt("x3"), o("L", "2 squares and 1 to the side", "2 and 1 to the side"),
        { ...squaresOpt("4"), more: true as const }, { ...squaresOpt("5"), more: true as const }, o("L3", "3 squares and 1 to the side", "3 and 1 to the side", true),
        o("LL", "2 squares and 1 to the side, again and again", "2 and 1 to the side, again and again", true),
        o("steps", "a path of its own", "Set every step", true),
        ...(SQUARES.test(v.far) && !["1", "2", "3", "4", "5", "x2", "x3"].includes(v.far) ? [squaresOpt(v.far)] : []),
      ] },
      dir: dirPart(v),
      jump: { ask: "What about pieces in between?", options: [
        o("no", "Pieces block it", "They block it"), o("yes", "It jumps over pieces", "It jumps over"),
        ...(v.far[0] === "x" ? [o("need", "It needs a piece to jump over", "It needs one")] : [
          o("hop", "It needs a piece to jump over, and lands right behind it", "It needs one, and lands right behind it", true),
          o("past", "It needs a piece to jump over, and can go on from there", "It needs one, and can go on from there", true),
        ]),
        o("take", "It does that only by jumping over an enemy, which it takes, and lands right behind it", "It takes what it jumps over", true),
        o("mine", "It jumps over your own pieces, and enemies stop it", "It jumps over your own only"),
        ...(v.does === "move" ? [] : [o("run", "It takes every enemy in its way and goes on", "It takes every enemy in its way", true)]),
      ] },
      whose: { ask: "Over whose pieces?", options: [o("any", "It can jump over any piece", "Any piece"), o("mine", "It jumps only over your own pieces", "Your own"), o("foes", "It jumps only over enemies", "Enemies")] },
      when: { ask: "When?", options: [
        o("any", "any time", "Any time"), o("first", "only on its first move", "Only its first move"), o("then", "only as an extra move after another one", "Only as an extra move"), ...RESTS,
        ...(REST.test(v.when) && !RESTS.some((x) => x.value === v.when) ? [o(v.when, `every ${v.when} turns`, `Every ${v.when} turns`)] : []),
      ] },
    })[part],
  },
  body: {
    name: "Size and facing", line: "", first: "size",
    start: { size: "one", how: "ahead", by: "any", when: "instead" },
    say: (v) => ["It stands on ", "size", " and ", "how", ...(v.how === "turn" ? [". You can turn it ", "by", ", ", "when"] : []), v.how === "ahead" ? "." : ". Forward is the way it faces."],
    part: (part, v): PartInfo | undefined => ({
      size: { ask: "How big is it?", options: [o("one", "one square", "1 square"), o("wide", "two squares side by side", "2 side by side"), o("long", "two squares in a line", "2 in a line"), o("square", "four squares", "4 in a square")] },
      // Two side by side would have to swing round on every step to the side.
      how: { ask: "Which way does it face?", options: [o("ahead", "always faces the other side", "Always ahead"), ...(v.size === "wide" ? [] : [o("moved", "faces the way it last moved", "The way it last moved")]), o("turn", "faces the way you turn it", "You turn it")] },
      by: v.how === "turn" ? { ask: "How far does it turn at once?", options: [o("any", "any way", "Any way"), o("2", "a quarter at a time", "A quarter"), ...(v.size === "wide" || v.size === "long" ? [] : [o("1", "an eighth at a time", "An eighth")])] } : undefined,
      when: v.how === "turn" ? { ask: "When can it turn?", options: [o("instead", "instead of moving", "Instead of moving"), o("after", "after it moves, in the same turn", "After it moves")] } : undefined,
    })[part],
  },
  attack: {
    name: "Attack", line: "Hit from where it stands", first: "hit",
    start: { when: "turn", hit: "one", dir: "orth", far: "1-3", often: "1", over: "yes", who: "" },
    say: (v, open) => {
      if (v.when === "hit") return ["when", ", it ", "hit", "."];
      if (v.hit === "self") return ["when", ", it ", "hit", ...(v.often !== "0" ? [", ", "often"] : []), "."];
      if (v.hit === "pick") return ["when", ", it takes ", "who", ", ", "reach", ", ", "often", "."];
      if (v.hit === "ring") return ["when", ", it bursts and takes ", "hit", ", ", "far", ", ", "often", ".", ...(open ? [" It hurts ", "whose", "."] : [])];
      return ["when", ", it hits ", "hit", ...(v.far === "board" ? [] : [", ", "dir"]), ", ", "far", ", ", "often", ".", ...(v.hit !== "line" && v.far !== "board" && v.far !== "1-1" && (open || v.over === "no") ? [" ", "over", "."] : [])];
    },
    part: (part, v) => ({
      when: { ask: "When?", options: [...WHEN.map((x) => (x.more ? { ...x, more: undefined } : x)), o("hit", "When it's taken", "When it's taken")] },
      hit: { ask: "What does it hit?", options: v.when === "hit" ? [
        o("self", "blows up with everything beside it", "Everything around it"), o("taker", "takes along whatever took it", "Whatever took it"),
      ] : [
        o("one", "one enemy", "One enemy"), o("line", "every enemy in the line", "Everything in the line"), o("blast", "one enemy and everything beside it", "A blast around it"),
        o("ring", v.whose === "both" ? "every piece around it" : "every enemy around it", "Everything around it"), o("self", "blows up with everything beside it", "Itself and all around"), o("pick", "one piece", "A piece of your choice"),
      ].filter((x) => !(x.value === "line" && v.far === "board" && v.hit !== "line")) },
      who: { ask: "Which pieces can it take?", pick: { many: true, any: "any piece" } },
      reach: reachPart("How far?", v.reach),
      dir: dirPart(v),
      whose: v.hit === "ring" ? { ask: "Who gets hurt?", options: [o("foes", "only enemies", "Only enemies"), o("both", "everyone around it", "Everyone, your own too")] } : undefined,
      far: v.hit === "ring" ? { ask: "How far around it?", options: [o("1-1", "right beside it", "Right beside it"), o("1-2", "up to 2 squares away", "2 squares"), o("1-3", "up to 3 squares away", "3 squares")] } : { ask: "How far?", range: true as const, options: [...FAR.filter(([f]) => !(f === "board" && v.hit === "line")).map(([f, l]) => o(f, farWords(f), l)), ...(FAR.some(([f]) => f === v.far) ? [] : [o(v.far, farWords(v.far), "Set it myself")])] },
      often: { ask: "How long does it rest?", options: oftenFor(v) },
      over: { ask: "What about pieces in between?", options: [o("yes", "It goes over other pieces", "It goes over them"), o("no", "Other pieces block it", "They block it")] },
    })[part],
  },
  change: {
    name: "Change", line: "Turn into something else", first: "into",
    start: { when: "cap", who: "self", into: TOOK, often: "1" },
    say: (v, open) => ["When ", "when", ", ", v.when === "cap" ? "who" : "it", " turns into ", "into", ...(v.when === "turn" && (open || v.often !== "1") ? [", ", "often"] : []), "."],
    part: (part, v, c) => ({
      when: { ask: "When?", options: [o("cap", "it takes a piece", "It takes a piece"), o("end", "it reaches the far end", "It reaches the far end"), o("hit", "it's taken", "It's taken"), o("turn", "you choose to", "You choose to")] },
      who: { ask: "Which one changes?", options: [o("self", "it", "It does"), o("taken", "the piece it took", "The piece it took")] },
      into: { ask: v.when === "end" || v.when === "turn" ? "Into what? With several, the player picks." : "Into what?",
        pick: v.when === "cap" && v.who === "taken" ? { many: false, self: another(c), any: "a piece on your side" } : { many: v.when !== "hit", took: v.when === "cap", ...(v.when === "hit" ? { self: another(c) } : {}) } },
      often: { ask: "How long does it rest?", options: OFTEN },
    })[part],
  },
  place: {
    name: "Place", line: "Put a piece on the board", first: "what",
    start: { when: "turn", from: "new", what: "P", far: "next", often: "5", with: "no" },
    say: (v, open) => (v.when === "hit" ? ["when", ", it leaves ", "what", ...(v.far === "each" ? [" ", "dir"] : []), ...(open ? [" ", "far"] : []), ...(v.far === "each" ? ["."] : [" behind."])] : ["when", ", it puts down ", "from", " ", "what", ...(v.far === "each" ? [" ", "dir"] : []), ...(open || v.far !== "each" ? [", ", "far"] : []), ", ", "often", ".", ...(canGift(v) && (open || v.with === "yes") ? [" ", "with", "."] : []), ...(isBack(v) && (open || v.at === "fell") ? [" ", "at", "."] : [])]),
    part: (part, v) => ({
      when: { ask: "When?", options: [WHEN[0], WHEN[1], o("hit", "When it's taken", "When it's taken"), WHEN[2], WHEN[3]] },
      from: { ask: "Where does it come from?", options: [o("new", "a new", "A new one"), o("lost", "a lost", "One you lost"), o("theirs", "an enemy's lost", "One the other side lost"), o("any", "either side's lost", "One that either side lost")] },
      what: { ask: isBack(v) || v.when === "hit" ? "Which piece?" : "Which piece? With several, the player picks.", pick: { many: v.when !== "hit", self: v.when === "hit" ? "a copy of itself" : "copy of itself", ...(isBack(v) ? { any: "piece" } : {}) } },
      far: v.when === "hit" ? { ask: "Where does it go?", options: [o("next", "where it fell", "Where it fell"), o("each", "several at once", "Several at once")] }
        : ((p) => (v.from === "new" ? { ...p, options: [...p.options!, o("each", "several at once", "Several at once")] } : p))(reachPart("Where does it go?", v.far)),
      dir: v.far === "each" && v.from === "new" ? sidesPart(v) : undefined,
      often: { ask: "How long does it rest?", options: oftenFor(v) },
      at: isBack(v) ? { ask: "On which square?", options: [o("free", "It comes back on any empty square there", "Any empty square"), o("fell", "It comes back on the square where it fell", "Where it fell")] } : undefined,
      with: { ask: "What about its abilities?", options: [o("no", "What it puts down has no abilities", "It has none"), o("yes", "What it puts down keeps its abilities", "It keeps them")] },
    })[part],
  },
  magic: {
    name: "Magic", line: "Freeze, shield, turn, teleport", first: "does",
    start: { when: "turn", does: "freeze", who: "", far: "near", often: "5" },
    say: (v, open) => ["when", ", it ", "does", ...(v.does === "port" ? [" to an empty square"] : [" ", "who", ...(v.does === "turn" ? [" to your side"] : [" for ", "turns"])]), ", ", "far", ", ", "often", ".", ...(charms(v) && (open || (v.many === "all" && v.who)) ? [" It works on ", "many", "."] : [])],
    part: (part, v) => ({
      when: { ask: "When?", options: WHEN },
      does: { ask: "What does it do?", options: [o("freeze", "freezes", "Freeze an enemy"), o("shield", "shields", "Shield a friend"), o("turn", "turns", "Turn an enemy"), o("port", "teleports", "Teleport")] },
      who: { ask: "Which pieces?", pick: { many: true, any: v.does === "shield" ? (v.many === "all" ? "itself and every friend" : "itself or a friend") : charms(v) && v.many === "all" ? "every enemy" : "an enemy" } },
      far: reachPart("How far?", v.far),
      many: charms(v) ? { ask: "How many?", options: [o("one", "one of them", "One of them"), o("all", "all of them at once", "All of them at once")] } : undefined,
      turns: charms(v) ? { ask: "For how long?", options: Array.from({ length: MAX_TURNS }, (_, i) => o(String(i + 1), i ? `${i + 1} turns` : "1 turn", i ? `${i + 1} turns` : "1 turn", i === 3 || i === 5)) } : undefined,
      often: { ask: "How long does it rest?", options: oftenFor(v) },
    })[part],
  },
  guard: {
    name: "Armor", line: "Safe from the sides you pick, or from shots", first: "gain",
    start: { who: "self", gain: "front", strong: "holds" },
    say: (v, open) => ["who", " ", "gain", ...armorSay(v, open), ...(canBreak(v) && (open || v.strong === "once") ? [". Its armor ", "strong"] : []), "."],
    part: (part, v) => ({
      sides: armorPart(v),
      strong: canBreak(v) ? { ask: "How strong is it?", options: [o("holds", "never breaks", "Never breaks"), o("once", "breaks after one hit, and that hit takes nothing", "Breaks after one hit")] } : undefined,
      gain: { ask: "What does it do?", options: [
        ...armorOpts,
        ...(v.who === "self" ? [o("pierce", "goes through armor", "Goes through armor"), o("prism", "can't be turned by a Prism", "A Prism can't turn it")] : [o("far", "shoot 1 square further", "Shoot 1 further")]),
      ] },
      who: { ask: "Who gets it?", options: [o("self", "It", "This piece"), o("mine", "Your pieces beside it", "Your pieces beside it"), o("both", "All pieces beside it", "Everyone beside it")] },
    })[part],
  },
  again: {
    name: "Go again", line: "Move or take twice in one turn", first: "when",
    start: { when: "cap", next: "take", often: "1" },
    say: () => ["when", ", it can ", "next", ", ", "often", "."],
    part: (part, v) => ({
      when: { ask: "When?", options: [o("cap", "After it takes a piece", "After it takes a piece"), o("after", "After it moves", "After it moves")] },
      next: { ask: "What can it do then?", options: [
        o("take", v.often === "1" ? "take again, as long as it finds something to take" : "take one more", "Take again"), o("any", "move again", "Any move"),
      ] },
      often: { ask: "How often?", options: oftenFor(v) },
    })[part],
  },
  team: {
    name: "Team up", line: "Move with another piece, throw it or pull it closer", first: "then",
    start: { then: "castle", who: "R", where: "line", far: "2", often: "first", safe: "yes" },
    say: (v, open) => ({
      castle: ["It moves ", "far", " toward ", "who", " ", "where", ", and ", "then", ", ", "often", ".", ...(open || v.safe === "no" ? [" ", "safe", "."] : [])],
      along: ["When it moves, ", "who", " beside it ", "then", ".", ...(open || v.many || v.room ? [" It brings ", "many", ", and one with no room ", "room", "."] : [])],
      swap: ["Instead of moving, it ", "then", " with ", "who", " ", "where", ", ", "often", ".", ...(open || (v.whose ?? "mine") !== "mine" ? [" It works on ", "whose", "."] : []), ...kingSay(v, open)],
      throw: ["Instead of moving, it ", "then", " ", "who", " beside it ", "far", ", ", "often", ".", ...(open || (v.whose ?? "mine") !== "mine" ? [" It works on ", "whose", "."] : []), ...(canCrush(v) && (open || v.wall === "crush") ? [" An enemy that hits the edge of the board ", "wall", "."] : [])],
      pull: ["Instead of moving, it ", "then", " ", "who", " in line with it, ", "far", ", right beside it, ", "often", ".", ...(open || (v.whose ?? "mine") !== "foes" ? [" It works on ", "whose", "."] : [])],
      mirror: v.life === "one" ? ["When it moves, another one of its kind ", "then", ". ", "life", "."] : ["When it moves, ", "who", " ", "then", ".", ...(open ? [" ", "life", "."] : [])],
    })[v.then] ?? [],
    part: (part, v, c) => ({
      then: { ask: "What do they do together?", options: [
        o("castle", "the other one lands on its other side", "Castle"), o("along", "comes along", "Come along"), o("swap", "trades places", "Trade places"),
        o("throw", "throws", "Throw"), o("pull", "pulls", "Pull"), o("mirror", "makes the same move in a mirror", "Mirror"),
      ] },
      who: { ask: "Who with?", pick: { many: true, any: v.then === "along" || v.then === "mirror" ? "one of your pieces" : v.whose === "foes" ? "any enemy" : v.whose === "both" ? "any piece" : "any of your pieces", self: another(c) } },
      where: v.then === "swap" ? reachPart("Where is it?", v.where) : { ask: "Where is it?", options: [o("line", "in line with it", "In line, nothing between"), o("beside", "beside it", "Beside it")] },
      whose: { ask: "Whose pieces?", options: [o("mine", "your own pieces", "Yours"), o("foes", "the other side's pieces", "The other side's"), o("both", "the pieces of both sides", "Both")] },
      far: { ask: v.then === "pull" ? "From how far?" : "How far?", number: [v.then === "pull" ? 2 : 1, MAX_FAR] as [number, number], options: Array.from({ length: MAX_FAR }, (_, i) => String(i + 1)).filter((n) => v.then !== "pull" || n !== "1").map((n) => o(n, v.then === "throw" || v.then === "pull" ? `up to ${count(+n)} away` : count(+n), (v.then === "throw" || v.then === "pull") && n !== "1" ? `Up to ${n}` : n === "1" ? "1 square" : `${n} squares`)) },
      ...(v.then === "along" ? {
        many: { ask: "How many come along?", options: [o("one", "only one", "One"), o("all", "all of them", "Everyone beside it")] },
        room: { ask: "And with no room on its side?", options: [o("stay", "stays behind", "It stays behind"), o("near", "gets off on the nearest free square beside it", "It gets off close by")] },
      } : {}),
      ...(canCrush(v) ? { wall: { ask: "And an enemy that hits the edge?", options: [o("stop", "stays on the board", "It stays"), o("crush", "is crushed, and taken", "It's crushed")] } } : {}),
      ...(v.then === "mirror" ? { life: { ask: "And when one of them is taken?", options: [
        o("own", "Each has its own life", "The other one stays"), o("one", "The two share one life: neither goes without the other, both can take, and both are gone when one is taken", "Both are gone"),
      ] } } : {}),
      often: { ask: "When?", options: [...(v.then === "castle" ? [o("first", "only if neither has moved", "If neither has moved")] : []), ...OFTEN] },
      ...(v.then === "swap" && v.whose !== "foes" ? { kings: KINGS } : {}),
      safe: { ask: "What about danger?", options: [o("yes", "Danger stops it", "Danger stops it"), o("no", "It can do this in danger", "It's fine in danger")] },
    })[part],
  },
  // Structures
  boost: {
    name: "Strengthen", line: "Help the pieces beside it", first: "gain", start: { gain: "far", who: "mine" },
    say: (v, open) => ["who", " beside it ", "gain", ...armorSay(v, open), "."],
    part: (part, v) => ({
      sides: armorPart(v),
      who: { ask: "Whose pieces?", options: [o("mine", "Your pieces", "Yours"), o("both", "All pieces", "Both sides")] },
      gain: { ask: "What do they get?", options: [o("far", "shoot 1 square further", "Shoot 1 further"), armorOpts[1], armorOpts[0]] },
    })[part],
  },
  block: {
    name: "Block", line: "Stand in the way", first: "who", start: { who: "all" },
    say: () => ["It stands in the way of ", "who", "."],
    part: (part) => ({ who: { ask: "Who can't pass?", options: [o("all", "everyone", "Everyone"), o("foes", "the other side", "The other side")] } })[part],
  },
  carry: {
    name: "Carry", line: "Swap places with a piece", first: "far", start: { who: "mine", far: "anywhere", often: "1" },
    say: (v, open) => ["It swaps places with ", "who", ", ", "far", ", ", "often", ".", ...kingSay(v, open)],
    part: (part, v) => ({
      kings: KINGS,
      who: { ask: "Whose pieces?", options: [o("mine", "one of your pieces", "Yours"), o("both", "any piece", "Both sides")] },
      far: reachPart("How far?", v.far),
      often: { ask: "How long does it rest?", options: OFTEN },
    })[part],
  },
  flip: {
    name: "Flip", line: "Change a piece's side", first: "who", start: { who: "both" },
    say: () => ["who", " that stops beside it changes sides."],
    part: (part) => ({ who: { ask: "Whose pieces?", options: [o("both", "Any piece", "Both sides"), o("foes", "An enemy", "Only enemies")] } })[part],
  },
  stand: {
    name: "Where it starts", line: "", first: "from", start: { from: "beside", n: "2" },
    say: (v, open) => (v.from === "beside" ? ["n", " beside the board. Putting one down is your turn", ...(open || v.spot === "front" ? [", ", "spot"] : []), "."] : ["from", "."]),
    part: (part, v) => ({
      ...(v.from === "beside" ? { spot: { ask: "Where can it go?", options: [o("any", "on any empty square", "Any empty square"), o("front", "right in front of one of your pieces", "In front of your piece")] } } : {}),
      from: { ask: "Where does it start?", options: [o("beside", "It starts beside the board", "Beside the board"), o("on", "It starts on the board", "On the board")] },
      n: { ask: "How many?", options: [o("1", "One waits", "1"), o("2", "Two wait", "2"), o("3", "Three wait", "3"), o("on", "None wait", "On the board")] },
    })[part],
  },
  fall: {
    name: "How it falls", line: "", first: "how", start: { how: "side" },
    say: () => ["It can be taken ", "how", "."],
    part: (part) => ({ how: { ask: "From where?", options: [o("any", "like any piece", "Like any piece"), o("side", "from the side or behind", "Side or behind"), o("never", "by nobody", "Never")] } })[part],
  },
};

/** Only a throw of the other side's pieces can crush them against the edge. */
function canCrush(v: Record<string, string>): boolean { return v.then === "throw" && (v.whose === "foes" || v.whose === "both"); }
/** What a setting stands for in a sentence from before it was there. */
const BEFORE: Partial<Record<LineKind, Record<string, string>>> = { own: { whose: "any" }, attack: { whose: "foes" }, body: { size: "one" }, place: { dir: "orth", at: "free" }, magic: { turns: "2", many: "one" }, team: { whose: "mine", many: "one", room: "stay", kings: "no", life: "own", wall: "stop" }, carry: { kings: "no" }, stand: { spot: "any" }, guard: { strong: "holds" } };
/** What a setting is on. */
export const settingOf = (l: Line, part: string): string => l.v[part] ?? BEFORE[l.k]?.[part] ?? "";

/** What two pieces that move together start with. */
const TEAM: Record<string, Record<string, string>> = {
  castle: { who: "R", where: "line", far: "2", often: "first", safe: "yes" },
  along: { who: "P" },
  swap: { who: "", where: "near", often: "5" },
  throw: { who: "P", far: "3", often: "3" },
  pull: { who: "", far: "5", often: "3", whose: "foes" },
  mirror: { who: SELF },
};

export const TEAM_KINDS = Object.keys(TEAM);

/** A new sentence, or one with these words. */
export const line = (k: Exclude<LineKind, "path" | "kept">, v: Record<string, string> = {}): Line =>
  tidy({ k, v: { ...KIND[k].start, ...(k === "team" ? TEAM[v.then ?? "castle"] : {}), ...(v.then === "throw" && v.whose && v.whose !== "mine" ? { who: "" } : {}), ...v } });
/** How far it goes, as the maker offers it: the first ones, and the rest under More. "2" stands for up to
 *  any number and "x2" for exactly any number. */
export const squareKinds = (): { shown: Opt[]; others: Opt[] } => {
  const all = KIND.own.part("far", line("own").v, {})!.options!, pick = (...ids: string[]) => ids.map((id) => all.find((x) => x.value === id)!);
  return { shown: pick("1", "2", "x2", "any", "L").map((x) => (x.value === "2" ? { ...x, label: "Up to" } : x.value === "x2" ? { ...x, label: "Exactly" } : x)), others: pick("L3", "LL", "steps") };
};
export const partOf = (l: Line, part: string, c: Context = {}): PartInfo | undefined => (l.k === "path" || l.k === "kept" ? undefined : KIND[l.k].part(part, l.v, c));

const knownOften = (v: string) => /^x[23]$/.test(v) || (/^\d+$/.test(v) && +v >= 0 && +v <= 28);
/** Keeps a sentence sensible after one of its words changes. */
export function tidy(l: Line): Line {
  if (l.k === "path" || l.k === "kept") return l;
  const v = { ...l.v };
  if (l.k === "own" && SQUARES.test(v.far)) { const n = +v.far.replace("x", ""); v.far = n < 2 ? "1" : n > MAX_RANGE ? "any" : `${v.far[0] === "x" ? "x" : ""}${n}`; }
  if (l.k === "own" && v.jump === "need" && v.far[0] !== "x") v.jump = "hop";
  if (l.k === "own" && (v.jump === "hop" || v.jump === "past") && v.far[0] === "x") v.jump = "need";
  if (l.k === "own" && v.jump === "take" && !L_JUMP.test(v.far) && v.far !== "1") v.does = "both";
  if (l.k === "own" && v.jump === "run" && v.does === "move") v.jump = "no";
  if (l.k === "own") {
    // A rest that's said the way an ability says it.
    if (v.often && (v.when ?? "any") === "any") v.when = v.often;
    delete v.often;
    if (REST.test(v.when)) v.when = restWord(v.when);
  }
  if (l.k === "place") {
    if (v.when === "hit") v.from = "new";
    if (v.when === "hit" && v.far !== "each") v.far = "next";
    if (isBack(v) && v.far === "each") v.far = "next";
    if (!isBack(v) || v.at === "free") delete v.at;
    if (v.far === "each") v.dir ??= "orth"; else delete v.dir;
  }
  if (v.dir === "N" || v.dir === "S" || v.dir?.includes(",")) v.dir = dirFrom(dirsOf(v.dir)) || "all";
  if (l.k === "attack" && v.when === "hit" && v.hit !== "taker") v.hit = "self";
  if (l.k === "attack" && v.when !== "hit" && v.hit === "taker") v.hit = "one";
  if (l.k === "guard" || l.k === "boost") {
    if (l.k === "guard") { if (canBreak(v)) v.strong ??= "holds"; else delete v.strong; }
    const sides = v.sides ? sidesText(v.gain, sidesIn(v.sides), v.strong === "once") : undefined;
    if (sides) v.sides = sides; else delete v.sides;
  }
  if (l.k === "stand" && v.n === "on") { v.from = "on"; v.n = "2"; }
  if (l.k === "stand" && (v.from === "on" || v.spot === "any")) delete v.spot;
  for (const p of Object.keys(v)) {
    const info = KIND[l.k].part(p, v, {});
    if (!info) continue;
    if (p === "often" && knownOften(v[p])) continue;
    if (info.range && EXACT.test(v[p])) {
      const [min, max] = rangeOf(v[p]);
      const works = +v[p].split("-")[0] >= 1 && min <= MAX_RANGE && (max === undefined || (max >= min && max <= MAX_RANGE));
      if (works && !(l.k === "attack" && p === "far")) v[p] = reachWord(v[p]);
      if (works) continue;
      v[p] = l.k === "attack" && p === "far" ? "1-3" : KIND[l.k].start[p] ?? "near";
    }
    if (info.options && !info.options.some((x) => x.value === v[p])) v[p] = info.options[0].value;
    if (info.pick) {
      const { pick } = info;
      let all = ids(v[p]).filter((id) => (id === TOOK ? !!pick.took : id === SELF ? !!pick.self : true));
      if (!pick.many) all = all.slice(0, 1);
      if (!all.length && pick.any === undefined) all = [pick.took ? TOOK : pick.self ? SELF : l.k === "place" ? "P" : "Q"];
      v[p] = all.join(",");
    }
  }
  // Who comes along is only said when it isn't the usual one.
  if (l.k === "team") for (const p of ["many", "room"]) if (v.then !== "along" || v[p] === BEFORE.team![p]) delete v[p];
  if (l.k === "team" && (!canCrush(v) || v.wall !== "crush")) delete v.wall;
  if (l.k === "team" && v.then === "mirror" && v.life === "one") v.who = SELF; else delete v.life;
  if (l.k === "magic" && (v.many === "one" || !charms(v))) delete v.many;
  if (v.kings === "no" || (l.k === "team" ? v.then !== "swap" || v.whose === "foes" : l.k !== "carry")) delete v.kings;
  return { ...l, v };
}

/** One of its words changed. What goes with the old one starts over. */
export function setPart(l: Line, part: string, value: string): Line {
  if (l.legacyShot) { const {legacyShot:_,...current}=l; l=current; }
  if (l.k === "own" && part === "far" && value === "steps") return pathFrom(l);
  const v = { ...l.v, [part]: value };
  if (l.k === "team" && part === "then" && l.v.then !== value) Object.assign(v, KIND.team.start, TEAM[value], { then: value });
  // Pushing an enemy is about any of them, until it's set otherwise.
  if (l.k === "team" && part === "whose" && v.then === "throw") v.who = value === "mine" ? v.who || "P" : v.who === "P" ? "" : v.who;
  if (l.k === "change" && part === "when" && l.v.when !== value) v.into = value === "cap" ? TOOK : value === "end" ? "Q,R,B,N" : value === "hit" ? "P" : "Q";
  if (l.k === "change" && part === "who" && l.v.who !== value) v.into = value === "taken" ? SELF : TOOK;
  if (l.k === "place" && part === "from" && isBack(v) && !isBack(l.v)) v.what = "";
  if (part === "gain" && value !== l.v.gain) delete v.sides;
  if (l.k === "attack" && part === "hit") {
    if (value === "self") v.often = "0";
    if (value === "pick") Object.assign(v, { reach: v.reach ?? "anywhere", often: v.often === "1" ? "0" : v.often });
    if (value === "line" && v.far === "board") v.far = "1-";
    if (value === "ring") v.far = "1-1"; else delete v.whose;
  }
  // Which move it follows is only for what happens in the same turn.
  if (part === "when" && !isWay(l) && value !== "after" && value !== "cap") for (const p of ["moveIds", "order", "count", "must"]) delete v[p];
  return tidy({ ...l, v });
}

/** The words of a sentence, those that can be changed marked with what they are. */
export function sayLine(l: Line, c: Context = {}, open = false): Word[] {
  if (l.k === "kept") return [abilityInWords(l.raw!).join(" ")];
  if (l.k === "path" && l.v.when === "then") return [...sayLine({ ...l, v: { ...l.v, when: "any" } }, c, open), " Only as an extra move after another one."];
  if (l.k === "path" && l.steps!.some(s=>s.stop||s.take)) return ["It follows ",l.steps!.map((s,i)=>`step ${i+1}: ${s.distance === "unlimited" ? "any distance" : s.distance+" squares"}${s.jumps?", jumping":", blocked by pieces"}${s.stop?", may stop here":""}${s.take?", may take here":""}`).join("; "),"."];
  if (l.k === "path") return [pathInWords({ steps: l.steps!, kind: DOES[l.v.does], condition: l.v.when === "first" ? "from-starting-square" : "none" }, isResting(l) ? wordsFor(line("own", { when: l.v.when }), "when") : undefined)];
  return KIND[l.k].say(l.v, open).flatMap((w): Word[] => {
    const info = KIND[l.k as keyof typeof KIND].part(w, l.v, c);
    return info ? [{ part: w, words: wordsOf(l, w, info, c) }] : w ? [w] : [];
  });
}
function wordsOf(l: Line, part: string, info: PartInfo, c: Context): string {
  const v = settingOf(l, part);
  if (info.pick) {
    if (l.k === "place" && l.v.when !== "hit") return bare(v, info.pick.any ?? "piece");
    return some(v, c, info.pick.any ?? "a piece", info.pick.self);
  }
  if (part === "often" && !info.options!.some((x) => x.value === v)) return `every ${v} turns`;
  return (info.options!.find((x) => x.value === v) ?? info.options![0]).words;
}
/** What one word of it says now, such as "a Pawn or a Knight". */
export const wordsFor = (l: Line, part: string, c: Context = {}): string | undefined => {
  const info = partOf(l, part, c);
  return info && wordsOf(l, part, info, c);
};
/** Its settings, in the order they're asked. */
export const partsOf = (l: Line): string[] => {
  const all = [...new Set(sayLine(l, {}, true).flatMap((w) => (typeof w === "string" ? [] : [w.part])))];
  // How far and which way are what a way to move is about.
  const first = l.k === "own" ? ["far", "dir", "jump", "whose", "does", "when"] : l.k === "team" ? ["then"] : [];
  // Which squares around it comes right under "Several at once", which brings that question up.
  const rest = all.filter((p) => !first.includes(p) && !(l.k === "place" && p === "dir")).flatMap((p) => (l.k === "place" && p === "far" && all.includes("dir") ? [p, "dir"] : [p]));
  return [...first.filter((p) => all.includes(p)), ...rest];
};
/** What a setting is on now. A distance or a rest is said in full, and the rest as its choice is called. */
export const valueOf = (l: Line, part: string, c: Context = {}): string => {
  const info = partOf(l, part, c), inFull = !!info?.range || part === "often" || (part === "far" && l.v.far !== "steps");
  const s = (inFull ? undefined : info?.options?.find((x) => x.value === settingOf(l, part))?.label) ?? wordsFor(l, part, c) ?? "";
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** The whole sentence as plain text. */
export const plainLine = (l: Line, c: Context = {}) => {
  const s = sayLine(l, c).map((w) => (typeof w === "string" ? w : w.words)).join("");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

// ── Into what the rules read ───────────────────────────────────────────────

const DOES = { both: "move-or-capture", move: "move-only", take: "capture-only" } as Record<string, MoveOption["kind"]>;
const step = (dir: StepDirAbs, distance: number | "unlimited", more: Partial<MoveStep> = {}): MoveStep => ({ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, ...more });
const bent = (n: number): MoveStep[] => [step("any-orth", n, { jumps: true }), { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true, captures: true }];

const HOPS: Record<string, Hop> = { hop: "behind", past: "past", take: "take", run: "run", mine: "through" };
export function optionsFrom(l: Line): MoveOption[] {
  const { v } = l, base = { ...(l.id ? { id: l.id } : {}), ...(v.when === "then" ? { later: true as const } : {}), kind: DOES[v.does], condition: v.when === "first" ? "from-starting-square" as const : "none" as const };
  if (l.k === "path") return [{ ...base, steps: l.steps!, ...(v.again === "yes" ? { again: true as const } : {}) }];
  if (v.far === "steps") return [];
  if (v.far === "LL") return [{ ...base, steps: bent(2), again: true }];
  if (L_JUMP.test(v.far)) return [{ ...base, steps: bent(v.far === "L3" ? 3 : 2) }];
  const one = (n: number | "unlimited", more?: Partial<MoveStep>) => stepDirs(v.dir).map((d) => ({ ...base, steps: [step(d, n, more)] }));
  if (v.far === "1") return one(1);
  const n = v.far === "any" ? "unlimited" as const : Number(v.far.replace("x", ""));
  const hop = HOPS[v.jump];
  if (hop) return one(n, { hop, ...((hop === "behind" || hop === "past") && v.whose && v.whose !== "any" ? { whose: v.whose as "mine" | "foes" } : {}), ...(v.far[0] === "x" ? { exact: true } : {}) });
  // Over anything, any distance or far: one way with every square on it.
  if (v.jump === "yes" && v.far[0] !== "x" && (n === "unlimited" || n > 5)) return one(n, { jumps: true, each: true });
  if (n === "unlimited") return one(n);
  if (v.far[0] === "x") return one(n, v.jump === "no" ? { exact: true } : { jumps: true, ...(v.jump === "need" ? { over: true } : {}) });
  if (v.jump === "no") return one(n);
  return Array.from({ length: n }, (_, i) => one(i + 1, i ? { jumps: true } : {})).flat();
}
/** The steps a sentence stands for, for someone who wants to set them one by one. */
function pathFrom(l: Line): Line {
  const [first] = optionsFrom(l);
  const s = first.steps.length > 1 ? first.steps : [
    { ...first.steps[0], distance: first.steps[0].distance === "unlimited" ? 1 : first.steps[0].distance, jumps: true, exact: undefined, over: undefined, hop: undefined, whose: undefined, each: undefined },
    { direction: { kind: "relative" as const, rel: "any-perp" as const }, distance: 1, jumps: true, captures: true },
  ];
  return { ...(l.id ? { id: l.id } : {}), k: "path", v: { does: l.v.does, when: l.v.when }, steps: s };
}

/** An attack that the older form already has: one enemy, over anything, ready every turn. */
function simpleShot(v: Line["v"]): boolean {
  if (v.moveIds || v.order || v.count || v.must) return false;
  if (v.hit !== "one" || v.when !== "turn" || v.often !== "1" || v.over === "no" || v.far === "board") return false;
  const [, max] = rangeOf(v.far);
  return max !== undefined && max <= 10;
}

const rest = (v: Line["v"]): Pick<Power, "every" | "times"> => (v.often[0] === "x" ? { every: 0, times: +v.often[1] } : { every: Number(v.often) });
const when = (v: Line["v"]): Pick<Power, "when"> => (v.when === "cap" ? { when: "take" } : v.when === "before" || v.when === "after" ? { when: v.when } : {});
const pieces = (v: string): Pick<Power, "pieces"> => (v ? { pieces: ids(v) } : {});
const side = (v: Line["v"]): Pick<Power, "whose"> => (v.whose === "foes" || v.whose === "both" ? { whose: v.whose } : {});
const ring = (v: Line["v"]): Pick<Power, "each" | "dir"> => (v.far === "each" ? { each: true, dir: v.dir || "orth" } : {});
const STILL = { reach: "next" as const, every: 1 };
const reach = (v: string): Pick<Power, "reach" | "min" | "max"> => {
  if (!EXACT.test(v)) return { reach: v as PowerReach };
  const [min, max] = rangeOf(v);
  return { reach: max ? "near" : "anywhere", ...(min > 1 ? { min } : {}), ...(max ? { max } : {}) };
};

/** The ability a sentence stands for. Nothing for one that's saved another way. */
export function powerFrom(l: Line): Power | undefined {
  const p = l.legacyShot ? undefined : barePowerFrom(l);
  return !p ? p : { ...p, ...(l.v.moveIds ? { moveIds: l.v.moveIds.split(",") } : {}), ...(l.v.order ? { order: +l.v.order } : {}), ...(l.v.count ? { count: +l.v.count } : {}), ...(l.v.must === "yes" ? { must: true as const } : {}), ...(l.k === "again" && l.v.use ? { use: l.v.use.split(",") } : {}) };
}
function barePowerFrom(l: Line): Power | undefined {
  const { v } = l;
  if (isResting(l)) {
    const options = optionsFrom(l);
    return options.length ? { does: "dash", reach: "next", ...rest({ often: v.when }), options } : undefined;
  }
  switch (l.k) {
    case "kept": return l.raw;
    case "attack": {
      if (v.when === "hit") return { does: "burst", ...STILL, hits: v.hit === "taker" ? "one" : "blast" };
      if (v.hit === "self") return { does: "blast", reach: "next", ...rest(v), ...when(v) };
      if (v.hit === "ring") return { does: "fire", reach: "line", ...rest(v), ...when(v), dir: "all", max: rangeOf(v.far)[1] ?? 1, hits: "ring", ...(v.whose === "both" ? { whose: "both" as const } : {}) };
      if (v.hit === "pick") return { does: "take", ...pieces(v.who), ...reach(v.reach), ...rest(v), ...when(v) };
      if (simpleShot(v)) return undefined;
      const [min, max] = rangeOf(v.far);
      if (v.far === "board") return { does: "fire", reach: "anywhere", ...rest(v), ...when(v), dir: "any", hits: v.hit as Power["hits"] };
      return { does: "fire", reach: "line", ...rest(v), ...when(v), dir: v.dir as Power["dir"], ...(min > 1 ? { min } : {}), ...(max ? { max } : {}), hits: v.hit as Power["hits"], ...(v.over === "no" && v.hit !== "line" ? { blocked: true as const } : {}) };
    }
    case "change":
      if (v.when === "end") return undefined;
      if (v.when === "turn") return { does: "become", reach: "next", ...rest(v), ...pieces(v.into) };
      if (v.when === "hit") return { does: "leave", ...STILL, ...pieces(v.into) };
      return { does: v.who === "taken" ? "bite" : "grow", ...STILL, ...pieces(v.into) };
    case "place":
      if (v.when === "hit") return { does: "leave", ...STILL, ...pieces(v.what), ...ring(v) };
      return { does: isBack(v) ? "return" : "summon", ...pieces(v.what), ...(v.far === "each" ? { reach: "next", ...ring(v) } : reach(v.far)), ...rest(v), ...when(v), ...(v.with === "yes" && canGift(v) ? { gifts: true as const } : {}),
        ...(!isBack(v) || v.from === "lost" ? {} : { whose: v.from === "any" ? "both" as const : "foes" as const }), ...(isBack(v) && v.at === "fell" ? { fell: true as const } : {}) };
    case "magic":
      return { does: v.does === "port" ? "teleport" : (v.does as Power["does"]), ...(v.does === "port" ? {} : pieces(v.who)), ...reach(v.far), ...rest(v), ...when(v), ...(charms(v) && v.turns && v.turns !== "2" ? { turns: +v.turns } : {}), ...(charms(v) && v.many === "all" ? { all: true as const } : {}) };
    case "guard": return { does: "boost", ...STILL, ...(v.who === "mine" ? {} : { whose: v.who as "self" | "both" }), gain: v.gain as Power["gain"], ...armorSides(v), ...(canBreak(v) && v.strong === "once" ? { breaks: true as const } : {}) };
    case "again": return { does: "again", reach: "next", ...rest(v), ...when(v), ...(v.next === "take" ? { only: "take" as const } : {}) };
    case "team":
      if (v.then === "castle") return { does: "castle", reach: "line", ...(v.often === "first" ? { every: 1 } : rest(v)), ...pieces(v.who), far: +v.far, ...(v.where === "beside" ? { beside: true as const } : {}), ...(v.often === "first" ? { first: true as const } : {}), ...(v.safe === "no" ? { bold: true as const } : {}) };
      if (v.then === "swap") return { does: "swap", ...pieces(v.who), ...reach(v.where), ...rest(v), ...side(v), ...(v.kings === "yes" ? { kings: true as const } : {}) };
      if (v.then === "throw" || v.then === "pull") return { does: "throw", reach: "next", ...rest(v), ...pieces(v.who), far: +v.far, ...(v.then === "pull" ? { pull: true as const } : {}), ...side(v), ...(canCrush(v) && v.wall === "crush" ? { crush: true as const } : {}) };
      if (v.then === "mirror" && v.life === "one") return { does: "mirror", ...STILL, pieces: [SELF], bound: true };
      return { does: v.then as "along" | "mirror", ...STILL, ...pieces(v.who), ...(v.many === "all" ? { all: true as const } : {}), ...(v.room === "near" ? { near: true as const } : {}) };
    case "carry": return { does: "swap", ...reach(v.far), ...rest(v), ...(v.who === "both" ? { whose: "both" as const } : {}), ...(v.kings === "yes" ? { kings: true as const } : {}) };
    case "block": return v.who === "foes" ? { does: "door", ...STILL } : undefined;
    case "boost": return { does: "boost", ...STILL, ...(v.who === "both" ? { whose: "both" as const } : {}), gain: v.gain as Power["gain"], ...armorSides(v) };
    default: return undefined;
  }
}

/** How a piece turns, if it does. */
const facesFrom = (l: Line | undefined): Faces | undefined =>
  !l || l.v.how === "ahead" ? undefined : l.v.how === "moved" ? { how: "moved" } : { how: "turn", ...(l.v.by === "any" ? {} : { by: +l.v.by as 1 | 2 }), ...(l.v.when === "after" ? { after: true as const } : {}) };
const sizeFrom = (l: Line | undefined): Size | undefined => SIZES.find((s) => s === l?.v.size);
const bodyOf = ({ faces: f, size }: PieceDef): Line[] => (f || size ? [line("body", { size: size ?? "one", how: f?.how ?? "ahead", ...(f?.how === "turn" ? { by: f.by ? String(f.by) : "any", when: f.after ? "after" : "instead" } : {}) })] : []);

/** The parts of a piece that its sentences decide. */
export type Built = Pick<PieceDef, "options" | "rangedCapture" | "promotes" | "abilities" | "immobile" | "special" | "falls" | "turnsOnly" | "defaultReserve" | "inFront" | "faces" | "size"> & { __rangedSource?: RangedAttack; __lines?: Line[] };

export function build(lines: Line[], structure: boolean): Built {
  const abilities = lines.flatMap((l) => powerFrom(l) ?? []).slice(0, MAX_ABILITIES);
  const kept = { ...(abilities.length ? { abilities } : {}), __lines: lines };
  if (structure) {
    const stand = lines.find((l) => l.k === "stand"), fall = lines.find((l) => l.k === "fall"), flip = lines.find((l) => l.k === "flip");
    const falls = flip ? "never" as const : fall?.v.how === "any" || fall?.v.how === "never" ? fall.v.how : undefined;
    return {
      immobile: true, options: [],
      ...(flip ? { special: "prism" as const, ...(flip.v.who === "foes" ? { turnsOnly: "foes" as const } : {}) } : {}),
      ...(falls ? { falls } : {}),
      ...(stand?.v.from === "beside" ? { defaultReserve: +stand.v.n, ...(stand.v.spot === "front" ? { inFront: true as const } : {}) } : {}),
      ...kept,
    };
  }
  const legacyShot=lines.find(l=>l.legacyShot)?.legacyShot;
  const bands = lines.filter((l) => l.k === "attack" && !l.legacyShot && simpleShot(l.v)).flatMap((l) => {
    const [minDistance, maxDistance] = rangeOf(l.v.far);
    return stepDirs(l.v.dir).map((direction) => ({ direction, minDistance, maxDistance: maxDistance! }));
  });
  const body = lines.find((l) => l.k === "body"), faces = facesFrom(body), size = sizeFrom(body);
  const into = [...new Set(lines.flatMap((l) => (l.k === "change" && l.v.when === "end" ? ids(l.v.into) : [])))];
  return {
    options: lines.filter((l) => isWay(l) && !isResting(l)).flatMap(optionsFrom),
    ...(legacyShot?{rangedCapture:legacyShot}:{}),
    ...(!legacyShot && bands.length ? { rangedCapture: { spec: { leaps: shotSquares(bands) }, timing: "replace" as const }, __rangedSource: { enabled: true, timing: "replace" as const, options: bands } } : {}),
    ...(into.length ? { promotes: into } : {}),
    ...(faces ? { faces } : {}),
    ...(size ? { size } : {}),
    ...kept,
  };
}

const UNIT: Record<string, Offset> = { N: { dr: -1, dc: 0 }, NE: { dr: -1, dc: 1 }, E: { dr: 0, dc: 1 }, SE: { dr: 1, dc: 1 }, S: { dr: 1, dc: 0 }, SW: { dr: 1, dc: -1 }, W: { dr: 0, dc: -1 }, NW: { dr: -1, dc: -1 } };
function shotSquares(bands: RangedAttack["options"]): Offset[] {
  const out = new Map<string, Offset>();
  for (const b of bands)
    for (const d of FAMILY[b.direction] ?? [b.direction])
      for (let n = b.minDistance; n <= b.maxDistance; n++) {
        const q = { dr: UNIT[d].dr * n, dc: UNIT[d].dc * n };
        out.set(`${q.dr},${q.dc}`, q);
      }
  return [...out.values()];
}

/** Removing a move also removes its explicitly linked abilities; never turn those into global ones. */
export function withoutLine(lines:Line[],index:number):Line[] {
 const id=isWay(lines[index])?lines[index].id:undefined;
 return lines.filter((l,i)=>i!==index&&(!id||!l.v.moveIds?.split(',').includes(id)&&!l.v.use?.split(',').includes(id)));
}

/** What still has to be put right, or null. */
export function problemWith(lines: Line[], structure: boolean): string | null {
  if(abilityCount(lines)>MAX_ABILITIES) return `A piece has room for ${MAX_ABILITIES} abilities${lines.some(isResting)?", and a move that rests is one of them.":"."}`;
  const extras = lines.flatMap(l=>powerFrom(l)??[]).filter(p=>p.order !== undefined);
  if (extras.reduce((n,p)=>n+(p.count??1),0)>3) return "A turn can have up to three extra actions.";
  if (lines.flatMap(l=>powerFrom(l)??[]).some(p=>p.moveIds?.some(id=>!lines.some(l=>isWay(l)&&l.id===id)))) return "Choose an existing move for this ability.";
  if (lines.some(l=>l.k==="path"&&l.steps?.some(s=>s.stop||s.take)) && lines.some(l=>l.k==="body"&&l.v.size!=="one")) return "Intermediate landings currently need a piece on one square.";
  if (structure) return lines.some((l) => isAbility(l)) ? null : "Pick what it does.";
  const ways = lines.filter(isWay);
  if (!ways.length) return "Pick how it moves.";
  if (ways.every((w) => w.v.when === "then")) return "Every move here is an extra one. It needs one to start with.";
  const used = lines.flatMap((l) => (l.k === "again" && l.v.use ? l.v.use.split(",") : []));
  if (used.some((id) => !ways.some((w) => w.id === id))) return "Choose an existing move for its extra move.";
  const idle = ways.findIndex((w) => w.v.when === "then" && !used.includes(w.id ?? ""));
  if (idle >= 0) return `Move ${idle + 1} is only an extra move, and nothing leads to it yet. Add it under "Then" of another move, or let it start a turn.`;
  for (const w of ways) for (const opt of optionsFrom(w)) {
    const { error } = compileOption(opt);
    if (error) return error;
  }
  if (ways.some(isResting) && lines.filter((l) => powerFrom(l)).length > MAX_ABILITIES) return `A piece has room for ${MAX_ABILITIES} abilities, and a move that rests is one of them.`;
  const twice = (test: (l: Line) => boolean) => lines.filter(test).length > 1;
  if (twice((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "self") || twice((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "taken")) return "It can change in only one way when it takes a piece.";
  if (lines.some((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "self") && lines.some((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "taken")) return "When it takes a piece, either it changes or the other one does.";
  if (twice((l) => powerFrom(l)?.does === "burst")) return "It can blow up in only one way when it's taken.";
  if (lines.some((l) => l.k === "own" && l.v.jump === "take" && l.v.far !== "1") && lines.some((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "taken")) return "What it jumps over is taken for good, so it can't turn into something.";
  if (lines.some((l) => l.k === "own" && l.v.jump === "run" && l.v.far !== "1") && lines.some((l) => l.k === "change" && l.v.when === "cap" && l.v.who === "taken")) return "What it runs over is taken for good, so it can't turn into something.";
  if (twice((l) => powerFrom(l)?.does === "leave")) return "It can leave only one thing when it's taken.";
  if (lines.some((l) => l.k === "team" && l.v.then === "mirror" && l.v.life === "one")) {
    if (lines.some((l) => l.k === "own" && (l.v.jump === "take" || l.v.jump === "run") && l.v.far !== "1")) return "Two that share one life take only where they land, not what they go over.";
    if (lines.some((l) => l.k === "change" && l.v.when === "cap")) return "Two that share one life can't change anything when they take a piece.";
  }
  if (twice((l) => l.k === "team" && (l.v.then === "along" || l.v.then === "mirror"))) return "Only one piece can move along with it.";
  const body = lines.find((l) => l.k === "body"), size = sizeFrom(body);
  if (size) {
    const not = lines.find((l) => (l.k === "change" && l.v.when === "end") || NOT_BIG.has(powerFrom(l)?.does as Power["does"]));
    if (not) return `Only a piece on one square can do this: "${plainLine(not)}"`;
    const def = { facesForward: true, size, faces: facesFrom(body) } as PieceDef, still = ways.find((l) => !takesIt(def, l));
    if (still) return isTrain(def) ? `Two squares in a line that face the way they last moved go only straight, like a train. This doesn't: "${plainLine(still)}"` : `A piece this big can't go this way: "${plainLine(still)}"`;
  }
  if (lines.flatMap((l) => powerFrom(l) ?? []).some((p) => !knownPower(p))) return "One of its abilities doesn't work yet. Try other words.";
  return null;
}

/** Whether a big piece gets anywhere that way, with nothing around it. */
function takesIt(def: PieceDef, l: Line): boolean {
  let any = false;
  const ways = optionsFrom(l).map(({ steps, ...o }) => {
    const { spec } = compileOption({ ...o, steps });
    return { spec: { ...spec, leaps: spec.leaps?.map(({ over: _, ...q }) => q) }, move: true, capture: true };
  });
  goBig(ways, def, { r: 0, c: 0 }, shapeOf(sizeOf(def)!, 0), 0, () => FREE, () => { any = true; });
  return any;
}

// ── And back ───────────────────────────────────────────────────────────────

/** The same value whatever order its keys are in, with nothing for what isn't there. */
const flat = (x: unknown): string =>
  Array.isArray(x) ? `[${x.map(flat).join()}]`
    : x && typeof x === "object" ? `{${Object.entries(x).filter(([, y]) => y !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, y]) => `${k}:${flat(y)}`).join()}}`
    : JSON.stringify(x ?? null);
const samePower = (a: Power | undefined, b: Power) => {
  const norm = (p: Power) => ({ ...p, min: p.min === 1 ? undefined : p.min, blocked: p.hits === "line" ? undefined : p.blocked, pieces: p.pieces?.length ? p.pieces : undefined, ...(p.times ? { every: 0 } : {}) });
  return !!a && flat(norm(a)) === flat(norm(b));
};

/** The sentence for an ability, or one that only keeps it. */
export function lineFor(p: Power, structure = false): Line {
  const often = p.times ? `x${p.times}` : String(p.every), who = p.pieces?.join(",") ?? "", at = p.when === "take" ? "cap" : (p.when ?? "turn");
  const far = (p.min || p.max) && p.reach !== "next" ? `${p.min ?? 1}-${p.max ?? (p.reach === "near" ? 3 : "")}` : p.reach;
  const made: Line | undefined = (() => {
    switch (p.does) {
      case "blast": return line("attack", { when: at, hit: "self", often });
      case "take": return line("attack", { when: at, hit: "pick", who, reach: far, often });
      case "fire": if (p.hits === "ring") return line("attack", { when: at, hit: "ring", often, far: `1-${p.max}`, whose: p.whose ?? "foes" });
        return line("attack", { when: at, hit: p.hits!, often, over: p.blocked ? "no" : "yes", dir: p.dir === "any" ? "orth" : p.dir!, far: p.dir === "any" ? "board" : `${p.min ?? 1}-${p.max ?? ""}` });
      case "grow": return line("change", { when: "cap", who: "self", into: who });
      case "bite": return line("change", { when: "cap", who: "taken", into: who });
      case "leave": return p.each ? line("place", { when: "hit", what: who, far: "each", dir: p.dir! }) : line("change", { when: "hit", into: who });
      case "dash": {
        const ways = waysFrom(p.options!);
        return ways.length === 1 ? { ...ways[0], v: { ...ways[0].v, when: often } } : undefined;
      }
      case "become": return line("change", { when: "turn", into: who, often });
      case "summon": return line("place", { when: at, from: "new", what: who, far: p.each ? "each" : far, ...(p.each ? { dir: p.dir! } : {}), often, with: p.gifts ? "yes" : "no" });
      case "return": return line("place", { when: at, from: p.whose === "foes" ? "theirs" : p.whose === "both" ? "any" : "lost", what: who, far, often, ...(p.fell ? { at: "fell" } : {}) });
      case "burst": return line("attack", { when: "hit", hit: p.hits === "one" ? "taker" : "self" });
      case "again": return line("again", { when: at, next: p.only ?? "any", often });
      case "freeze":
      case "shield":
      case "turn": return line("magic", { when: at, does: p.does, who, far, often, ...(p.turns && p.turns !== 2 ? { turns: String(p.turns) } : {}), ...(p.all ? { many: "all" } : {}) });
      case "teleport": return line("magic", { when: at, does: "port", far, often });
      case "swap": return structure ? line("carry", { who: p.whose ?? "mine", far, often, ...(p.kings ? { kings: "yes" } : {}) }) : line("team", { then: "swap", who, where: far, often, ...(p.whose ? { whose: p.whose } : {}), ...(p.kings ? { kings: "yes" } : {}) });
      case "throw": return line("team", { then: p.pull ? "pull" : "throw", who, far: String(p.far), often, ...(p.whose ? { whose: p.whose } : p.pull ? { whose: "mine" } : {}), ...(p.crush ? { wall: "crush" } : {}) });
      case "castle": return line("team", { then: "castle", who, far: String(p.far), where: p.beside ? "beside" : "line", often: p.first ? "first" : often, safe: p.bold ? "no" : "yes" });
      case "along":
      case "mirror": return line("team", { then: p.does, who, ...(p.bound ? { life: "one" } : {}), ...(p.all ? { many: "all" } : {}), ...(p.near ? { room: "near" } : {}) });
      case "door": return line("block", { who: "foes" });
      case "boost": return !structure || p.whose === "self" ? line("guard", { who: p.whose ?? "mine", gain: p.gain!, ...(p.breaks ? { strong: "once" } : {}), ...(p.sides ? { sides: p.sides } : {}) }) : line("boost", { who: p.whose ?? "mine", gain: p.gain!, ...(p.sides ? { sides: p.sides } : {}) });
    }
  })();
  return made && samePower(powerFrom(made), (({moveIds:_,order:_o,count:_c,must:_m,use:_u,...rest})=>rest)(p)) ? made : { k: "kept", v: {}, raw: p };
}

/** The ways a piece moves as sentences. Those that differ only in direction are one, and so are a step
 *  and the jumps over 2, 3 and more squares that go with it. */
export function waysFrom(options: MoveOption[]): Line[] {
  type Found = { v: Record<string, string>; dirs: string[] };
  const out: (Line | Found)[] = [];
  const isFound = (x: Line | Found): x is Found => "dirs" in x;
  // One without a distance goes nowhere.
  for (const opt of options.filter((x) => x.steps.every((s) => s.distance))) {
    const v = { does: Object.keys(DOES).find((k) => DOES[k] === opt.kind) ?? "both", when: opt.later ? "then" : opt.condition === "none" ? "any" : "first" };
    if (opt.id || opt.later || opt.steps.some(s=>s.stop||s.take)) {
      const existing=out.find(x=>!isFound(x)&&x.id===opt.id&&opt.id);
      if(existing) continue;
      out.push({...(opt.id?{id:opt.id}:{}),k:"path",v:{...v,...(opt.again?{again:"yes"}:{})},steps:opt.steps});continue;
    }
    const [s] = opt.steps;
    if (opt.steps.length > 1 || opt.again) {
      const squares = (steps: MoveStep[]) => flat((compileOption({ ...opt, again: undefined, steps }).spec.leaps ?? []).map((q) => `${q.dr},${q.dc};${q.via?.length ?? 0}`).sort());
      const own = squares(opt.steps), far = own === squares(bent(2)) ? (opt.again ? "LL" : "L") : own === squares(bent(3)) && !opt.again ? "L3" : null;
      out.push(far ? line("own", { ...v, far }) : { k: "path", v: { ...v, ...(opt.again ? { again: "yes" } : {}) }, steps: opt.steps });
      continue;
    }
    if (s.direction.kind !== "absolute") continue;
    const hop = !s.jumps && s.hop, n = s.distance === "unlimited" ? (s.jumps && !s.each ? 1 : "any") : s.each && s.distance >= MAX_RANGE ? "any" : s.distance;
    const far = n === "any" ? "any" : n === 1 ? "1" : (s.jumps && !s.each) || s.exact ? `x${n}` : String(n);
    const jump = hop ? Object.keys(HOPS).find((k) => HOPS[k] === hop)! : n === 1 || !s.jumps ? "no" : s.each ? "yes" : s.over ? "need" : "yes";
    // Further than a sentence goes, so it stays as its own steps.
    if (typeof n === "number" && n > MAX_RANGE) { out.push({ k: "path", v, steps: opt.steps }); continue; }
    const its = { ...v, far, jump, ...(hop && s.whose ? { whose: s.whose } : {}) }, dirs = FAMILY[s.direction.dir] ?? [s.direction.dir];
    const same = out.find((x): x is Found => isFound(x) && flat(x.v) === flat(its) && !x.dirs.some((d) => dirs.includes(d)));
    if (same) same.dirs.push(...dirs); else out.push({ v: its, dirs: [...dirs] });
  }
  // One square, and jumps of exactly 2, 3 and so on the same way: up to that many, over anything.
  const jumps = (x: Found, far: string) => (y: Line | Found): y is Found => isFound(y) && flat(y.v) === flat({ ...x.v, far, jump: "yes" }) && flat([...y.dirs].sort()) === flat([...x.dirs].sort());
  for (const x of out) {
    if (!isFound(x) || x.v.far !== "1") continue;
    let n = 1;
    while (out.some(jumps(x, `x${n + 1}`))) out.splice(out.findIndex(jumps(x, `x${++n}`)), 1);
    if (n > 1) x.v = { ...x.v, far: n >= MAX_RANGE ? "any" : String(n), jump: "yes" };
  }
  return out.map((x) => (isFound(x) ? line("own", { ...x.v, dir: dirFrom(x.dirs) }) : x));
}

function shotsFrom(def: PieceDef): Line[] {
  const leaps = def.rangedCapture?.spec.leaps ?? [];
  if (!leaps.length) return [];
  const far = new Map<string, number[]>();
  for (const q of leaps) {
    const n = Math.max(Math.abs(q.dr), Math.abs(q.dc));
    const d = Object.keys(UNIT).find((k) => UNIT[k].dr * n === q.dr && UNIT[k].dc * n === q.dc);
    if (d) far.set(d, [...new Set([...(far.get(d) ?? []), n])].sort((a, b) => a - b));
  }
  // The same distances in several directions are one sentence.
  const bands = new Map<string, string[]>();
  for (const [d, ns] of far) {
    for (let i = 0; i < ns.length; ) {
      let j = i;
      while (ns[j + 1] === ns[j] + 1) j++;
      const k = `${ns[i]}-${ns[j]}`;
      bands.set(k, [...(bands.get(k) ?? []), d]);
      i = j + 1;
    }
  }
  return [...bands].map(([range, dirs]) => line("attack", { far: range, dir: dirFrom(dirs) }));
}

/** An older piece, or a new one, as its sentences. */
export function linesOf(def: PieceDef): { structure: boolean; lines: Line[] } {
  // Some pieces were saved with a step that had no distance. It goes nowhere.
  if (def.options?.some((o) => o.steps.some((s) => !s.distance))) def = { ...def, options: def.options.filter((o) => o.steps.every((s) => s.distance)) };
  const structure = !!def.immobile;
  const saved = (def as Built).__lines;
  if (Array.isArray(saved) && saved.every(sound) && sameRules(build(saved, structure), def)) return { structure, lines: saved };
  const abilities = abilitiesOf(def).map((p) => {
    const l=lineFor(p, structure);
    return {...l,v:{...l.v,...(p.moveIds?{moveIds:p.moveIds.join(",")}:{}),...(p.order?{order:String(p.order)}:{}),...(p.count?{count:String(p.count)}:{}),...(p.must?{must:"yes"}:{}),...(p.use?{use:p.use.join(",")}:{})}};
  });
  if (structure) {
    const flip = def.special === "prism" ? [line("flip", { who: def.turnsOnly ?? "both" })] : [];
    const lines = [...flip, ...abilities];
    return {structure,lines:[...(lines.length?lines:[line("block")]),line("stand",def.defaultReserve?{n:String(def.defaultReserve),...(def.inFront?{spot:"front"}:{})}:{from:"on"}),line("fall",{how:def.falls??"side"})]};
  }
  const proposed: Line[] = [
    ...waysFrom(def.options ?? []), ...shotsFrom(def), ...abilities,
    ...(def.promotes?.length ? [line("change", { when: "end", into: def.promotes.join(",") })] : []), ...bodyOf(def),
  ];
  if(sameRules(build(proposed,false),def)) return {structure,lines:proposed};
  // Exact source paths keep older representations, including order and unlimited jumps.
  const paths:Line[]=(def.options??[]).map(o=>({k:"path",...(o.id?{id:o.id}:{}),v:{does:Object.keys(DOES).find(k=>DOES[k]===o.kind)??"both",when:o.later?"then":o.condition==="from-starting-square"?"first":"any",...(o.again?{again:"yes"}:{})},steps:o.steps}));
  const shown=shotsFrom(def);
  const shots=def.rangedCapture ? [{...(shown[0]??line("attack")),legacyShot:def.rangedCapture}] : [];
  return { structure, lines:[...paths,...shots,...abilities,...(def.promotes?.length?[line("change",{when:"end",into:def.promotes.join(",")})]:[]),...bodyOf(def)] };
}
const sound = (l: Line) => !!l && (l.k === "kept" ? !!knownPower(l.raw) : l.k === "path" ? Array.isArray(l.steps) : l.k in KIND) && !!l.v && typeof l.v === "object";
/** Whether two sets of rules are the same, however they were written down. */
export const sameRules = (a: Partial<PieceDef>, b: Partial<PieceDef>) => {
  const key = (d: Partial<PieceDef>) => flat([d.options ?? [], d.rangedCapture?.spec.leaps?.map((q) => `${q.dr},${q.dc}`).sort(), d.promotes ?? [], abilitiesOf(d as PieceDef), !!d.immobile, d.special, d.falls, d.turnsOnly, d.defaultReserve, d.inFront, d.faces, d.size]);
  return key(a) === key(b);
};

/** Every piece that one can turn into or be, for a choice of them. */
export const BRINGABLE: PieceId[] = ALL_BUILTIN_IDS.filter((id) => canBeBrought(PIECE_LIBRARY[id]));

/** What a normal piece fills in when someone starts from it. */
export const START_WAYS: Record<string, Line[]> = {
  K: [line("own")],
  Q: [line("own", { far: "any" })],
  R: [line("own", { far: "any", dir: "orth" })],
  B: [line("own", { far: "any", dir: "diag" })],
  N: [line("own", { far: "L" })],
  P: [line("own", { does: "move", dir: "fwd" }), line("own", { does: "move", far: "2", dir: "fwd", when: "first" }), line("own", { does: "take", dir: "fdiag" })],
};
export const FAR_END = () => line("change", { when: "end", into: "Q,R,B,N" });
/** The piece whose moves these still are, or none once a word has changed. */
export const stillLike = (lines: Line[]): string | undefined => {
  const now = flat(lines.filter(isWay));
  return Object.keys(START_WAYS).find((id) => flat(START_WAYS[id]) === now);
};
