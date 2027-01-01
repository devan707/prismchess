import type { Seen } from "@/lib/home-feed";

const KEY = "pc:feedSeen";
/** The newest ones are kept. */
const MOST = 300;

/** What this device saw in the feed on Home, so the next visit starts with something else. */
export function readSeen(): Seen {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return all && typeof all === "object" && !Array.isArray(all)
      ? Object.fromEntries(Object.entries(all).filter((x): x is [string, [number, number]] => Array.isArray(x[1]) && x[1].length === 2 && x[1].every((n) => typeof n === "number")))
      : {};
  } catch { return {}; }
}

export function noteSeen(id: string, now = Date.now()) {
  const all = readSeen();
  all[id] = [(all[id]?.[0] ?? 0) + 1, now];
  const kept = Object.entries(all).sort((a, b) => b[1][1] - a[1][1]).slice(0, MOST);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept))); } catch { /* private mode */ }
}
