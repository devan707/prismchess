import { useSyncExternalStore } from "react";

/** Putting Prism Chess on a phone's home screen. Android can do it in one tap,
 *  through the browser's own question. An iPhone only does it by hand. */
type InstallEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };
export type InstallWay = "ask" | "iphone" | "android";

const DISMISSED_KEY = "pc:installCardClosed";
let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we ask at a better moment
    offer = e as InstallEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => { offer = null; closeInstallCard(); });
}

/** How this device can do it. Null when it can't, or it's already open from there. */
export function installWay(): InstallWay | null {
  if (typeof window === "undefined") return null;
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (standalone) return null;
  const ua = navigator.userAgent;
  // An iPad says it's a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  if (!/Android/.test(ua)) return null;
  return offer ? "ask" : "android";
}

export function useInstallWay(): InstallWay | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, installWay, () => null);
}

/** The browser's own question. True when they said yes. */
export async function askToInstall(): Promise<boolean> {
  const e = offer;
  if (!e) return false;
  offer = null; // it works once
  const { outcome } = await e.prompt();
  changed();
  return outcome === "accepted";
}

export function closeInstallCard() {
  try { localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* private mode */ }
  changed();
}
export function installCardClosed(): boolean {
  try { return localStorage.getItem(DISMISSED_KEY) === "1"; } catch { return true; }
}
