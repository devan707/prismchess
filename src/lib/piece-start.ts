import { defaultOption, type MoveOption } from "@/game/customMovement";
import { PIECE_LIBRARY } from "@/game/pieces";
import { ownMovesFrom } from "@/game/templates";
import type { PieceFields } from "@/lib/piece-draft";

/** What a new piece can start from. "" is a blank piece. */
export type PieceStart = "" | "K" | "Q" | "R" | "B" | "N" | "P";
export const PIECE_STARTS: PieceStart[] = ["", "K", "Q", "R", "B", "N", "P"];

export const startName = (start: PieceStart) => (start ? PIECE_LIBRARY[start].name : "Blank");

/** What a piece made from this one can't do. Castling and en passant belong to the
 *  game's own pieces (see game/moves.ts), whatever a player's piece moves like. */
export const START_LIMITS: Partial<Record<PieceStart, string>> = {
  K: "It's a normal piece, not your king, and it doesn't castle.",
  R: "It doesn't castle. Only the game's own Rook does.",
  P: "There's no en passant. Only the game's own Pawns do that.",
};

type Filled = Pick<PieceFields, "options" | "promotes" | "look" | "emoji">;

/** The moves and look a new piece starts with: the same ones as "Change how it moves" inside a game. */
export function startFields(start: PieceStart): Filled {
  if (!start) return { options: [defaultOption()], promotes: undefined, look: undefined, emoji: "" };
  const from = ownMovesFrom({ id: start, def: PIECE_LIBRARY[start], each: 1, was: [] });
  return { options: structuredClone(from.options!), promotes: from.promotes, look: from.look, emoji: from.glyph };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Whether these moves are a player's own work, and not just what some start filled in. */
export const ownMoves = (options: MoveOption[]) => !PIECE_STARTS.some((s) => same(startFields(s).options, options));

/** Whether the look is one the player chose, and not the one that came with the start. */
export function ownLook({ look, emoji, iconMode }: Pick<PieceFields, "look" | "emoji" | "iconMode">, start: PieceStart | undefined, picture: boolean) {
  if (iconMode === "upload") return picture;
  if (!look) return !!emoji;
  return !start || !same(look, startFields(start).look);
}
