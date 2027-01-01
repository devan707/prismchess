import type { DayGame, FeedItem, TopicItem } from "@/lib/feed.functions";
import type { Liked } from "./Reactions";

/** The feed as someone left it, so coming back from a post finds the same place. Only in their
 *  own browser, and only for a few minutes. */
export interface Kept { items: FeedItem[]; next: string | null; day: DayGame | null; pinned: { id: string; title: string }[] }
const FRESH = 5 * 60_000;
let kept: { for: string; at: number; feed: Kept } | null = null;

export const keepFeed = (viewer: string, feed: Kept) => { kept = { for: viewer, at: kept?.for === viewer ? kept.at : Date.now(), feed }; };
export const keptFeed = (viewer: string) => (kept?.for === viewer && Date.now() - kept.at < FRESH ? kept.feed : null);
/** Someone posted, answered or blocked: the next look starts fresh. */
export const forgetFeed = () => { kept = null; forgotten = Date.now(); };
let forgotten = 0;
/** When that was, for the feed on Home. */
export const forgottenAt = () => forgotten;
/** A heart or reaction on the post's own page shows in the feed too. */
export function changeKept(id: string, to: <T extends Liked>(post: T) => T) {
  if (kept) kept = { ...kept, feed: { ...kept.feed, items: changeTopic(kept.feed.items, id, to) } };
}
export const changeTopic = (items: FeedItem[], id: string, to: <T extends Liked>(post: T) => T) =>
  items.map((x) => (x.kind === "topic" && x.id === id ? (to(x) as TopicItem) : x));
