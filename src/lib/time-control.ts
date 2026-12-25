/** Time controls in words, and clocks as text. */
import { parseTimeControl } from "./chess-setup";

const minutesText = (n: number) => `${n} minute${n === 1 ? "" : "s"}`;

/** For small spaces: "10 min", "3 min + 2 s", "3 days a move". */
export function shortTimeControl(tc: string): string {
  const t = parseTimeControl(tc);
  if (!t) return tc;
  if (t.minutes === null) return "3 days a move";
  return t.increment ? `${t.minutes} min + ${t.increment} s` : `${t.minutes} min`;
}

/** For someone who has never seen a chess clock. */
export function longTimeControl(tc: string): string {
  const t = parseTimeControl(tc);
  if (!t) return tc;
  if (t.minutes === null) return "No rush: 3 days for each move";
  const base = `${minutesText(t.minutes)} each`;
  return t.increment ? `${base}, plus ${t.increment} seconds for every move` : base;
}

/** MM:SS, tenths in the last ten seconds, or days and hours for slow games. */
export function formatClock(ms: number): string {
  const left = Math.max(0, ms);
  if (left > 0 && left < 10_000) {
    const tenths = Math.floor(left / 100);
    return `0:0${Math.floor(tenths / 10)}.${tenths % 10}`;
  }
  const s = Math.floor(left / 1000);
  if (s >= 24 * 3600) return `${Math.floor(s / (24 * 3600))}d ${Math.floor((s % (24 * 3600)) / 3600)}h`;
  const two = (n: number) => String(n).padStart(2, "0");
  if (s >= 3600) return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}
