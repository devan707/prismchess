import { ALL_BUILTIN_IDS } from "@/game/pieces";
import { BOARDS, DEFAULT_SET, findBoard, findSet, LIBRARY } from "@/looks/catalog";
import { resolveLook } from "@/looks/resolve";
import type { VariantArt } from "@/looks/types";
import { isOwnArtUrl } from "@/lib/art-url";
import type { Wardrobe } from "@/lib/share-image.server";

/** The same look rules the board uses, for drawing share pictures. It shows the
 *  maker's choices: nobody's own favorite set applies to a shared link. */
const builtin = (id: string) => ALL_BUILTIN_IDS.includes(id);
const setOf = (art?: VariantArt | null) => findSet(art?.set) ?? findSet(DEFAULT_SET)!;

export const wardrobe: Wardrobe = {
  drawing: (piece, def, art) =>
    resolveLook({
      id: piece.id, color: piece.color, def,
      builtin: builtin(piece.id), isBuiltin: builtin,
      set: setOf(art), base: findSet(DEFAULT_SET)!, overrides: art?.looks, library: LIBRARY,
      // Packed art keeps its name, and gallery looks come in one finish here.
      // Players' pictures must be our own uploads.
      src: (ref) =>
        ref.startsWith("art:") ? ref.replace(/@[^/]+/, "") : isOwnArtUrl(ref) ? ref : null,
    }),
  finish: (art, side) => (side === "w" ? setOf(art).finish.white : setOf(art).finish.black),
  plain: (id, art) => builtin(id) || !!setOf(art).symbols,
  board: (art) => {
    const b = findBoard(art?.board) ?? findBoard(setOf(art).board) ?? BOARDS[0];
    return b.light ? b.id : null;
  },
};
