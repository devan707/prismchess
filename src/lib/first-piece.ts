import type { MoveOption } from "@/game/customMovement";
import { STANDARD_ID } from "@/game/standard";
import { findTemplate, NORMAL_MOVES, swapPiece } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";
import type { PieceLook } from "@/looks/types";

/** The piece someone made in the first three lessons, which the Wizard has taken the place of. Devices
 *  still have some, and those go on the player's account when there is one: see keep-first-piece. */
export interface FirstPiece {
  /** 1: a new move. 2: a look and a name. 3: into a game. 4: made. */
  step: 1 | 2 | 3 | 4;
  id: string;
  options: MoveOption[];
  look: PieceLook;
  name: string;
  gameName: string;
  /** The game it's in, saved on this device. */
  savedId?: string;
  /** They skipped the lessons, so nothing offers them again. Help still has them. */
  skipped?: boolean;
  /** It's on the player's account too. */
  kept?: boolean;
}

const KEY = "learn:first-piece";

export const newFirstPiece = (): FirstPiece => ({
  step: 1,
  id: `u:${Math.random().toString(36).slice(2, 8)}`,
  options: structuredClone(NORMAL_MOVES.N),
  look: { from: "set", piece: "N" },
  name: "",
  gameName: "",
});

export function loadFirstPiece(): FirstPiece | null {
  try {
    const f = JSON.parse(localStorage.getItem(KEY) ?? "null") as FirstPiece | null;
    return f && Array.isArray(f.options) && f.options.length > 0 && [1, 2, 3, 4].includes(f.step) ? f : null;
  } catch {
    return null;
  }
}

export function saveFirstPiece(f: FirstPiece) {
  try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* private mode: it lasts as long as the page */ }
}

export const pieceName = (f: FirstPiece) => f.name.trim() || "My Knight";

/** The same kind of piece the piece builder makes, so it opens there later. */
export const pieceDef = (f: FirstPiece): PieceDef => ({
  id: f.id,
  name: pieceName(f),
  glyph: "♞",
  emoji: true,
  options: f.options,
  facesForward: true,
  description: "Made in the first lessons.",
  builtinCustom: false,
  look: f.look,
});

/** Normal chess with the new piece where the Knights stood. */
export function firstGame(f: FirstPiece): { design: Design; base: Design } {
  const base = findTemplate(STANDARD_ID)!.build();
  return { base, design: swapPiece(base, "N", pieceDef(f)) };
}
