/** The player's animation switch. Until they touch it, it follows the device's
 *  "reduce motion" setting. Kept on this device, because motion that suits a
 *  computer may not suit a phone. */
import { useSyncExternalStore } from "react";

const KEY = "play:animations";
const listeners = new Set<() => void>();
/** For browsers that refuse to store anything: lasts for this visit. */
let picked: boolean | null = null;
const reduced = () =>
  typeof window === "undefined" ? null : window.matchMedia("(prefers-reduced-motion: reduce)");

function read(): boolean {
  if (picked !== null) return picked;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* private mode */
  }
  return saved === null ? !reduced()?.matches : saved === "1";
}

/** The same, for code that isn't a component. */
export const animationsOn = read;

export function saveAnimations(on: boolean) {
  picked = on;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}

export function useAnimations(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      const media = reduced();
      media?.addEventListener("change", l);
      return () => {
        listeners.delete(l);
        media?.removeEventListener("change", l);
      };
    },
    read,
    () => true,
  );
}
