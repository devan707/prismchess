/**
 * Proves that `core.ts` plays the same game as `moves.ts`.
 *
 *   bun src/game/ai/coreCheck.ts [seconds] [seed] [abilities to see more of, such as dash,summon]
 *
 * Plays random games on the built-in games and on made-up boards full of
 * random pieces, some of them with squares cut out, and at every position compares the full list of legal moves,
 * the board after a move, whose turn it is, and check. Run it after any change
 * to `moves.ts`; it prints the first differences it finds and exits 1.
 * `tests/every-ability.test.ts` mixes the pieces that players can really make, and checks more than this.
 */
import type { Design, GameRules, GameState, Hop, Move, PieceDef, PieceId } from "../types";
import { SIDES, wayOf } from "../facing";
import { allLegalMoves, applyMoveToState, inCheck } from "../moves";
import { applyMove, gameStatus, initialStateFromDesign, onlyBareKings } from "../rules";
import { BUILTIN_GAMES } from "../library";
import { canBeKing, ruledWinner, withRules } from "../game-rules";
import { ALL_BUILTIN_IDS, PIECE_LIBRARY } from "../pieces";
import { MAX_SIDE } from "../squares";
import type { MoveOption, MoveStep, StepDirAbs } from "../customMovement";
import { MAX_EVERY, hasSides, POWERS, REACHES, SELF, sidesText, TOOK, TRAITS, dashesOf, isPowerMove, isTrait, knownPower, sharesLife, type Power, type PowerAction, type PowerReach } from "../powers";
import { bodyAt, cellsOf, shapeOf, sizeOf, SIZES } from "../big";
import { K_DASH, Position, RAISED, Rules, coreKey, coreSupports, moveKeyOf, typeOf, colorOf, waitIn, frozenOf, shieldOf } from "./core";

let seed = (import.meta.main && Number(process.argv[3] ?? 1) | 0) || 1;
/** Starts the random numbers over, so a game that went wrong can be played again. */
export const reseed = (n: number) => { seed = n | 0 || 1; };
export const rnd = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
export const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];

