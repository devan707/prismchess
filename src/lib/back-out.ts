/** Backing out of an online game before it starts. */

/** Kept with the game when someone backs out, as a "system" event. */
export interface BackOut {
  what: "back_out";
  /** Who had joined, and is out now. */
  guest: string;
}

/** Also kept that way: the host never tapped Ready, or put the challenge back up after that. */
export interface TooLate { what: "too_late" }
export interface PutBack { what: "put_back" }

/** How long the one who is out leaves the seat to others, in the public lobby. */
export const SEAT_FOR_OTHERS_MS = 5 * 60 * 1000;

const isBackOut = (payload: unknown): payload is BackOut => (payload as BackOut | null)?.what === "back_out";

type Event = { kind: string; actor_id: string | null; payload: unknown; created_at: string };

/** What last happened to this game before its first move. */
function lastNote<E extends Event>(events: E[]): E | null {
  return events.filter((e) => e.kind === "system" && !!(e.payload as { what?: string } | null)?.what)
    .sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1) ?? null;
}

/** The last time someone backed out of this game, unless something else happened since. */
export function lastBackOut<E extends Event>(events: E[]): (E & { payload: BackOut }) | null {
  const last = lastNote(events);
  return last && isBackOut(last.payload) ? (last as E & { payload: BackOut }) : null;
}

/** Whether this player was just let go from this public game, and has to wait a little. A
 *  friend with the link may always come back: that seat is theirs. */
export function mustWait(events: Event[], userId: string, visibility: string, now = Date.now()): boolean {
  if (visibility !== "public") return false;
  return events.some((e) => e.kind === "system" && isBackOut(e.payload) && e.payload.guest === userId && now - Date.parse(e.created_at) < SEAT_FOR_OTHERS_MS);
}
