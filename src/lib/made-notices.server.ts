// Server-only. Bell notices for what players do with each other's games and pieces.
// None of these may fail the comment, like or game they are about.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { npcById } from "@/lib/npcs";
import { pageOf, type Post } from "@/lib/post";
import { WHY, type Why } from "@/lib/rating";
import { whoToTell } from "@/lib/who-to-tell";

const DAY = 86_400_000;

async function nameOf(userId: string): Promise<string> {
  const npc = npcById(userId);
  if (npc) return `${npc.name} (NPC)`;
  const { data } = await db.from("profiles").select("username, display_name").eq("id", userId).maybeSingle();
  return data?.display_name || data?.username || "A player";
}

const COLUMN = { game: "game_id", piece: "piece_id", builtin: "builtin_id" } as const;

/** What a comment is about. Null when nobody else can see it. */
async function commentedOn({ kind, id }: Pick<Post, "kind" | "id">) {
  if (kind === "builtin") {
    const { oursOf } = await import("@/lib/ours");
    const ours = oursOf(id);
    return ours ? { maker: null, name: ours.name, link: pageOf({ kind, slug: id }) } : null;
  }
  const { data: made } = kind === "game"
    ? await db.from("published_games").select("author_id, name, slug, is_hidden").eq("id", id).maybeSingle()
    : await db.from("custom_pieces").select("author_id, name, slug, is_hidden").eq("id", id).maybeSingle();
  return made && !made.is_hidden ? { maker: made.author_id as string | null, name: made.name, link: pageOf({ kind, slug: made.slug }) } : null;
}

/** Tells the people a comment concerns, in the bell and on the phone of whoever turned that on.
 *  Someone who hasn't read the last notice about this post doesn't get another one like it. */
export async function noticeComment(
  post: Pick<Post, "kind" | "id">, writerId: string, said: { parent_id: string | null; reply_to: string | null },
): Promise<void> {
  const about = await commentedOn(post);
  if (!about) return;
  const answers = [said.reply_to, said.parent_id].filter((id): id is string => !!id);
  const [{ data: above }, { data: others }] = await Promise.all([
    answers.length ? db.from("game_comments").select("id, author_id").in("id", answers) : Promise.resolve({ data: [] }),
    answers.length ? Promise.resolve({ data: [] }) : db.from("game_comments").select("author_id").eq(COLUMN[post.kind], post.id).eq("is_hidden", false)
      .order("created_at", { ascending: false }).limit(200),
  ]);
  const by = (id: string | null) => above?.find((c) => c.id === id)?.author_id ?? null;
  const tell = whoToTell({
    writer: writerId, maker: about.maker, answered: by(said.reply_to), top: by(said.parent_id),
    others: [...new Set((others ?? []).map((c) => c.author_id))], what: post.kind === "piece" ? "piece" : "game",
  });
  const people = [...tell.keys()];
  if (!people.length) return;
  const [{ data: blocks }, { data: waiting }] = await Promise.all([
    db.from("blocks").select("blocker_id").eq("blocked_id", writerId).in("blocker_id", people),
    db.from("notifications").select("user_id, kind").in("kind", ["game_comment", "comment_reply"]).eq("link", about.link).is("read_at", null).in("user_id", people),
  ]);
  for (const b of blocks ?? []) tell.delete(b.blocker_id);
  for (const n of waiting ?? []) if (tell.get(n.user_id)?.kind === n.kind) tell.delete(n.user_id);
  if (!tell.size) return;
  const name = await nameOf(writerId);
  const { error } = await db.from("notifications").insert(
    [...tell].map(([user_id, t]) => ({ user_id, kind: t.kind, title: `${name} ${t.says}`, body: about.name, link: about.link })),
  );
  if (error) throw new Error(error.message);
  // On the phone, only what is about their own words or their own work.
  const { sendPushBackground } = await import("./push.server");
  for (const [id, t] of tell) {
    if (t.kind === "comment_reply" || id === about.maker) {
      sendPushBackground(id, { title: `${name} ${t.says}`, body: about.name, url: `${about.link}#comments`, tag: `comments:${about.link}` });
    }
  }
}