/** Goes a set distance or not at all, and only when nothing is in the way. */
const exactly = (
  dir: "any-orth" | "any-diag" | "any-8" | "N" | "NE",
  distance: number,
  over: Partial<MoveOption> = {},
): MoveOption => ({
  kind: "move-or-capture",
  condition: "none",
  steps: [
    { direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, exact: true },
  ],
  ...over,
});
const hop = (dir: "N" | "any-diag" | "any-orth", distance: number, more: Partial<MoveOption> = {}): MoveOption => ({
  kind: "move-or-capture",
  condition: "none",
  steps: [{ direction: { kind: "absolute", dir }, distance, jumps: true, over: true, captures: true }],
  ...more,
});
/** Goes over the first piece in its way. */
const over = (hop: Hop, dir: StepDirAbs, distance: number | "unlimited", more: Partial<MoveStep> = {}, kind: MoveOption["kind"] = "move-or-capture"): MoveOption => ({
  kind, condition: "none", steps: [{ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true, hop, ...more }],
});
/** Two steps with nothing in the way, or only at the turn. */
const lame = (a: StepDirAbs, n: number, m: number, jumpsSecond = false): MoveOption => ({
  kind: "move-or-capture", condition: "none", steps: [
    { direction: { kind: "absolute", dir: a }, distance: n, jumps: false, captures: true },
    { direction: { kind: "relative", rel: "any-perp" }, distance: m, jumps: jumpsSecond, captures: true },
  ],
});
const BASE_PIECES: PieceDef[] = [
  { id: "u:grass", name: "Grasshopper", glyph: "g", options: [over("behind", "any-8", "unlimited"), over("past", "N", 4, { whose: "mine" }, "move-only")] },
  { id: "u:cannon", name: "Cannon", glyph: "c", options: [exactly("any-orth", 1, { kind: "move-only" }), over("past", "any-orth", "unlimited", {}, "capture-only"), over("past", "any-diag", 3, { exact: true, whose: "foes" })] },
  { id: "u:checker", name: "Checker", glyph: "k", options: [over("take", "any-diag", 2), over("take", "any-orth", "unlimited"), over("take", "N", 3, { exact: true }), exactly("any-diag", 1, { kind: "move-only" })] },
  { id: "u:truck", name: "Truck", glyph: "t", options: [over("run", "any-orth", "unlimited"), over("run", "any-diag", 3, { exact: true }), over("run", "NE", 4, {}, "capture-only"), over("run", "NW", 4, {}, "move-only")] },
  { id: "u:horse", name: "Horse", glyph: "h", options: [lame("any-orth", 1, 1), lame("any-orth", 2, 1, true), lame("any-diag", 1, 2)] },
  {
    id: "u:zebra",
    name: "Zebra",
    glyph: "z",
    options: [
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          { captures: true, direction: { kind: "absolute", dir: "N" }, distance: 3, jumps: true },
          {
            captures: true,
            direction: { kind: "relative", rel: "any-perp" },
            distance: 2,
            jumps: true,
          },
        ],
      },
      {
        kind: "move-only",
        condition: "from-starting-square",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 2,
            jumps: false,
          },
        ],
      },
    ],
  },
  {
    id: "u:treb",
    name: "Trebuchet",
    glyph: "t",
    pointsOverride: 8,
    options: [
      {
        kind: "move-only",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 1,
            jumps: false,
          },
        ],
      },
    ],
    rangedCapture: {
      timing: "replace",
      spec: {
        leaps: [4, 5].flatMap((k) => [
          { dr: k, dc: 0 },
          { dr: -k, dc: 0 },
          { dr: 0, dc: k },
          { dr: 0, dc: -k },
        ]),
      },
    },
  },
  {
    id: "u:mix",
    name: "Mixed",
    glyph: "m",
    options: [
      {
        kind: "capture-only",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-diag" },
            distance: "unlimited",
            jumps: false,
          },
        ],
      },
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-8" },
            distance: 1,
            jumps: false,
          },
        ],
      },
      {
        kind: "capture-only",
        condition: "from-starting-square",
        steps: [
          {
            captures: true,
            direction: { kind: "absolute", dir: "any-orth" },
            distance: 3,
            jumps: false,
          },
        ],
      },
    ],
  },
  // Hops only when there's a piece to hop over.
  {
    id: "u:hopper",
    name: "Hopper",
    glyph: "h",
    options: [
      hop("N", 2, { kind: "move-only" }),
      hop("any-diag", 3),
      hop("any-orth", 2, { kind: "capture-only", condition: "from-starting-square" }),
      exactly("any-8", 1),
    ],
  },
  { id: "u:strider", name: "Strider", glyph: "s", options: [exactly("any-orth", 2)] },
  // A knight's jump, over and over in one line.
  { id: "u:rider", name: "Rider", glyph: "r", options: [{ kind: "move-or-capture", condition: "none", again: true, steps: [{ direction: { kind: "absolute", dir: "any-orth" }, distance: 2, jumps: true, captures: true }, { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true, captures: true }] }] },
  {
    id: "u:marcher",
    name: "Marcher",
    glyph: "m",
    options: [
      exactly("N", 3, { kind: "move-only" }),
      exactly("NE", 2, { kind: "capture-only" }),
      exactly("any-8", 3, { condition: "from-starting-square" }),
      // Reaches some of the same squares another way.
      {
        kind: "move-or-capture",
        condition: "none",
        steps: [
          {
            direction: { kind: "absolute", dir: "any-diag" },
            distance: 2,
            jumps: false,
            captures: true,
          },
        ],
      },
    ],
  },
];
/** Each piece the old way and turned to face its opponent. */
const TEST_PIECES: PieceDef[] = [
  ...BASE_PIECES,
  ...BASE_PIECES.map((p) => ({ ...p, id: `${p.id}f`, facesForward: true as const })),
  {
    id: "u:lance",
    name: "Lance",
    glyph: "l",
    facesForward: true,
    movement: { leaps: [{ dr: 1, dc: 1 }], slides: [{ dr: -1, dc: 0 }] },
    capture: { slides: [{ dr: -1, dc: 1, max: 3 }], leaps: [{ dr: -2, dc: 1 }] },
    rangedCapture: {
      spec: {
        leaps: [
          { dr: -3, dc: 0 },
          { dr: -1, dc: -2 },
        ],
      },
      timing: "replace",
    },
  },
  // Pawns that also throw.
  {
    id: "u:snowman",
    name: "Snowman",
    glyph: "s",
    special: "pawn",
    facesForward: true,
    rangedCapture: { spec: { leaps: [{ dr: -2, dc: 0 }] }, timing: "replace" },
  },
  {
    id: "u:thrower",
    name: "Thrower",
    glyph: "h",
    special: "pawn",
    rangedCapture: {
      spec: {
        leaps: [
          { dr: 1, dc: 1 },
          { dr: -3, dc: 0 },
          { dr: 0, dc: 2 },
        ],
      },
      timing: "replace",
    },
  },
];

