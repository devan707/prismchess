import type { Notification } from "@/lib/notifications.functions";

/** Notices that someone did something with what you made or said. Words come
 *  before likes, because they wait for an answer. */
const KINDS = ["comment_reply", "game_comment", "forum_reply", "made_note", "made_rated", "made_played", "made_liked"];
export const wantsAnswer = (kind: string) => kind !== "made_note" && spotOf(kind) !== undefined;
/** The part of the page a notice is about. */
export const spotOf = (kind: string) => (kind === "game_comment" || kind === "comment_reply" ? "comments" : kind === "forum_reply" ? "replies" : kind === "made_note" ? "notes" : undefined);

const KEY = "pc:comeBackClosed";
/** Closing the card closes it for everything that happened until then. The bell keeps the rest. */
export function closedUntil(): string {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}
export function closeUntil(at: string) {
  try { localStorage.setItem(KEY, at); } catch { /* private mode */ }
}

export function toComeBackFor(notices: Notification[], after = ""): Notification | null {
  const since = after ? Date.parse(after) : 0;
  return (
    notices
      .filter((n) => !n.read_at && n.link && KINDS.includes(n.kind) && Date.parse(n.created_at) > since)
      .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || Date.parse(b.created_at) - Date.parse(a.created_at))[0] ?? null
  );
}
