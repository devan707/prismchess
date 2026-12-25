import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** How far a player has come, counted from what they really did. */
export interface MyStart {
  /** Setup is finished. */
  ready: boolean;
  picture: boolean;
  /** Games they finished, against anyone. */
  games: number;
  pieces: number;
  /** Topics and replies in the community. */
  posts: number;
}

export const getMyStart = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyStart> => {
    const { supabase: db, userId } = context;
    const count = { count: "exact" as const, head: true };
    const [me, solo, online, pieces, topics, replies] = await Promise.all([
      db.rpc("get_my_profile"),
      db.from("solo_games").select("id", count).eq("user_id", userId),
      db.from("matches").select("id", count).eq("status", "finished").or(`host_id.eq.${userId},guest_id.eq.${userId}`),
      db.from("custom_pieces").select("id", count).eq("author_id", userId),
      db.from("forum_topics").select("id", count).eq("author_id", userId),
      db.from("forum_replies").select("id", count).eq("author_id", userId),
    ]);
    // A wrong zero would ask for something they already did.
    const failed = [me, solo, online, pieces, topics, replies].find((r) => r.error);
    if (failed?.error) throw new Error(failed.error.message);
    const profile = me.data as { onboarded?: boolean; avatar?: string | null; avatar_url?: string | null } | null;
    return {
      ready: profile?.onboarded === true,
      picture: !!(profile?.avatar || profile?.avatar_url),
      games: (solo.count ?? 0) + (online.count ?? 0),
      pieces: pieces.count ?? 0,
      posts: (topics.count ?? 0) + (replies.count ?? 0),
    };
  });
