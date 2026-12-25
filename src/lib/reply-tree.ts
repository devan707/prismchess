/** How deep a talk goes on the page: a reply, an answer, and an answer to that. */
export const DEEP = 3;

interface Said { id: string; under: string[] }
export interface Branch<R> {
  id: string;
  /** Null where a reply was deleted, or isn't shown to this reader, and answers to it stayed. */
  reply: R | null;
  under: Branch<R>[];
}

/** Replies as people read them, each with its answers under it. They come in, and stay, in the order they were written. */
export function replyTree<R extends Said>(replies: R[]): Branch<R>[] {
  const all = new Map<string, Branch<R>>(replies.map((r) => [r.id, { id: r.id, reply: r, under: [] }]));
  const top: Branch<R>[] = [];
  const placed = new Set<string>();
  for (const r of replies) {
    let list = top;
    // Down the path to it, with an empty place where one is missing.
    for (const id of r.under.slice(0, DEEP - 1)) {
      const step = all.get(id) ?? { id, reply: null, under: [] };
      all.set(id, step);
      if (!placed.has(id)) { placed.add(id); list.push(step); }
      list = step.under;
    }
    if (!placed.has(r.id)) { placed.add(r.id); list.push(all.get(r.id)!); }
  }
  return top;
}

/** Leaves out what blocked players wrote, and everything under it. */
export function withoutBlocked<R extends Said & { author_id: string }>(replies: R[], blocked: Set<string>): R[] {
  if (!blocked.size) return replies;
  const gone = new Set(replies.filter((r) => blocked.has(r.author_id)).map((r) => r.id));
  return replies.filter((r) => !gone.has(r.id) && !r.under.some((id) => gone.has(id)));
}
