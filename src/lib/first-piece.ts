import type { MoveOption } from "@/game/customMovement";
import type { LessonBoard } from "@/game/lessons";
import { loadSavedGames } from "@/game/library";
import { waysFrom } from "@/game/sentences";
import { STANDARD_ID } from "@/game/standard";
import { findTemplate, NORMAL_MOVES, swapPiece } from "@/game/templates";
import type { Design, PieceDef } from "@/game/types";
import { loadPieceDraft, savePieceDraft } from "@/lib/piece-draft";
import type { PieceLook } from "@/looks/types";

/** The piece someone makes in the first three lessons. It stays on this device, so leaving
 *  halfway loses nothing. */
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

/** Whether the lessons are still worth offering: not once someone made a piece there or skipped
 *  them, or has games of their own already. */
export const lessonsWait = (f = loadFirstPiece(), hasGames = loadSavedGames().length > 0) => (f ? f.step < 4 && !f.skipped : !hasGames);

/** Out of the lessons and on to the piece builder. What they changed so far waits there,
 *  unless another new piece already does. */
export function skipLessons(f: FirstPiece) {
  saveFirstPiece({ ...f, skipped: true });
  const { options, look, name } = newFirstPiece();
  const changed = JSON.stringify([f.options, f.look, f.name]) !== JSON.stringify([options, look, name]);
  if (!changed || loadPieceDraft("new")) return;
  savePieceDraft("new", {
    name: pieceName(f), description: "", look: f.look, emoji: "", iconMode: "library", structure: false, lines: waysFrom(f.options), needs: [],
    overrideEnabled: false, overridePts: 3, abilityRequest: "", from: "N",
  });
}

export const pieceName = (f: FirstPiece) => f.name.trim() || "My Knight";
export const gameNameOf = (f: FirstPiece) => f.gameName.trim() || `${pieceName(f)} Chess`.slice(0, 80);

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

/** A pawn that a Knight can't reach, and a Bishop can. */
export const firstBoard = (f: FirstPiece): LessonBoard => ({
  rows: 5, cols: 5, pieces: [["w", f.id, 1, 2], ["b", "P", 3, 4]], from: { r: 1, c: 2 }, to: { r: 3, c: 4 },
});

/** The first looks to choose from. All the others are one tap further. */
export const FIRST_LOOKS: [id: string, name: string][] = [
  ["animals/owl", "Owl"], ["weird/walking-teapot", "Teapot"], ["animals/octopus", "Octopus"], ["weird/clock-owl", "Clock Owl"],
  ["medieval-and-war/jester", "Jester"], ["weird/rocket-snail", "Rocket Snail"], ["animals/turtle", "Turtle"], ["weird/cactus", "Cactus"],
];