/** Things that never move, the way a player can make them. */
const STRUCTURES: PieceDef[] = [
  { id: "u:tower", name: "Tower", glyph: "t", immobile: true, falls: "any", abilities: [{ does: "boost", reach: "next", every: 1, gain: "far" }, { does: "boost", reach: "next", every: 1, gain: "shot", whose: "both" }] },
  { id: "u:wall", name: "Wall", glyph: "w", immobile: true, inFront: true, abilities: [{ does: "boost", reach: "next", every: 1, gain: "front" }] },
  { id: "u:gate", name: "Gate", glyph: "g", immobile: true, falls: "never", abilities: [{ does: "door", reach: "next", every: 1 }] },
  { id: "u:gate2", name: "Gate", glyph: "g", immobile: true, abilities: [{ does: "door", reach: "next", every: 1 }, { does: "leave", reach: "next", every: 1, pieces: ["P"] }] },
  { id: "u:ferry", name: "Ferry", glyph: "f", immobile: true, falls: "any", abilities: [{ does: "swap", reach: "near", every: 2, whose: "both" }] },
  { id: "u:lamp", name: "Lamp", glyph: "l", immobile: true, falls: "never", special: "prism", turnsOnly: "foes" },
];
const QUEEN: MoveOption = { kind: "move-or-capture", condition: "none", steps: [{ direction: { kind: "absolute", dir: "any-8" }, distance: "unlimited", jumps: false, captures: true }] };
/** Kinds of abilities to look at more often. "big" is for pieces on more than one square. */
const asked = (import.meta.main && process.argv[4]?.split(",")) || [], manyBig = asked.includes("big"), manyBreak = asked.includes("breaks");
const favored = asked.filter((x) => x !== "big" && x !== "breaks" && x !== "run" && x !== "twins") as Power["does"][];
/** An ability with every setting picked at random. */
function anyAbility(some: PieceId[]): Power {
  const does = favored.length && rnd() < 0.6 ? pick(favored) : pick([...Object.keys(POWERS), ...Object.keys(TRAITS), "fire", "fire", "castle", "throw", "grow", "bite", "burst", "again", "again", "dash", "dash", "dash", "summon"]) as Power["does"];
  const named = some.length ? some : ["P"];
  const every = pick([0, 1, 1, 1, 2, 3, 5]);
  const p: Power = { does, reach: pick(Object.keys(REACHES) as PowerReach[]), every: isTrait(does) ? 1 : every };
  if (!isTrait(does) && rnd() < 0.2) p.times = pick([2, 3]);
  if (does === "fire") {
    Object.assign(p, { dir: pick(["orth", "diag", "all", "fwd", "any", "back", "side", "fdiag", "bdiag", "N,E", "SW,W,NE"]), hits: pick(["one", "line", "blast"]) });
    if (rnd() < 0.7) p.min = pick([1, 1, 2, 3]);
    if (rnd() < 0.7) p.max = (p.min ?? 1) + pick([0, 1, 2, 4]);
    if (rnd() < 0.4) p.blocked = true;
    if (rnd() < 0.4) p.when = pick(["before", "after", "take"]);
  } else if (!isTrait(does) && rnd() < 0.3) p.when = pick(["take", "after"]);
  if (does === "castle" || does === "throw") {
    p.far = pick([1, 2, 3, 5]);
    delete p.when;
    if (rnd() < 0.5) p.beside = true;
    if (rnd() < 0.5) p.first = true;
    if (rnd() < 0.5) p.bold = true;
  }
  if (does !== "fire" && !isTrait(does) && rnd() < 0.4) {
    if (rnd() < 0.6) p.min = pick([1, 2, 3]);
    if (rnd() < 0.6) p.max = (p.min ?? 1) + pick([0, 1, 3]);
  }
  if (does === "summon" && rnd() < 0.5) p.gifts = true;
  if (does === "return" && rnd() < 0.7) Object.assign(p, pick([{}, { whose: "foes" }, { whose: "both" }]), rnd() < 0.6 ? { fell: true } : {});
  if ((does === "summon" || does === "leave") && rnd() < 0.5) Object.assign(p, { each: true, dir: pick(["orth", "diag", "all", "fwd", "N,E", "SW,W,NE"]) });
  if (does === "dash") {
    const from = BASE_PIECES.flatMap((x) => x.options ?? []).filter((o) => o.condition === "none");
    Object.assign(p, { every: pick([0, 2, 2, 3, 5]), options: Array.from({ length: pick([1, 1, 2]) }, () => (rnd() < 0.4 ? QUEEN : pick(from))) });
    if (rnd() < 0.2) p.times = pick([2, 3]);
    return p;
  }
  if ((does === "swap" || does === "throw") && rnd() < 0.5) p.whose = pick(["both", "foes"]);
  if (does === "swap" && p.whose !== "foes" && rnd() < 0.6) p.kings = true;
  if (does === "throw" && rnd() < 0.4) {
    p.pull = true;
    p.far = pick([2, 3, 5, 8]);
  } else if (does === "throw" && p.whose && rnd() < 0.5) p.crush = true;
  if ((does === "freeze" || does === "shield") && rnd() < 0.4) p.all = true;
  if ((does === "freeze" || does === "shield") && rnd() < 0.6) p.turns = pick([1, 3, 5, 6]);
  if (does === "burst") p.hits = pick(["one", "blast"]);
  if (does === "again") {
    p.when = pick(["take", "take", "after"]);
    if (rnd() < 0.6) p.only = "take";
    p.every = pick([1, 1, 0, 2, 3]);
    if (rnd() < 0.2) p.times = pick([2, 3]);
  }
  if (does === "boost") Object.assign(p, { gain: pick(["far", "shot", "front"]), ...(rnd() < 0.5 ? { whose: pick(["both", "self"]) } : {}), ...(manyBreak && rnd() < 0.7 ? { gain: "front", whose: "self" } : {}) });
  if (does === "boost" && p.gain === "front" && p.whose === "self" && rnd() < 0.7) p.breaks = true;
  if (does === "boost" && p.whose === "self" && !p.breaks && rnd() < 0.4) p.gain = pick(["pierce", "prism"]);
  if (does === "boost" && hasSides(p.gain) && rnd() < 0.6) { const sides = sidesText(p.gain!, SIDES.filter(() => rnd() < 0.5), p.breaks); if (sides) p.sides = sides; }
  if (["summon", "become", "leave"].includes(does) || rnd() < 0.3) p.pieces = [...named, ...(rnd() < 0.2 ? [SELF] : [])];
  if (does === "grow") p.pieces = rnd() < 0.5 ? [TOOK] : [...named.slice(0, 2), ...(rnd() < 0.3 ? [TOOK] : [])];
  if (does === "bite" && rnd() < 0.7) p.pieces = [rnd() < 0.5 ? SELF : named[0]];
  return knownPower(p) ?? anyAbility(some);
}

