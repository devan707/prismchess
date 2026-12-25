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
  const changed = () => listeners.forEach((l) => l());
  return {
    save,
    read,
    listen,
    changed,
    use: () => useSyncExternalStore(listen, read, () => usual),
  };
}

export type BoardChoice = "2d" | "3d";
const usual = kept<BoardChoice>("play:board", "2d", ["2d", "3d"]);

/** A game begun from "Try 3D" has a board of its own, so the player's usual
 *  choice stays as it was. Kept by game: online games can run for days. */
const OWN = "play:game-boards";
const MOST = 30;
type Own = Record<string, BoardChoice>;
/** For browsers that refuse to store anything: lasts for this visit. */
let own: Own | null = null;
const readOwn = (): Own => {
  if (own) return own;
  if (typeof localStorage === "undefined") return {};
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(OWN) ?? "{}");
    own = saved && typeof saved === "object" ? { ...(saved as Own) } : {};
  } catch {
    own = {};
  }
  return own;
};
const saveOwn = (game: string, v: BoardChoice) => {
  const rest = Object.entries(readOwn()).filter(([k]) => k !== game);
  own = Object.fromEntries([...rest, [game, v]].slice(-MOST));
  try {
    localStorage.setItem(OWN, JSON.stringify(own));
  } catch {
    /* private mode */
  }
  usual.changed();
};
const ownBoard = (game?: string): BoardChoice | null => {
  const v = game === undefined ? null : readOwn()[game];
  return v === "2d" || v === "3d" ? v : null;
};

/** Gives this game its own board, and opens it in 3D. */
export const open3D = (game: string) => saveOwn(game, "3d");
/** A rematch goes on with the board of the game before it. */
export function carryBoard(from: string, to: string) {
  const v = ownBoard(from);
  if (v && !ownBoard(to)) saveOwn(to, v);
}
/** The switch in a game: only this game when it has its own board, or the usual choice. */
export const saveBoard = (v: BoardChoice, game?: string) =>
  game !== undefined && ownBoard(game) ? saveOwn(game, v) : usual.save(v);
export const useBoardChoice = (game?: string): BoardChoice =>
  useSyncExternalStore(
    usual.listen,
    () => ownBoard(game) ?? usual.read(),
    () => "2d",
  );

const view = kept<View>("play:3d-scenes", "cinematic", ["quick", "cinematic"]);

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
