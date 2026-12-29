import { sizeOf } from "./big";
import { SIDEWAYS } from "./board";
import type { Color, Leap, MovementSpec, Offset, Piece, PieceDef, Square } from "./types";

/**
 * Which way a piece faces.
 *
 * Every piece faces the other side, unless its maker lets it turn (`PieceDef.faces`): by itself, to
 * the way it last moved, or when its player turns it. All that a piece does "forward", "back", "left" or
 * "right" goes by the way it faces, and so does the armor it has in front.
 *
 * The rules (moves.ts), the computer opponent (ai/core.ts) and the board on screen all read this file.
 *
 * What holds for every piece that can turn:
 *  - Only its own move turns it. A shot, a teleport, a throw, a swap or being carried along doesn't.
 *  - What comes onto the board faces the other side, and so does what turns into another piece.
 *  - What changes sides goes on facing the same way on the board.
 *  - Turning is a move like any other, but it never takes anything.
 */
export interface Faces {
  /** "moved": the way it last moved. "turn": its player turns it. */
  how: "moved" | "turn";
  /** How far it turns at once, in eighths of the way round: 1, or 2 for a quarter. Left out: any way. */
  by?: 1 | 2;
  /** It turns after it moves, in the same turn. Left out: instead of moving. */
  after?: true;
}

/** The eight ways, clockwise as White sees the board. The first one is toward Black. */
export const WAYS: Offset[] = [
  { dr: 1, dc: 0 }, { dr: 1, dc: 1 }, { dr: 0, dc: 1 }, { dr: -1, dc: 1 }, { dr: -1, dc: 0 }, { dr: -1, dc: -1 }, { dr: 0, dc: -1 }, { dr: 1, dc: -1 },
];
/** Toward the other side. */
export const homeWay = (color: Color): number => (color === "w" ? 0 : 4) + (SIDEWAYS ? 2 : 0);

/** How a piece turns, for one that does. */
export const facesOf = (def: PieceDef | undefined): Faces | undefined => {
  const f = def?.faces;
  // Two side by side that turned as they went would sweep over squares that nobody sees.
  return f && def.facesForward && !def.special && !def.immobile && !(f.how === "moved" && sizeOf(def) === "wide") && (f.how === "moved" || (f.how === "turn" && (f.by === undefined || f.by === 1 || f.by === 2))) ? f : undefined;
};
/** The way a piece faces right now. */
export const wayOf = (piece: Piece, def: PieceDef | undefined): number => (piece.face !== undefined && facesOf(def) ? piece.face : homeWay(piece.color));
/** The piece facing that way. Toward the other side isn't written down, so a piece that never turned
 *  looks the same as ever. */
export function facingTo(piece: Piece, way: number): Piece {
  const { face: _, ...rest } = piece;
  return way === homeWay(piece.color) ? rest : { ...rest, face: way };
}

const within = (x: number, n: number) => (x > n ? n : x < -n ? -n : x);
/** A square that is so far from the piece when it faces up the board, once it faces another way. A half
 *  or a quarter is plain turning. An eighth moves it on along the ring of squares it's on: straight
 *  becomes slanted, and a Knight's jump stays a Knight's jump. */
export function turned<T extends Offset>(o: T, way: number): T {
  let { dr, dc } = o;
  if (way & 4) { dr = -dr; dc = -dc; }
  if (way & 2) [dr, dc] = [-dc, dr];
  if (way & 1) { const n = Math.max(Math.abs(dr), Math.abs(dc)); [dr, dc] = [within(dr - dc, n), within(dr + dc, n)]; }
  // Never -0, which isn't the same as 0 to some.
  return { ...o, dr: dr || 0, dc: dc || 0 };
}
/** What a piece's ways to move come to when it faces that way. In the piece maker, up is ahead. */
export function specFacing(spec: MovementSpec, way: number): MovementSpec {
  const turn = <T extends Offset>(o: T): T => turned({ ...o, dr: -o.dr }, way);
  return { ...spec, leaps: spec.leaps?.map((l: Leap) => (l.via ? { ...turn(l), via: l.via.map(turn) } : turn(l))), slides: spec.slides?.map(turn) };
}

const AROUND: Offset[][] = WAYS.map((_, way) => [6, 2, 4, 0, 5, 3, 7, 1].map((k) => WAYS[(way + k) % 8]));
/** The eight squares around a piece as it sees them: left, right, behind, ahead, then the corners, behind
 *  left, behind right, ahead left and ahead right. */
export const aroundWay = (way: number): Offset[] => AROUND[way];

/** Where something that far away is, for a piece that faces that way: more than 0 is ahead, less is behind,
 *  and 0 is exactly beside it. */
export const aheadBy = (way: number, dr: number, dc: number): number => WAYS[way].dr * dr + WAYS[way].dc * dc;

/** The four sides of a piece as it sees them, clockwise: what's ahead of it is its front, what's behind it its
 *  back, and what's exactly beside it its right or its left. */
export const SIDES = ["F", "R", "B", "L"] as const;
export type Side = (typeof SIDES)[number];
/** The place among SIDES of something that far away. */
export const sideOf = (way: number, dr: number, dc: number): number => {
  const ahead = aheadBy(way, dr, dc);
  return ahead > 0 ? 0 : ahead < 0 ? 2 : aheadBy((way + 2) % 8, dr, dc) > 0 ? 1 : 3;
};

const WORDS = ["forward", "forward to the right", "right", "back to the right", "back", "back to the left", "left", "forward to the left"];
/** A way in words, as the player of that color sees it. */
export const wayWords = (way: number, color: Color): string => WORDS[(way - homeWay(color) + 8) % 8];

/** By the signs of a step, rows first: the way it goes. */
const BY_SIGNS = [5, 4, 3, 6, 0, 2, 7, 0, 1];
/** The way a step this far goes, or the nearest of the eight. A Knight's jump is a slanted one. */
export function wayBy(dr: number, dc: number): number {
  const a = Math.abs(dr), b = Math.abs(dc);
  // Slanted from half as far across as along.
  return BY_SIGNS[((2 * a >= b ? Math.sign(dr) : 0) + 1) * 3 + (2 * b >= a ? Math.sign(dc) : 0) + 1];
}
export const wayTo = (from: Square, to: Square): number => wayBy(to.r - from.r, to.c - from.c);

/** The ways a piece that faces this way can turn to at once. A pair of squares only goes round by quarters. */
export const turnsTo = (faces: Faces, way: number, pair = false): number[] => {
  const by = faces.by && pair ? 2 : faces.by;
  return (by ? [way + by, way + 8 - by] : (pair ? [2, 4, 6] : [1, 2, 3, 4, 5, 6, 7]).map((k) => way + k)).map((k) => k % 8);
};
