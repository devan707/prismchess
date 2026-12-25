/** The step between someone sitting down and the first move. Joining counts as ready, so only
 *  the player who posted the challenge still has to tap. */

/** How long they have for it. A friend who came by a private link has no limit. */
export const READY_MS = 2 * 60_000;
/** A tap right at the end may take a moment to get here, and still counts. */
export const READY_GRACE_MS = 3_000;
/** From the tap to the clock, so the other player can look back at the board. */
export const COUNTDOWN_MS = 5_000;
/** Phones and servers don't agree on the time to the second. */
const EARLY_MS = 1_000;

const time = (at: string | null | undefined) => (at ? Date.parse(at) : null);

/** When a game someone just joined has to start. Null when it can wait. */
export const readyUntil = (visibility: string, now = Date.now()) => (visibility === "public" ? new Date(now + READY_MS).toISOString() : null);

interface Waiting { status: string; expires_at?: string | null }

/** Milliseconds left to tap Ready. Null when there's no limit. */
export function readyLeft(m: Waiting, now = Date.now()): number | null {
  const until = m.status === "ready_check" ? time(m.expires_at) : null;
  return until === null ? null : Math.max(0, until - now);
}

/** Whether nobody can start it any more. */
export function tooLate(m: Waiting, now = Date.now()): boolean {
  const until = m.status === "ready_check" ? time(m.expires_at) : null;
  return until !== null && now >= until + READY_GRACE_MS;
}

/** Without a limit, a friend may have joined hours ago and be gone. Then their being ready is
 *  old news, and they're asked again before their clock runs. */
export const isOldNews = (m: Waiting & { updated_at: string }, now = Date.now()) =>
  !m.expires_at && now - Date.parse(m.updated_at) > READY_MS;

/** A challenge that came off the list because its host never tapped Ready. The time it had
 *  stays with it, which no other game that never started has. */
export const cameDown = (m: Waiting & { visibility?: string }) => m.status === "aborted" && m.visibility === "public" && !!m.expires_at;

/** Seconds until the first move of a game that is about to start. Null once it's on. */
export function startsIn(m: { status: string; last_clock_update_at: string | null }, moves: number, now = Date.now()): number | null {
  const at = m.status === "active" && moves === 0 ? time(m.last_clock_update_at) : null;
  return at !== null && at > now ? Math.min(COUNTDOWN_MS / 1000, Math.ceil((at - now) / 1000)) : null;
}

/** Whether a move came in before the countdown was over. */
export const beforeStart = (at: number | null, now = Date.now()) => at !== null && at - now > EARLY_MS;
