// Server-only. Private messages that should also ring the player's bell.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Sends a private message from staff. Returns the conversation, or null when it
 *  can't be sent: a block, or staff answering their own request. */
export async function messagePlayer(
  asStaff: SupabaseClient<Database>,
  staffId: string,
  playerId: string,
  body: string,
): Promise<string | null> {
  if (staffId === playerId) return null;
  const [user_a, user_b] = staffId < playerId ? [staffId, playerId] : [playerId, staffId];
  const find = () => asStaff.from("dm_threads").select("id").eq("user_a", user_a).eq("user_b", user_b).maybeSingle();
  let { data: thread } = await find();
  if (!thread) {
    ({ data: thread } = await asStaff.from("dm_threads").insert({ user_a, user_b }).select("id").maybeSingle());
  }
  if (!thread) return null;
  const { error } = await asStaff.from("dm_messages").insert({ thread_id: thread.id, sender_id: staffId, body });
  if (error) {
    console.warn("[message] not sent:", error.message);
    return null;
  }
  return thread.id;
}

/** One bell notice per conversation until it is read, so a chat doesn't fill the bell. */
export async function bellAboutMessage(playerId: string, threadId: string, senderName: string): Promise<void> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const link = `/messages/${threadId}`;
  const { data: waiting } = await db
    .from("notifications").select("id").eq("user_id", playerId).eq("link", link).is("read_at", null).limit(1);
  if (waiting?.length) return;
  const { error } = await db
    .from("notifications")
    .insert({ user_id: playerId, kind: "message", title: `New message from ${senderName}`, link });
  if (error) throw new Error(error.message);
}
