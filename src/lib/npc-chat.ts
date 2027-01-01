/** The owner talks with an NPC. What both sides share, without the server. */
import type { NpcPost } from "@/lib/npc-voice";

/** A line that waits for the owner's tap, or what became of it. */
export interface ChatDraft {
  id: string; kind: NpcPost; status: "waiting" | "ready" | "posted" | "dropped" | "left";
  /** Where it goes, in words, and that page. */
  to: string; link: string | null;
  title: string | null; body: string;
  /** A few to pick from. */
  ideas: string[];
}
export interface ChatLine {
  id: string; mine: boolean; body: string; at: string;
  drafts: ChatDraft[];
  /** What it keeps to from now on. */
  rules: { id: string; body: string }[];
}
export interface NpcTalkPage { threadId: string | null; lines: ChatLine[]; /** What the draft it's about says now. */ words?: string }
/** The most letters in one message, as in every private conversation. */
export const CHAT_MOST = 2000;
/** What the owner can say to them in a day. */
export const CHATS_A_DAY = 200;

/** These have a title. */
export const hasTitle = (kind: NpcPost) => kind === "update" || kind === "new_topic";
/** What the owner can have one of them write. */
export const ASKABLE = ["game", "comment", "topic", "reply", "new_topic", "letter", "update"] as const;
export type Askable = (typeof ASKABLE)[number];

/** Letters that mean something in a search stay plain letters. */
export const plainSearch = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&").replace(/[,()"]/g, " ").trim()}%`;

/** Whether a waiting draft may go out while the owner is away. Never an update, a new topic or a letter, never one
 *  the owner said something about, and never one that failed to go out. */
export const mayGoAlone = (row: { kind: NpcPost; why: string; close_started?: boolean }) =>
  !hasTitle(row.kind) && row.kind !== "letter" && !row.close_started && !row.why.startsWith("Staff: ") && !/^It didn't go out|^The bug is fixed/.test(row.why);
