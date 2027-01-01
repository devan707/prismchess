// Server-only. The names of the pictures in the gallery, for the Wizard to pick from.
import { PIECE_LIBRARY } from "@/game/pieces";
import { LIBRARY, MATCHABLE_PIECES } from "@/looks/catalog";

let all: string | undefined;
/** Many are there twice, seen from another side. Those count once. */
export function pictures(): string {
  if (all === undefined) {
    const names = Object.values(LIBRARY).map((l) => l.name).concat(MATCHABLE_PIECES.flatMap((id) => PIECE_LIBRARY[id]?.name ?? []));
    all = [...new Set(names)].filter((n) => !names.some((o) => o !== n && n.startsWith(`${o} `))).join(", ");
  }
  return all;
}