const manyRun = asked.includes("run" as never);
/** Lets some that slide go on through every enemy. */
function anyRuns(p: PieceDef): PieceDef {
  if (!p.options || rnd() > (manyRun ? 0.7 : 0.12)) return p;
  return { ...p, options: p.options.map((o) => (o.steps.length === 1 && !o.steps[0].jumps && !o.steps[0].hop && o.steps[0].distance !== 1 && rnd() < 0.7 ? { ...o, steps: [{ ...o.steps[0], hop: "run" }] } : o)) };
}

const manyTwins = asked.includes("twins" as never);
/** Lets some share one life with another of their kind. */
function anyTwins(p: PieceDef): PieceDef {
  if (!p.options || p.special || rnd() > (manyTwins ? 0.75 : 0.12)) return p;
  return { ...p, power: undefined, abilities: [...(p.abilities ?? []).filter((x) => x.does !== "mirror" && x.does !== "along").slice(0, 2), { does: "mirror", reach: "next", every: 1, pieces: [SELF], bound: true }] };
}

/** Lets a piece turn, any of the ways its maker can pick. */
export function anyFaces(piece: PieceDef): PieceDef {
  // And some stand on more than one square.
  const p = piece.facesForward && piece.options && !piece.special && rnd() < (manyBig ? 0.9 : 0.35) ? { ...piece, size: pick(SIZES) } : piece;
  if (!p.facesForward || p.immobile || p.special || rnd() < 0.35) return p;
  const by = pick([undefined, undefined, 1, 2] as const);
  return { ...p, faces: rnd() < 0.4 ? { how: "moved" } : { how: "turn", ...(by ? { by } : {}), ...(rnd() < 0.5 ? { after: true as const } : {}) } };
}
/** Gives some of the pieces a power, and lets some turn into others on the far side. */
function withPowers(pieces: PieceDef[]): PieceDef[] {
  const some = (from: PieceId[]) => from.filter(() => rnd() < 0.3);
  const any = ["Q", "R", "B", "N", "P", "A", "D", "S", "X", "W", "M", "T", "H", "Z", "K", "J", "E", "Y", "u:zebraf", "u:hopper"];
  return pieces.map(anyRuns).map(anyFaces).map((p) => {
    if (p.special || (!favored.length && rnd() < 0.5)) return p;
    if (rnd() < 0.7) return { ...p, abilities: Array.from({ length: pick([1, 1, 2, 3]) }, () => anyAbility(some(any))), ...(rnd() < 0.3 ? { promotes: some(any) } : {}) };
    const does = pick(Object.keys(POWERS) as PowerAction[]);
    const named = [...some(any), ...(rnd() < 0.3 ? [SELF] : [])];
    return {
      ...p,
      ...(rnd() < 0.75
        ? {
            power: {
              does,
              reach: pick(Object.keys(REACHES) as PowerReach[]),
              every: pick([0, 0, 1, 2, 3, 5, MAX_EVERY]),
              ...(does === "summon" || rnd() < 0.3 ? { pieces: named.length ? named : ["P"] } : {}),
            },
          }
        : {}),
      ...(rnd() < 0.4 ? { promotes: some(any) } : {}),
    };
  }).map(anyTwins);
}

