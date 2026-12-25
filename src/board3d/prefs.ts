/** The player's choice of board, kept on this device: 2D is always the start,
 *  and what a phone can show says nothing about the player's other screens. */
import { useSyncExternalStore } from "react";
import type { View } from "./board";

function kept<T extends string>(key: string, usual: T, allowed: readonly T[]) {
  const listeners = new Set<() => void>();
  /** For browsers that refuse to store anything: lasts for this visit. */
  let picked: T | null = null;
  const read = (): T => {
    if (picked !== null) return picked;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      /* private mode */
    }
    return allowed.find((v) => v === saved) ?? usual;
  };
  const save = (v: T) => {
    picked = v;
    try {
      localStorage.setItem(key, v);
    } catch {
      /* private mode */
    }
    listeners.forEach((l) => l());
  };
  const listen = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return { save, use: () => useSyncExternalStore(listen, read, () => usual) };
}

const board = kept("play:board", "2d", ["2d", "3d"] as const);
const view = kept<View>("play:3d-scenes", "cinematic", ["quick", "cinematic"]);

export const saveBoard = board.save;
export const useBoardChoice = board.use;
export const saveScenes = view.save;
export const useScenes = view.use;

let able: boolean | null = null;
/** Whether this browser can draw in 3D at all. */
export function canShow3D(): boolean {
  if (able !== null) return able;
  if (typeof document === "undefined") return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    able = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    able = false;
  }
  return able;
}
