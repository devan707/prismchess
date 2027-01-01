import { noteFeed } from "@/lib/feed-stats.functions";
import { learn, type Entry, type Invite, type Seen, type Taste } from "@/lib/home-feed";
import { countsHere } from "@/lib/leaders";

const SEEN = "pc:feedSeen", TASTE = "pc:feedTaste", AWAY = "pc:feedNotNow", VISIT = "pc:feedVisit";
const DAY = 86_400_000;
/** The newest ones are kept. */
const MOST = 300;

function read(key: string): Record<string, unknown> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return all && typeof all === "object" && !Array.isArray(all) ? (all as Record<string, unknown>) : {};
  } catch { return {}; }
}
function write(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } }

/** What this device saw in the feed on Home, so the next visit starts with something else. */
export const readSeen = (): Seen => Object.fromEntries(Object.entries(read(SEEN)).filter((x): x is [string, [number, number, number?]] =>
  Array.isArray(x[1]) && (x[1].length === 2 || x[1].length === 3) && x[1].every((n) => typeof n === "number")));
function keepSeen(all: Seen) { write(SEEN, Object.fromEntries(Object.entries(all).sort((a, b) => b[1][1] - a[1][1]).slice(0, MOST))); }
export function noteSeen(id: string, now = Date.now()) {
  const all = readSeen(), was = all[id];
  keepSeen({ ...all, [id]: [(was?.[0] ?? 0) + 1, now, was?.[2] ?? 0] });
}
function noteDid(id: string, now = Date.now()) {
  const all = readSeen();
  keepSeen({ ...all, [id]: [Math.max(1, all[id]?.[0] ?? 0), now, 1] });
}

/** What they tend to stop for. It stays on their device. */
export const readTaste = (): Taste => Object.fromEntries(Object.entries(read(TASTE)).filter((x): x is [string, number] => typeof x[1] === "number" && Number.isFinite(x[1])));

/** Invitations they put away, for two weeks. */
export const putAway = (now = Date.now()): string[] => Object.entries(read(AWAY)).flatMap(([id, at]) => (typeof at === "number" && now - at < 14 * DAY ? [id] : []));
export const notNow = (id: Invite, now = Date.now()) => write(AWAY, { ...read(AWAY), [id]: now });

// ── What everyone's feed learns from ────────────────────────────────────────
/** Waiting to be added to the day's totals. */
const waiting = new Map<string, { seconds: number; act: boolean }>();
/** Each card counts once while the app stays open. */
const told = new Set<string>();

/** One look at a card: how long, and whether they did something with it. A card that flew by isn't seen,
 *  so what somebody missed comes back. */
export function looked(e: Entry, seconds: number, acted: boolean) {
  write(TASTE, learn(readTaste(), e, seconds, acted));
  if (acted) noteDid(e.id);
  const was = waiting.get(e.id);
  if (!told.has(e.id)) waiting.set(e.id, { seconds: Math.min(60, Math.round((was?.seconds ?? 0) + seconds)), act: acted || !!was?.act });
}
/** Sends the totals on, without who. Only on the real site, so trying things out here counts for nothing. */
export function tellAll() {
  if (!waiting.size) return;
  const items = [...waiting].slice(0, 40).map(([item, x]) => ({ item, ...x }));
  for (const { item } of items) { waiting.delete(item); told.add(item); }
  if (countsHere(location.hostname)) noteFeed({ data: { items } }).catch(() => { /* only a number */ });
}
/** One visit a day, and how long since the last one. */
export function visited(now = Date.now()) {
  const today = Math.floor(now / DAY), last = read(VISIT)["day"];
  if (last === today) return;
  write(VISIT, { day: today });
  waiting.set(`visit:${typeof last !== "number" ? "new" : today - last <= 7 ? "back" : "late"}`, { seconds: 0, act: false });
}
