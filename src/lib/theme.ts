import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

const KEY = "play:theme";
const listeners = new Set<() => void>();

/** Runs in <head> before anything is drawn, so a light page never starts dark. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export const currentTheme = (): Theme =>
  document.documentElement.classList.contains("light") ? "light" : "dark";

/** Kept on this device. Dark is the default, so only light is stored. */
export function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("light", theme === "light");
  try {
    if (theme === "light") localStorage.setItem(KEY, theme);
    else localStorage.removeItem(KEY);
  } catch {
    /* private window: it lasts until the page closes */
  }
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    currentTheme,
    () => "dark",
  );
}
