/** Keep notices already opened further down when the newest page is fetched again. */
export function keepOlder<T extends { id: string }>(head: T[], rest: T[]) {
  if (!rest.length) return head;
  const seen = new Set(head.map((n) => n.id));
  return [...head, ...rest.filter((n) => !seen.has(n.id))];
}

/** A refresh keeps older pages only when they still meet the newest page. */
export function keepIfJoined<T extends { id: string }>(head: T[], rest: T[]) {
  if (!rest.length) return head;
  const seen = new Set(head.map((n) => n.id));
  if (!rest.some((n) => seen.has(n.id))) return head;
  return keepOlder(head, rest);
}

/** Replace kept notices with the fresh copy of the same id. */
export function withFreshCopies<T extends { id: string }>(kept: T[], fresh: T[]) {
  if (!fresh.length) return kept;
  const byId = new Map(fresh.map((n) => [n.id, n]));
  return kept.map((n) => byId.get(n.id) ?? n);
}

/** An older page belongs only while the notice it started from is still shown. */
export function olderPageStillFits(items: { id: string }[], cursorId: string) {
  return items.some((n) => n.id === cursorId);
}
