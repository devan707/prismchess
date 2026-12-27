import type { Color, GameState, Move, MoveKind, Piece, PieceDef, PieceId } from "./types";

/**
 * Powers: things a player-made piece can do instead of moving.
 *
 * Every power is the same few settings (what it does, which pieces, how far, how often), so the
 * piece maker, the rules, the computer and the piece card all read this one file. To add an
 * action, add it to POWERS, say in moves.ts what it does to the board, and in ai/core.ts the same
 * on the fast board. To add a reach, add a line to REACHES.
 *
 * No power ever touches a King.
 */
export type PowerAction = "take" | "freeze" | "turn" | "blast" | "shield" | "swap" | "teleport" | "return" | "summon";
export type PowerReach = "next" | "near" | "line" | "anywhere";

export interface Power {
  does: PowerAction;
  /** Which pieces. Left out means any, and a summon always names them. SELF is the piece itself. */
  pieces?: PieceId[];
  reach: PowerReach;
  /** 0 is once a game. Otherwise once in this many of its owner's turns, and 1 is every turn. */
  every: number;
}

/** In a list of pieces: a copy of the piece that has the power. */
export const SELF = "self";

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
   *  is every square beside it at once. */
  on: "enemy" | "own" | "empty" | "around";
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
};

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

/** A power as saved with a piece, or nothing when it isn't one the rules know. */
export function knownPower(p: Power | undefined): Power | undefined {
  const fine = !!p && p.does in POWERS && p.reach in REACHES && Number.isInteger(p.every) && p.every >= 0 && p.every <= MAX_EVERY
    && (p.pieces === undefined ? p.does !== "summon" : Array.isArray(p.pieces) && p.pieces.length <= 40);
  return fine ? p : undefined;
}

const POWER_KINDS = new Set<MoveKind | undefined>(Object.values(POWERS).map((p) => p.kind));
export const isPowerMove = (m: Pick<Move, "kind">) => POWER_KINDS.has(m.kind);
export const powerOfMove = (m: Pick<Move, "kind">): PowerAction | undefined =>
  (Object.keys(POWERS) as PowerAction[]).find((a) => POWERS[a].kind === m.kind);

/** The pieces a power names, with the piece itself in place of SELF. */
export const powerPieces = (def: PieceDef): PieceId[] | undefined =>
  def.power?.pieces?.map((id) => (id === SELF ? def.id : id));

/** What a power, or reaching the far side, can turn up that wasn't on the board. */
export const pieceIdsFrom = (def: PieceDef | undefined): PieceId[] =>
  def ? [...((def.power && powerPieces(def)) ?? []), ...(def.promotes ?? [])] : [];

/** Pieces that never come back or get summoned: kings, pairs that share one life, and the Prism. */
const PAIRED = new Set(["prism", "juggernaut", "shadowKnight", "twinTower"]);
export const canBeBrought = (def: PieceDef | undefined) =>
  !!def && !def.royal && !(def.special && PAIRED.has(def.special));

/** Whether a power can be used on this kind of piece at all. Kings are always safe, and nothing
 *  can take or turn a piece that has the same power. A Barricade, a Prism and pairs that share one
 *  life can be taken, but not frozen, turned, shielded or swapped. */
export function worksOn(does: PowerAction, def: PieceDef | undefined): boolean {
  if (!def || def.royal || def.special === "prism") return false;
  if (does === "take") return def.power?.does !== "take";
  return !def.immobile && canBeBrought(def) && !(does === "turn" && def.power?.does === "turn");
}

// ── Ready or not. `Piece.wait` is the number of its owner's turns still to go, and -1 is used up.
// A piece a power or a Necromancer brought in never has a power of its own.

/** What a new piece starts with. "Every 5 turns" is first ready on its owner's fifth turn. */
export const freshWait = (def: PieceDef | undefined) => (def?.power && def.power.every > 1 ? def.power.every - 1 : 0);
/** What it goes to once the power is used. */
export const usedWait = (def: PieceDef) => (def.power!.every === 0 ? -1 : def.power!.every - 1);

export const hasPower = (piece: Piece | null | undefined, registry: GameState["registry"]) =>
  !!piece && !piece.raisedOnce && !!registry[piece.id]?.power;
export const powerReady = (piece: Piece | null | undefined, registry: GameState["registry"]) =>
  hasPower(piece, registry) && !piece!.wait && !piece!.frozen;

/** The piece a turn of its owner's later: nearer to its power, to thawing, and to losing a shield. */
export function turnOlder(piece: Piece): Piece {
  if (!((piece.wait ?? 0) > 0 || piece.frozen || piece.shield)) return piece;
  const { wait, frozen, shield, ...rest } = piece;
  return {
    ...rest,
    ...(wait && wait !== 1 ? { wait: wait > 0 ? wait - 1 : wait } : {}),
    ...(frozen && frozen > 1 ? { frozen: frozen - 1 } : {}),
    ...(shield && shield > 1 ? { shield: shield - 1 } : {}),
  };
}

export const withWait = (piece: Piece, wait: number): Piece => {
  const { wait: _, ...rest } = piece;
  return wait ? { ...rest, wait } : rest;
};

const forTurns = (n: number) => (n === 1 ? "for one more turn" : `for ${n} turns`);

/** What a power has done to it, and its own power, as they stand now. Null when there's nothing to say. */
export function readyLine(piece: Piece, def: PieceDef | undefined): string | null {
  if (piece.frozen) return `Frozen ${forTurns(piece.frozen)}`;
  if (piece.shield) return `Shielded ${forTurns(piece.shield)}`;
  if (!def?.power) return null;
  if (piece.raisedOnce) return "No power, because it was brought in";
  if (!piece.wait) return "Power ready";
  if (piece.wait < 0) return "Power used";
  return piece.wait === 1 ? "Power ready next turn" : `Power ready in ${piece.wait} turns`;
}

/** The lost pieces of a side that a power can bring back, one entry for each piece. */
export const lostPieces = (state: Pick<GameState, "captured">, color: Color): Piece[] =>
  [...state.captured.w, ...state.captured.b].filter((p) => p.color === color && !p.raisedOnce);