function randomDesign(): Design {
  const built = rnd() < 0.3;
  const customPieces = [...(rnd() < 0.6 ? withPowers(TEST_PIECES) : TEST_PIECES), ...(built ? STRUCTURES : [])];
  const side = rnd() < 0.15 ? MAX_SIDE - 2 : 8, bigs = manyBig ? customPieces.filter(sizeOf).map((p) => p.id) : [];
  const rows = 3 + Math.floor(rnd() * side),
    cols = 3 + Math.floor(rnd() * side);
  // Half the boards have squares cut out: a few, or as many as every third one.
  const holes = rnd() < 0.5 ? 0 : rnd() * 0.35;
  const squares: NonNullable<Design["squares"]> = [];
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (rnd() < holes && rows * cols - squares.length > 8) squares.push({ r, c, is: "gone" });
      else cells.push([r, c]);
  const placements: Design["placements"] = [];
  const free = new Set(cells.map(([r, c]) => `${r},${c}`));
  const put = (pieceId: PieceId, color: "w" | "b", at?: [number, number]) => {
    const [r, c] =
      at ??
      (pick([...free])
        .split(",")
        .map(Number) as [number, number]);
    if (!free.delete(`${r},${c}`)) return false;
    placements.push({ r, c, pieceId, color });
    return true;
  };
  const pool = [
    ...ALL_BUILTIN_IDS.filter((x) => !["K", "G", "L"].includes(x)),
    // Now and then a side has more than one king.
    ...(rnd() < 0.2 ? ["K", "K", "G", "K"] : []),
    ...TEST_PIECES.map((p) => p.id),
    ...(built ? [...STRUCTURES, ...STRUCTURES].map((p) => p.id) : []),
  ];
  const some = rnd() < 0.5 ? pool.filter(() => rnd() < 0.3) : pool;
  const kinds = some.length ? some : pool;
  const gifted = customPieces.filter((p) => p.abilities && !p.immobile).map((p) => p.id);
  put(pick(["K", "K", "G", "L"]), "w");
  put(pick(["K", "K", "G", "L"]), "b");
  const n = 2 + Math.floor(rnd() * Math.min(22, cells.length * 0.5));
  for (let i = 0; i < n && free.size > 3; i++) {
    const id = bigs.length && rnd() < 0.4 ? pick(bigs) : gifted.length && rnd() < 0.5 ? pick(gifted) : pick(kinds),
      color = rnd() < 0.5 ? ("w" as const) : ("b" as const);
    const [r, c] = pick([...free])
      .split(",")
      .map(Number);
    if (id === "J") {
      // Now and then several of one side stand side by side, so that their halves can be mixed up.
      const several = rnd() < 0.4 ? 3 : 1;
      for (let k = 0; k < several && free.has(`${r},${c + 2 * k}`) && free.has(`${r},${c + 2 * k + 1}`); k++) {
        put("J", color, [r, c + 2 * k]);
        put("J", color, [r, c + 2 * k + 1]);
      }
    } else if (id === "E" || id === "V") {
      if (free.has(`${r},${cols - 1 - c}`)) {
        put(id, color, [r, c]);
        put(id, color, [r, cols - 1 - c]);
      }
    } else if ((id === "Y" || id === "u:lamp") && placements.filter((p) => p.pieceId === id).length > 1) continue;
    else {
      const own = customPieces.find((p) => p.id === id), size = sizeOf(own), all = size ? cellsOf({ r, c }, shapeOf(size, 0)) : [];
      if (!size) {
        put(id, color, [r, c]);
        if (sharesLife(own) && rnd() < 0.85) put(id, color, [r, cols - 1 - c]);
      }
      else if (all.every((q) => free.has(`${q.r},${q.c}`))) for (const q of all) put(id, color, [q.r, q.c]);
    }
  }
  const reserves: Design["reserves"] = { w: {}, b: {} };
  if (rnd() < 0.3) {
    reserves.w.X = 2;
    reserves.b.X = 1;
  }
  if (rnd() < 0.2) {
    reserves.w[pick(["N", "R", "P", "A"])] = 1;
    reserves.b.Q = 1;
  }
  const rules = rnd() < 0.6 ? anyRules(customPieces) : undefined;
  if (rules?.goal?.where === "marked")
    for (const [r, c] of cells) if (rnd() < 0.05) squares.push({ r, c, is: "goal", ...(rnd() < 0.5 ? { for: pick(["w", "b"] as const) } : {}) });
  return withRules({ rows, cols, placements, reserves, customPieces, ...(squares.length ? { squares } : {}) }, rules);
}
/** Rules with every setting picked at random. */
export function anyRules(own: PieceDef[]): GameRules {
  const r: GameRules = {}, on = (p: number) => rnd() < p;
  const could = ["K", "G", "L", "Q", "R", "B", "N", "A", "D", "S", "H", "W", "M", "u:zebra", "u:hopper", "u:mix"].filter((id) => canBeKing(own.find((p) => p.id === id) ?? PIECE_LIBRARY[id]));
  if (on(0.3)) r.royals = on(0.3) ? [] : [pick(could), ...(on(0.4) ? [pick(could)] : [])];
  if (on(0.25)) r.open = true;
  if (on(0.15)) r.lose = true;
  if (on(0.3)) r.goal = { who: pick(["king", "any", "P", "N"]), where: pick(["far", "middle", "marked"] as const) };
  if (on(0.25)) r.checks = pick([1, 2, 3, 5]);
  if (on(0.3)) r.stuck = pick(["loses", "wins"] as const);
  if (on(0.35)) r.turns = { w: pick([1, 2, 3]), b: pick([1, 2, 3]), ...(on(0.5) ? { first: 1 } : {}) };
  if (on(0.25)) r.mustTake = true;
  if (on(0.25)) r.keep = true;
  if (on(0.2)) r.blast = true;
  return r;
}

