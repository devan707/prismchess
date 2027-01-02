// Server-only. What an online game tells a player who may not be looking at it:
// one line in the bell, and one on the phone for whoever turned that on.
import type { PushPayload } from "./push.server";

export type MatchNotice =
  | "match_joined"
  | "match_challenge"
  | "match_ready"
  | "match_started"
  | "match_reopened"
  | "match_draw"
  | "match_over"
  | "match_rematch"
  | "match_chat";

/** Where a game stands. The newest one says it all, so the ones before it are done. */
const STAND: MatchNotice[] = ["match_joined", "match_ready", "match_started", "match_reopened", "match_draw", "match_over", "match_rematch"];

export const matchLink = (matchId: string) => `/multiplayer/${matchId}`;

interface Tell {
  kind: MatchNotice;
  title: string;
  body: string;
  matchId: string;
  /** Where the notice goes, when it isn't the game itself. */
  link?: string;
  /** Someone is waiting for the answer this minute, so it stays on the screen longer. */
  now?: boolean;
}

/** Tells one player. Never fails the step it belongs to. */
export async function tellPlayer(userId: string | null | undefined, { kind, title, body, matchId, link = matchLink(matchId), now }: Tell): Promise<void> {
  if (!userId) return;
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    if (kind === "match_chat") {
      // One notice for a chat until it's read, however many lines come in.
      const { data: waiting } = await db
        .from("notifications").select("id").eq("user_id", userId).eq("kind", kind).eq("link", link).is("read_at", null).limit(1);
      if (waiting?.length) return;
    } else {
      await db
        .from("notifications").update({ read_at: new Date().toISOString() })
        .eq("user_id", userId).eq("link", matchLink(matchId)).in("kind", STAND).is("read_at", null);
    }
    const { error } = await db.from("notifications").insert({ user_id: userId, kind, title, body, link, metadata: { match: matchId, ...(now ? { now: true } : {}) } });
    if (error) throw new Error(error.message);
    const { sendPushBackground } = await import("./push.server");
    const payload: PushPayload = { title, body, url: link, tag: `match:${matchId}:${kind === "match_chat" ? "chat" : "state"}` };
    sendPushBackground(userId, payload);
  } catch (e) {
    console.warn("[match] notice failed:", (e as Error).message);
  }
}
