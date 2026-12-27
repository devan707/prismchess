import type { Color, GameState, Move, MoveKind, Piece, PieceDef, PieceId } from "./types";

/**
 * Powers: things a player-made piece can do instead of moving.
 *
 * Every power is the same few settings (what it does, which pieces, how far, how often), so the
 * piece maker, the rules, the computer and the piece card all read this one file. To add an
 * action, add it to POWERS, say in moves.ts what it does to the board, and in ai/core.ts the same
 * on the fast board. To add a reach, add a line to REACHES.
 */
export type PowerAction = "take" | "return" | "summon";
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
  /** What the board is waiting for once the power is picked, and what it says with nowhere to go. */
  ask: string;
  none: string;
  /** Puts a piece on an empty square, where the others act on a piece. */
  brings: boolean;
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
    ask: "Tap a piece to take it.",
    none: "There's nothing in reach to take right now.",
    brings: false,
    starts: { reach: "anywhere", every: 0 },
  },
  return: {
    kind: "powerReturn",
    label: "Bring back a lost piece",
    button: "Bring one back",
    short: "Brings back",
    verb: "bring back",
    any: "any piece you've lost",
    ask: "Tap a square to bring a piece back.",
    none: "There's no lost piece to bring back here right now.",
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

/** A King, and a piece with this same power, can't be taken by one. */
export const safeFromPower = (def: PieceDef | undefined) => !def || !!def.royal || def.power?.does === "take";

// ── Ready or not. `Piece.wait` is the number of its owner's turns still to go, and -1 is used up.
// A piece a power or a Necromancer brought in never has a power of its own.

/** What a new piece starts with. "Every 5 turns" is first ready on its owner's fifth turn. */
export const freshWait = (def: PieceDef | undefined) => (def?.power && def.power.every > 1 ? def.power.every - 1 : 0);
/** What it goes to once the power is used. */
export const usedWait = (def: PieceDef) => (def.power!.every === 0 ? -1 : def.power!.every - 1);

export const hasPower = (piece: Piece | null | undefined, registry: GameState["registry"]) =>
  !!piece && !piece.raisedOnce && !!registry[piece.id]?.power;
export const powerReady = (piece: Piece | null | undefined, registry: GameState["registry"]) =>
  hasPower(piece, registry) && !piece!.wait;

export const withWait = (piece: Piece, wait: number): Piece => {
  const { wait: _, ...rest } = piece;
  return wait ? { ...rest, wait } : rest;
};

/** Its power as it stands now, in a few words. Null when it has none left to speak of. */
export function readyLine(piece: Piece, def: PieceDef | undefined): string | null {
  if (!def?.power) return null;
  if (piece.raisedOnce) return "No power, because it was brought in";
  if (!piece.wait) return "Power ready";
  if (piece.wait < 0) return "Power used";
  return piece.wait === 1 ? "Power ready next turn" : `Power ready in ${piece.wait} turns`;
}

/** The lost pieces of a side that a power can bring back, one entry for each piece. */
export const lostPieces = (state: Pick<GameState, "captured">, color: Color): Piece[] =>
  [...state.captured.w, ...state.captured.b].filter((p) => p.color === color && !p.raisedOnce);
