import { useEffect } from "react";
import { startMapScore } from "@/audio/map-score";
import score from "@/assets/realms/dark-prism-map.mp3.asset.json";

/** Mounted only while the map, not its story or trailer, is visible. */
export function MapMusic() {
  useEffect(() => startMapScore(score.url), []);
  return null;
}