/** Counts a like for its maker, and tells them once a day at most for each game or piece. */
export async function noticeLike(kind: "game" | "piece", id: string, fanId: string): Promise<void> {
  const { data: made } = kind === "game"
    ? await db.from("published_games").select("author_id, name, slug").eq("id", id).maybeSingle()
    : await db.from("custom_pieces").select("author_id, name, slug").eq("id", id).maybeSingle();
  if (!made?.author_id || made.author_id === fanId) return;
  const { refreshMaker } = await import("./levels.server");
  // Nothing for a like that was taken back and given again.
  const gained = await refreshMaker(made.author_id).catch((e) => (console.warn("[levels] not counted:", (e as Error).message), 0));
  const link = `/${kind === "game" ? "g" : "pieces"}/${made.slug}`;
  const [{ data: block }, { data: told }] = await Promise.all([
    db.from("blocks").select("blocker_id").eq("blocked_id", fanId).eq("blocker_id", made.author_id).limit(1),
    db.from("notifications").select("id").eq("user_id", made.author_id).eq("kind", "made_liked").eq("link", link)
      .or(`read_at.is.null,created_at.gte.${new Date(Date.now() - DAY).toISOString()}`).limit(1),
  ]);
  if (block?.length || told?.length) return;
  const { error } = await db.from("notifications").insert({
    user_id: made.author_id, kind: "made_liked", title: `${await nameOf(fanId)} likes your ${kind}${gained > 0 ? `. +${gained}` : ""}`, body: made.name, link,
  });
  if (error) throw new Error(error.message);
}

/** A good rating reaches the maker with a name, like a like. What went wrong reaches them without
 *  one, and for a game of ours it reaches the people who run it. A low rating with no words tells nobody. */
export async function noticeRating(
  post: Pick<Post, "kind" | "id">, playerId: string, r: { prisms: number; first: boolean; why: Why | null; note: string },
): Promise<void> {
  const about = await commentedOn(post);
  if (!about) return;
  const words = r.prisms <= 2 && (r.why || r.note);
  if (words) {
    const { data: staff } = about.maker ? { data: null } : await db.from("user_roles").select("user_id").eq("role", "admin");
    const tell = (about.maker ? [about.maker] : (staff ?? []).map((s) => s.user_id)).filter((id) => id !== playerId);
    if (!tell.length) return;
    const title = about.maker ? "A player told you what went wrong" : "A player told us what went wrong";
    const body = [`${about.name}: ${r.why ? WHY[r.why] : "a private note"}.`, r.note && `"${r.note}"`].filter(Boolean).join(" ");
    const { error } = await db.from("notifications").insert(tell.map((user_id) => ({ user_id, kind: "made_note", title, body, link: about.link })));
    if (error) throw new Error(error.message);
    // The words stay in the app: a phone shows this on its lock screen.
    const { sendPushBackground } = await import("./push.server");
    for (const id of tell) sendPushBackground(id, { title, body: about.name, url: `${about.link}#notes`, tag: `notes:${about.link}` });
    return;
  }
  if (!about.maker || about.maker === playerId) return;
  const says = async (n: number) => `${await nameOf(playerId)} gave your game ${n} prisms`;
  if (!r.first) {
    // They changed their mind: a notice nobody read yet says what isn't so anymore.
    if (r.prisms < 4) await db.from("notifications").delete().eq("user_id", about.maker).eq("kind", "made_rated").eq("link", about.link)
      .is("read_at", null).in("title", [await says(4), await says(5)]);
    return;
  }
  if (r.prisms < 4) return;
  // One at a time: the next one waits until this one is read.
  const { data: waiting } = await db.from("notifications").select("id").eq("user_id", about.maker).eq("kind", "made_rated").eq("link", about.link).is("read_at", null).limit(1);
  if (waiting?.length) return;
  const { error } = await db.from("notifications").insert({
    user_id: about.maker, kind: "made_rated", title: await says(r.prisms), body: about.name, link: about.link,
  });
  if (error) throw new Error(error.message);
}
