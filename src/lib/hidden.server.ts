// Server-only. Things hidden from other players, by reports or by staff. Their
// maker and staff can still open them, with a line that says so.
import { signedInUserId } from "./signed-in-user.server";

/** Where a reported thing is kept, and every name it can be reported under. */
export const POSTS = {
  forum_topic: { table: "forum_topics", kinds: ["forum_topic"] },
  forum_reply: { table: "forum_replies", kinds: ["forum_reply"] },
  comment: { table: "game_comments", kinds: ["comment"] },
  game: { table: "published_games", kinds: ["game", "cover"] },
  cover: { table: "published_games", kinds: ["game", "cover"] },
  piece: { table: "custom_pieces", kinds: ["piece"] },
} as const;
export type PostKind = keyof typeof POSTS;
export const isPost = (kind: string): kind is PostKind => Object.hasOwn(POSTS, kind);

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export async function isHidden(kind: string, id: string): Promise<boolean> {
  if (!isPost(kind)) return false;
  const { data } = await (await admin()).from(POSTS[kind].table).select("is_hidden").eq("id", id).maybeSingle();
  return data?.is_hidden === true;
}

async function whoAmI(): Promise<{ id: string; staff: boolean } | null> {
  const id = await signedInUserId();
  if (!id) return null;
  const { isModerator } = await import("./art.server");
  return { id, staff: await isModerator(id) };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

/** A hidden game or public piece by its link, if the person asking made it or is staff. */
export async function hiddenForMe<T extends "published_games" | "custom_pieces">(table: T, slug: string) {
  const me = await whoAmI();
  if (!me) return null;
  let q = (await admin()).from(table as "published_games").select("*").eq(UUID.test(slug) ? "id" : "slug", slug).eq("is_hidden", true);
  if (table === "custom_pieces") q = q.eq("visibility" as never, "public" as never);
  if (!me.staff) q = q.eq("author_id", me.id);
  const { data } = await q.maybeSingle();
  return data as unknown as import("@/integrations/supabase/types").Database["public"]["Tables"][T]["Row"] | null;
}

/** A player's own hidden comments on a game or piece, or all of them for staff. */
export async function hiddenCommentsForMe(column: "game_id" | "piece_id" | "builtin_id", id: string) {
  const me = await whoAmI();
  if (!me) return [];
  let q = (await admin()).from("game_comments")
    .select("id, parent_id, reply_to, author_id, body, created_at, is_hidden, like_count").eq(column, id).eq("is_hidden", true);
  if (!me.staff) q = q.eq("author_id", me.id);
  return (await q).data ?? [];
}

/** Staff looked at it. Put back: it shows again and reports can't hide it again.
 *  Kept hidden: its reports are done. */
export async function settlePost(kind: PostKind, id: string, putBack: boolean, by: string) {
  const db = await admin();
  const { table, kinds } = POSTS[kind];
  // The reports first, so a new one can't hide it again in between.
  const { error: rErr } = await db.from("reports").update({
    status: putBack ? "dismissed" : "resolved", handled_by: by, handled_at: new Date().toISOString(),
    resolution: putBack ? "Put back" : "Kept hidden",
  }).eq("target_id", id).in("target_type", [...kinds]).in("status", putBack ? ["open", "resolved"] : ["open"]);
  if (rErr) throw new Error(rErr.message);
  const { error } = await db.from(table).update({ is_hidden: !putBack }).eq("id", id);
  if (error) throw new Error(error.message);
}