export function snapshot(p: Position, R: Rules): string {
  let out = `${p.stm}|${p.ep}|${p.pending}|${p.half}|${p.left}|${p.given}|${R.types.flatMap((t, i) => [0, 1].filter((c) => p.reserves[c][i] > 0).map((c) => `${t.id}${c}${p.reserves[c][i]}`)).sort()}|`;
  for (let s = 0; s < R.N; s++)
    if (p.bd[s])
      out += `${s}${R.types[typeOf(p.bd[s])].id}${colorOf(p.bd[s])}${p.bd[s] & RAISED ? `r${[0, 1, 2].filter((i) => R.types[typeOf(p.bd[s])].powers[i]?.kind === K_DASH).map((i) => waitIn(p.bd[s], i))}` : [0, 1, 2].map((i) => waitIn(p.bd[s], i))}${"_".repeat(frozenOf(p.bd[s]))}${"^".repeat(shieldOf(p.bd[s]))}>${p.way(s, p.bd[s])}${p.more[s] >> 5 ? `#${p.more[s] >> 5}` : ""}${p.more[s] & 16 ? "%" : ""},`;
  return out;
}
export function snapshotState(s: GameState): string {
  const sq = (x: { r: number; c: number } | null | undefined) => (x ? x.r * s.cols + x.c : -1);
  let out = `${s.turn === "w" ? 0 : 1}|${sq(s.enPassant)}|${sq(s.pendingHand)}|${s.pendingHand && s.pendingUse !== undefined ? s.pendingUse + 2 : 0}|${s.left ?? 1}|${s.checks ? [s.checks.w, s.checks.b] : "0,0"}|${(["w", "b"] as const).flatMap((c, i) => Object.entries(s.reserves[c]).filter(([, n]) => n > 0).map(([id, n]) => `${id}${i}${n}`)).sort()}|`;
  s.board.forEach((row, r) =>
    row.forEach((p, c) => {
      if (p) out += `${r * s.cols + c}${p.id}${p.color === "w" ? 0 : 1}${p.raisedOnce ? `r${[p.wait, p.wait2, p.wait3].filter((_, i) => dashesOf(s.registry[p.id]).some((d) => d.i === i)).map((w) => (w ?? 0) & 31)}` : [p.wait, p.wait2, p.wait3].map((w) => (w ?? 0) & 31)}${"_".repeat(p.frozen ?? 0)}${"^".repeat(p.shield ?? 0)}>${wayOf(p, s.registry[p.id])}${p.part ? `#${p.part}` : ""}${p.cracked ? "%" : ""},`;
    }),
  );
  return out;
}

