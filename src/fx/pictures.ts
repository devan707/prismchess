import type { GameState } from "@/game/types";
import { sheetsFor, type Sheet } from "./catalog";

const files = import.meta.glob<string>("../assets/fx/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
export const picture = (sheet: Sheet) => files[`../assets/fx/${sheet}.webp`];

const asked = new Set<string>();

/** Fetches the sheets this game's pieces can use, once the page is idle. */
export function preloadFx(state: GameState): () => void {
  const ids = state.startingPieceIds ?? Object.keys(state.registry);
  const urls = new Set(
    ids.flatMap((id) => (state.registry[id] ? sheetsFor(state.registry[id]) : [])).map(picture),
  );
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
