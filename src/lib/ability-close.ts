/** One request that still needs the closing reply, or already has it. */
export interface CloseRow { id: string; author_id: string | null; told: boolean }

export interface CloseStore {
  blocked(player: string): Promise<boolean>;
  /** True when this player's closing notice for that request is already written. */
  noticeWritten(player: string, requestId: string): Promise<boolean>;
  writeNotice(player: string, requestId: string): Promise<void>;
  markTold(requestId: string): Promise<void>;
}

/** The mark a closing post writes on its own reply. It does not replace the facts a retry uses. */
export function closeMark(): { close_started: true } {
  return { close_started: true };
}

/** Facts a retry reuses. A closing mark must leave these as they were. */
export function retryFacts(row: { facts?: string | null }): string | null {
  const facts = row.facts ?? null;
  if (!facts?.startsWith("#assign-outcome ")) return facts;
  const next = facts.indexOf("\n");
  return next < 0 ? null : facts.slice(next + 1) || null;
}

/** A closing reply that didn't finish can go back to the staff. A finished one stays left.
 *  Only the reply marked when its own closing post started can come back.
 *  A request-level closing notice is not enough, and a posted first reply stays posted. */
export function shouldReopenClose(reply: {
  status: string;
  why: string | null;
  closeStarted: boolean;
  unfinished: boolean;
}): boolean {
  if (!reply.unfinished || !reply.closeStarted) return false;
  if (reply.status === "left") return String(reply.why ?? "").startsWith("It didn't go out");
  return reply.status === "posted";
}

/** Tell each unfinished parent and duplicate. Look at the duplicates first.
 *  A request is marked told only after its own notice is written. A notice already written is not sent again.
 *  A failed notice throws, and that request stays untold. */
export async function finishClosing(store: CloseStore, parent: CloseRow, duplicates: CloseRow[]): Promise<void> {
  for (const row of duplicates) await tellOne(store, row);
  await tellOne(store, parent);
}

async function tellOne(store: CloseStore, row: CloseRow): Promise<void> {
  if (row.told) return;
  if (row.author_id && !(await store.blocked(row.author_id))) {
    if (!(await store.noticeWritten(row.author_id, row.id))) await store.writeNotice(row.author_id, row.id);
  }
  await store.markTold(row.id);
}
