/** The player's own choice of set and board. Kept on this device, and copied
 *  to the account when signed in. null = use what each game's maker picked. */
import { useSyncExternalStore } from "react";

export interface LookPrefs {
  set: string | null;
  board: string | null;
}

const KEY = "play:looks";
const AUTO: LookPrefs = { set: null, board: null };
const listeners = new Set<() => void>();
let current: LookPrefs | null = null;

export function cleanLookPrefs(v: unknown): LookPrefs {
  const o = (v ?? {}) as Record<string, unknown>;
  const id = (x: unknown) => (typeof x === "string" && /^[\w:-]{1,60}$/.test(x) ? x : null);
  return { set: id(o.set), board: id(o.board) };
}

export function loadLookPrefs(): LookPrefs {
  if (typeof window === "undefined") return AUTO;
  if (!current) {
    try {
      current = cleanLookPrefs(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    } catch {
      current = AUTO;
    }
  }
  return current;
}

export function saveLookPrefs(next: LookPrefs) {
  current = cleanLookPrefs(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: keep it for this visit */
  }
  listeners.forEach((l) => l());
}

export function useLookPrefs(): LookPrefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    loadLookPrefs,
    () => AUTO,
  );
}
