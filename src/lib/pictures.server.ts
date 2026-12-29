// Server-only. The names of the pictures in the gallery, for the Wizard to pick from.
import { LIBRARY } from "@/looks/catalog";

let all: string | undefined;
/** Many are there twice, seen from another side. Those count once. */
export function pictures(): string {
  if (all === undefined) {
    const names = Object.values(LIBRARY).map((l) => l.name);
    all = names.filter((n) => !names.some((o) => o !== n && n.startsWith(`${o} `))).join(", ");
  }
  return all;
}
