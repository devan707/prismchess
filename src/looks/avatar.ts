/** Profile pictures taken from the game's own art. Saved on the profile as
 *  "piece:w:K" (a set piece) or "piece:b:animals/lion" (a gallery look). They
 *  are always drawn in the main set, so everyone sees the same picture. */
import type { Color } from "@/game/types";
import { SYMBOLS } from "@/lib/symbols";
import { DEFAULT_SET, drawingFor, findSet, LIBRARY, MATCHABLE_PIECES } from "./catalog";
import type { PieceLook } from "./types";

const SHAPE = /^piece:([wb]):([\w@/-]+)$/;

export const isPieceAvatar = (value: string | null | undefined): value is string => !!value?.startsWith("piece:");

export function pieceAvatar(look: PieceLook, color: Color): string | null {
  if (look.from === "set") return `piece:${color}:${look.piece}`;
  if (look.from === "library") return `piece:${color}:${look.id}`;
  return null;
}

/** The look and color behind a saved value, or null if the game has no such art. */
export function readPieceAvatar(value: string | null | undefined): { look: PieceLook; color: Color } | null {
  const m = SHAPE.exec(value ?? "");
  if (!m) return null;
  const color = m[1] as Color;
  if (MATCHABLE_PIECES.includes(m[2])) return { look: { from: "set", piece: m[2] }, color };
  if (Object.hasOwn(LIBRARY, m[2])) return { look: { from: "library", id: m[2] }, color };
  return null;
}

/** The picture's address, or null for a symbol or anything unknown. */
export function avatarPicture(value: string | null | undefined): string | null {
  const known = readPieceAvatar(value);
  if (!known) return null;
  const drawing = drawingFor({ id: "u:avatar", color: known.color }, { look: known.look }, findSet(DEFAULT_SET)!);
  return drawing.kind === "symbol" ? null : drawing.src;
}

/** What a player may save: one of our symbols, or art the game really has. */
export const isKnownAvatar = (value: string) =>
  SYMBOLS.some((s) => s.sign === value) || readPieceAvatar(value) !== null;
