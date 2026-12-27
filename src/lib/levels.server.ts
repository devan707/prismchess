// Server-only. Points for what other players do, which come while the maker may be away.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { badgesOf } from "@/lib/badges";

/** Counts a maker's points again after someone played or liked something of theirs, and tells
 *  them in the bell about a badge that brought. Gives back the points it added. */
export async function refreshMaker(userId: string): Promise<number> {
  const { data, error } = await db.rpc("refresh_player", { _user: userId });
  if (error) throw new Error(error.message);
  const news = data as { gained: number; badges: string[] } | null;
  const badges = badgesOf(news?.badges);
  if (badges.length) {
    const { error: failed } = await db.from("notifications").insert(
      badges.map((b) => ({ user_id: userId, kind: "new_badge", title: `New badge: ${b.name}`, body: b.line, link: "/badges" })),
    );
    if (failed) throw new Error(failed.message);
  }
  return news?.gained ?? 0;
}
