/** Something with a moment, newest first in the feed. The moment is the database's own text, which sorts as it reads. */
interface Timed { at: string }

/** One page out of several lists that each come newest first. `most` is how many each list was
 *  asked for: one that came back full may have more, so nothing older than its last is shown yet.
 *  That way nothing is skipped, and the next page starts right after this one. */
export function mergePage<T extends Timed>(lists: T[][], most: number, want: number): { items: T[]; next: string | null } {
  const full = lists.filter((l) => l.length >= most);
  const edge = full.map((l) => l[l.length - 1].at).sort().pop() ?? "";
  const ready = lists.flat().filter((x) => x.at >= edge).sort((a, b) => b.at.localeCompare(a.at));
  const items = ready.slice(0, want);
  const cut = ready.length > want;
  // Two things of the very same moment stay on one page.
  while (cut && ready[items.length] && ready[items.length].at === items[items.length - 1].at) items.push(ready[items.length]);
  return { items, next: items.length && (items.length < ready.length || full.length) ? items[items.length - 1].at : null };
}

/** The day where most players are, so a day's things stay together. */
export const dayOf = (iso: string | number) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

/** Puts what belongs together into the place of its newest. */
export function together<T>(items: T[], keyOf: (x: T) => string | null, join: (group: T[]) => T): T[] {
  const groups = new Map<string, T[]>();
  for (const x of items) { const k = keyOf(x); if (k) groups.set(k, [...(groups.get(k) ?? []), x]); }
  const done = new Set<string>();
  return items.flatMap((x) => {
    const k = keyOf(x);
    if (!k) return [x];
    if (done.has(k)) return [];
    done.add(k);
    const group = groups.get(k)!;
    return [group.length > 1 ? join(group) : x];
  });
}

/** The same one for everybody all day, another one tomorrow, and each once before any comes back. */
export function pickOfTheDay<T>(all: T[], now = Date.now()): T | null {
  if (!all.length) return null;
  const day = Math.floor(Date.parse(dayOf(now)) / 86_400_000);
  // A step that shares no factor with the number of games visits them all.
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  let step = Math.max(1, Math.round(all.length * 0.62));
  while (gcd(step, all.length) !== 1) step++;
  return all[(day * step) % all.length];
}

/** The game of the day leads a quiet feed. When people posted today, their posts do, and it comes after two. */
export function dayGameAt(items: { at: string; kind: string }[], now = Date.now()): number {
  const fresh = items.filter((x) => now - Date.parse(x.at) < 86_400_000).length;
  return fresh ? Math.min(2, items.length) : 0;
}

/** The words of a post on one line, for a list. */
export const oneLine = (body: string) => body.replaceAll("**", "").replace(/(^|\n)[-•] /g, "$1• ").replace(/\s+/g, " ").trim();
