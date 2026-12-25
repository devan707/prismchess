// Server-only. Bell notices for what players do with each other's games and pieces.
// None of these may fail the comment, like or game they are about.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { pageOf, type Post } from "@/lib/post";
import { whoToTell } from "@/lib/who-to-tell";

const DAY = 86_400_000;

async function nameOf(userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("username, display_name").eq("id", userId).maybeSingle();
  return data?.display_name || data?.username || "A player";
}

const COLUMN = { game: "game_id", piece: "piece_id", builtin: "builtin_id" } as const;

/** What a comment is about. Null when nobody else can see it. */
async function commentedOn({ kind, id }: Pick<Post, "kind" | "id">) {
  if (kind === "builtin") {
    const { BUILTIN_GAMES } = await import("@/game/library");
    const ours = BUILTIN_GAMES.find((g) => g.id === id);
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

/** Tells a maker about a like, once a day at most for each game or piece. */
export async function noticeLike(kind: "game" | "piece", id: string, fanId: string): Promise<void> {
  const { data: made } = kind === "game"
    ? await db.from("published_games").select("author_id, name, slug").eq("id", id).maybeSingle()
    : await db.from("custom_pieces").select("author_id, name, slug").eq("id", id).maybeSingle();
  if (!made?.author_id || made.author_id === fanId) return;
  const link = `/${kind === "game" ? "g" : "pieces"}/${made.slug}`;
  const [{ data: block }, { data: told }] = await Promise.all([
    db.from("blocks").select("blocker_id").eq("blocked_id", fanId).eq("blocker_id", made.author_id).limit(1),
    db.from("notifications").select("id").eq("user_id", made.author_id).eq("kind", "made_liked").eq("link", link)
      .or(`read_at.is.null,created_at.gte.${new Date(Date.now() - DAY).toISOString()}`).limit(1),
  ]);
  if (block?.length || told?.length) return;
  const { error } = await db.from("notifications").insert({
    user_id: made.author_id, kind: "made_liked", title: `${await nameOf(fanId)} likes your ${kind}`, body: made.name, link,
  });
  if (error) throw new Error(error.message);
}

/** Tells makers that someone played what they shared: one notice a day at most
 *  for each maker, and none while the last one is unread. The player isn't named. */
export async function noticePlays(pieceDefIds: string[], gameId: string | null, playerId: string | null): Promise<void> {
  const [{ data: game }, { data: pieces }] = await Promise.all([
    gameId
      ? db.from("published_games").select("author_id, name, slug").eq("id", gameId).eq("is_hidden", false).maybeSingle()
      : Promise.resolve({ data: null }),
    pieceDefIds.length
      ? db.from("custom_pieces").select("author_id, name, slug").in("def->>id", pieceDefIds).eq("visibility", "public").eq("is_hidden", false).limit(40)
      : Promise.resolve({ data: [] }),
  ]);
  const byMaker = new Map<string, { what: string; name: string; link: string }>();
  if (game?.author_id) byMaker.set(game.author_id, { what: "game", name: game.name, link: `/g/${game.slug}` });
  for (const p of pieces ?? []) {
    if (p.author_id && !byMaker.has(p.author_id)) byMaker.set(p.author_id, { what: "piece", name: p.name, link: `/pieces/${p.slug}` });
  }
  if (playerId) byMaker.delete(playerId);
  if (!byMaker.size) return;
  const { data: told } = await db.from("notifications").select("user_id").eq("kind", "made_played").in("user_id", [...byMaker.keys()])
    .or(`read_at.is.null,created_at.gte.${new Date(Date.now() - DAY).toISOString()}`);
  for (const t of told ?? []) byMaker.delete(t.user_id);
  if (!byMaker.size) return;
  const { error } = await db.from("notifications").insert(
    [...byMaker].map(([user_id, m]) => ({ user_id, kind: "made_played", title: `Someone played your ${m.what}`, body: m.name, link: m.link })),
  );
  if (error) throw new Error(error.message);
}