if (import.meta.main) {
  const until = Date.now() + Number(process.argv[2] ?? 20) * 1000;
  const buf = new Int32Array(1 << 17);
  let games = 0,
    positions = 0,
    applied = 0,
    bad = 0;
  const used: Record<string, number> = {};
  const fail = (what: string, s: GameState, detail: string) => {
    if (bad++ < 6)
      console.log(
        `DIFF ${what} ${s.rows}x${s.cols} ply ${s.history.length}\n  ${detail}\n  ${snapshotState(s)}\n  last ${JSON.stringify(s.history.at(-1) ?? null)}\n  rules ${JSON.stringify(s.rules)}\n  ${[...new Set(s.board.flat().map((x) => x?.id ?? ""))].flatMap((id) => (s.registry[id]?.abilities || s.registry[id]?.power ? [`${id} ${JSON.stringify([s.registry[id].power, s.registry[id].abilities, s.registry[id].promotes])}`] : [])).join("\n  ")}`,
      );
  };
  while (Date.now() < until && bad < 200) {
    const d = rnd() < 0.35 ? pick(BUILTIN_GAMES).build() : randomDesign();
    let s = initialStateFromDesign(d);
    if (!coreSupports(s)) {
      fail("unsupported", s, "");
      continue;
    }
    const R = new Rules(s.rows, s.cols, s);
    const p = new Position(R);
    p.oneHalf = false;
    games++;
    let live = null as Position | null;
    for (let ply = 0; ply < 80; ply++) {
      const legal = allLegalMoves(s);
      p.load(s);
      if (live && (live.hA !== p.hA || live.hB !== p.hB)) fail("hash after playing on", s, "");
      if (live && (live.mat[0] !== p.mat[0] || live.mat[1] !== p.mat[1]))
        fail("material sum", s, "");
      positions++;
      if (s.board.some((row, r) => row.some((x, c) => x?.part && bodyAt(s.board, { r, c }).some((q, i) => { const t = s.board[q.r]?.[q.c]; return !t || JSON.stringify({ ...t, part: 0 }) !== JSON.stringify({ ...x, part: 0 }) || t.part !== (x.part! & ~3) + i; })))) fail("in pieces", s, "");
      if (s.board.some((row) => row.some((x) => x && !x.part && sizeOf(s.registry[x.id])))) fail("cut off", s, "");
      for (const k of Object.keys(s.rules ?? {})) used[`rule ${k}`] = (used[`rule ${k}`] ?? 0) + 1;
      if (s.rules?.turns && s.left !== undefined && s.history.at(-1)?.piece.color === s.turn) used["went on"] = (used["went on"] ?? 0) + 1;
      if (onlyBareKings(s) !== p.bareKings()) fail("bare kings", s, "");
      const won = gameStatus(s), who = won.kind === "won" && won.how !== "stuck" || won.kind === "royal-loss" ? (won.winner === "w" ? 0 : 1) : -1;
      if (who >= 0 && "how" in won) used[`won by ${won.how}`] = (used[`won by ${won.how}`] ?? 0) + 1;
      if (who !== p.winner()) fail("winner", s, `rules ${JSON.stringify(won)}, core ${p.winner()}, ${JSON.stringify(s.rules)}`);
      const wantCheck = inCheck(s, s.turn);
      if (wantCheck !== p.royalAttacked(p.stm)) fail("check", s, `rules ${wantCheck}`);
      const want = new Set(legal.map((m) => moveKeyOf(m, R)));
      const n = p.gen(buf),
        h0 = p.hA,
        h1 = p.hB,
        snap = snapshot(p, R);
      const got = new Map<string, number>();
      const list = Array.from(buf.subarray(0, n));
      for (const m of list) {
        if (p.make(m)) {
          p.unmake();
          got.set(coreKey(m, R), m);
        }
        if (p.hA !== h0 || p.hB !== h1 || snapshot(p, R) !== snap) {
          fail("undo", s, coreKey(m, R));
          p.load(s);
        }
      }
      const missing = [...want].filter((k) => !got.has(k)),
        extra = [...got.keys()].filter((k) => !want.has(k));
      if (missing.length || extra.length)
        fail("moves", s, `missing ${missing.slice(0, 4)} extra ${extra.slice(0, 4)}`);
      if (legal.length === 0) break;
      // Compare the result of a few moves, then play one.
      const running = manyRun || manyTwins ? legal.filter((x) => x.kind === "run" || x.kind === "pair") : [];
      for (let i = 0; i < 4; i++) {
        const m = pick(i < 2 && running.length ? running : legal),
          c = got.get(moveKeyOf(m, R));
        if (c === undefined) continue;
        applied++;
        if (isPowerMove(m) || m.kind === "jumpTake" || m.kind === "run" || m.kind === "pair" || m.kind === "bite" || m.kind === "volley" || m.kind === "rotate" || m.kind === "crack") used[m.kind!] = (used[m.kind!] ?? 0) + 1;
        if (m.face !== undefined) used.faced = (used.faced ?? 0) + 1;
        if (m.cells) used[`big ${s.registry[m.piece.id].size}`] = (used[`big ${s.registry[m.piece.id].size}`] ?? 0) + 1;
        if (m.kind === "run" && m.cells) used["run, big"] = (used["run, big"] ?? 0) + 1;
        if (m.took) used["took several"] = (used["took several"] ?? 0) + 1;
        if (m.captured?.part) used["took a big one"] = (used["took a big one"] ?? 0) + 1;
        if (m.rest !== undefined) used.rests = (used.rests ?? 0) + 1;
        if (m.rest !== undefined && m.piece.raisedOnce) used["rests, brought in"] = (used["rests, brought in"] ?? 0) + 1;
        for (const k of ["more", "mate", "mates", "leaves", "shapeshiftTo", "blown", "cracks"] as const) if (m[k]) used[k] = (used[k] ?? 0) + 1;
        const next = applyMoveToState(s, m);
        if (next.pendingUse !== undefined) used.halfway = (used.halfway ?? 0) + 1;
        p.make(c);
        if (snapshot(p, R) !== snapshotState(next))
          fail(
            "result",
            s,
            `${coreKey(c, R)}\n  got ${snapshot(p, R)}\n  want ${snapshotState(next)}`,
          );
        p.unmake();
      }
      const loud = legal.filter((m) => m.captured || m.kind === "necroRaise" || isPowerMove(m));
      const m = loud.length && rnd() < 0.4 ? pick(loud) : pick(legal);
      const c = got.get(moveKeyOf(m, R));
      if (c === undefined) break;
      p.make(c);
      live = p;
      const keep = { hA: p.hA, hB: p.hB, mat: [...p.mat] };
      s = applyMove(s, m);
      const q = new Position(R);
      q.load(s);
      if (keep.hA !== q.hA || keep.hB !== q.hB) fail("hash", s, moveKeyOf(m, R));
      live = null;
    }
  }
  console.log(
    `${games} games, ${positions} positions, ${applied} moves compared, ${bad} differences`,
  );
  console.log(`Powers among them: ${JSON.stringify(used)}`);
  process.exit(bad ? 1 : 0);
}
