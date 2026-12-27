import type { GameState, PieceDef } from "@/game/types";
import { chosenExit, exitNeeds, EXITS, sheetsFor, type Sheet } from "./catalog";
import type { CaptureStyle } from "./types";

const files = import.meta.glob<string>("../assets/fx/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
export const picture = (sheet: Sheet) => files[`../assets/fx/${sheet}.webp`];

const asked = new Set<string>();

/** The pieces this game can put on the board. */
export const pieces = (state: GameState): PieceDef[] =>
  (state.startingPieceIds ?? Object.keys(state.registry))
    .map((id) => state.registry[id])
    .filter(Boolean);

/** Fetches the sheets this game's pieces can use, once the page is idle. */
export function preloadFx(state: GameState, style?: CaptureStyle): () => void {
  const sheets = pieces(state).flatMap(sheetsFor);
  if (!state.standard) sheets.push(EXITS.fall.sheet!);
  const all = exitNeeds(chosenExit(undefined, style))?.sheet;
  if (all) sheets.push(all);
  const urls = new Set(sheets.map(picture));
  const load = () => {
    for (const url of urls) {
      if (asked.has(url)) continue;
      asked.add(url);
      new Image().src = url;
    }
  };
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(load, { timeout: 1500 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(load, 300);
  return () => clearTimeout(id);
}
