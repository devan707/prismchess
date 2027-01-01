import type { SupportReach } from "@/lib/support.functions";

/** What the staff's list goes by, for one message. */
export interface InboxTicket {
  status: string;
  reach: SupportReach;
  reply_email: string | null;
  created_at: string;
  /** It's in the forum too, where anyone can answer it. */
  forum_topic?: unknown;
  /** The last time the staff answered: here, in a private message, or in the forum. */
  answered_at: string | null;
  /** The last time the player wrote after the first answer. */
  wrote_back_at: string | null;
}

/** needs: it waits for the staff. waiting: answered, and the player hasn't said more. read: no answer can
 *  reach them, so there's nothing to write. done: closed. */
export type InboxPlace = "needs" | "waiting" | "read" | "done";

export function placeOf(t: InboxTicket): InboxPlace {
  if (t.status !== "open") return "done";
  if (t.answered_at) return t.wrote_back_at && t.wrote_back_at > t.answered_at ? "needs" : "waiting";
  return t.reach === "account" || t.reach === "device" || t.reply_email || t.forum_topic ? "needs" : "read";
}

const since = (t: InboxTicket) => (t.answered_at && t.wrote_back_at) || t.created_at;
/** What's in the forum first, as players are told. Then what has waited longest. */
export const firstToReply = (a: InboxTicket, b: InboxTicket) => +!!b.forum_topic - +!!a.forum_topic || since(a).localeCompare(since(b));

export function inbox<T extends InboxTicket>(tickets: T[]): Record<InboxPlace, T[]> {
  const out: Record<InboxPlace, T[]> = { needs: [], waiting: [], read: [], done: [] };
  for (const t of tickets) out[placeOf(t)].push(t);
  out.needs.sort(firstToReply);
  return out;
}

/** One thing somebody wrote, in a conversation or a forum topic. */
export interface Said { at: string; staff: boolean }

/** When the staff last answered and when the player last wrote after that began, from everything that was said.
 *  Times are compared as text, so all of them come from the database. */
export function lastWords(answers: string[], said: Said[]): Pick<InboxTicket, "answered_at" | "wrote_back_at"> {
  const last = (times: string[]) => times.reduce<string | null>((m, t) => (!m || t > m ? t : m), null);
  const answered_at = last([...answers, ...said.filter((s) => s.staff).map((s) => s.at)]);
  return { answered_at, wrote_back_at: answered_at ? last(said.filter((s) => !s.staff && s.at > answered_at).map((s) => s.at)) : null };
}
