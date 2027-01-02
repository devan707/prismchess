// Server-only. A bell notice for people in a topic when someone replies.
import { npcById } from "@/lib/npcs";

/** Tells whoever was answered and whoever started the topic, and up to 30 others who replied. Someone who
 *  hasn't read the last notice about this topic doesn't get another one. */
export async function notifyTopic(topicId: string, replierId: string, answers?: string): Promise<void> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [{ data: topic }, { data: replies }, { data: replier }, { data: answered }] = await Promise.all([
    db.from("forum_topics").select("author_id, title").eq("id", topicId).maybeSingle(),
    db.from("forum_replies").select("author_id").eq("topic_id", topicId).order("created_at", { ascending: false }).limit(200),
    db.from("profiles").select("username, display_name").eq("id", replierId).maybeSingle(),
    answers ? db.from("forum_replies").select("author_id").eq("id", answers).maybeSingle() : { data: null },
  ]);
  if (!topic) return;
  const link = `/forum/${topicId}`;
  const people = Array.from(new Set([...(answered ? [answered.author_id] : []), topic.author_id, ...(replies ?? []).map((r) => r.author_id)]))
    .filter((id) => id !== replierId)
    .slice(0, 31);
  if (!people.length) return;

  const [{ data: blocks }, { data: waiting }] = await Promise.all([
    db.from("blocks").select("blocker_id").eq("blocked_id", replierId).in("blocker_id", people),
    db.from("notifications").select("user_id").eq("kind", "forum_reply").eq("link", link).is("read_at", null).in("user_id", people),
  ]);
  const skip = new Set([...(blocks ?? []).map((b) => b.blocker_id), ...(waiting ?? []).map((n) => n.user_id)]);
  const tell = people.filter((id) => !skip.has(id));
  if (!tell.length) return;

  const npc = npcById(replierId), name = npc ? `${npc.name} (NPC)` : replier?.display_name || replier?.username || "A player";
  const { error } = await db.from("notifications").insert(
    tell.map((user_id) => ({
      user_id,
      kind: "forum_reply",
      title: user_id === answered?.author_id ? `${name} answered you` : user_id === topic.author_id ? `${name} replied to your thread` : `${name} also replied`,
      body: topic.title,
      link,
    })),
  );
  if (error) throw new Error(error.message);
}
