// Server-only. Bell notices for what players do with each other's games and pieces.
// None of these may fail the comment, like or game they are about.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const DAY = 86_400_000;

async function nameOf(userId: string): Promise<string> {
  const { data } = await db.from("profiles").select("username, display_name").eq("id", userId).maybeSingle();
  return data?.display_name || data?.username || "A player";
}

/** Tells a game's maker, and up to 30 others who commented on it. Someone who
 *  hasn't read the last notice about this game doesn't get another one. */
export async function noticeComment(gameId: string, writerId: string): Promise<void> {
  const [{ data: game }, { data: comments }] = await Promise.all([
    db.from("published_games").select("author_id, name, slug, is_hidden").eq("id", gameId).maybeSingle(),
    db.from("game_comments").select("author_id").eq("game_id", gameId).order("created_at", { ascending: false }).limit(200),
  ]);
  if (!game || game.is_hidden) return;
  const link = `/g/${game.slug}`;
  const people = [...new Set([game.author_id, ...(comments ?? []).map((c) => c.author_id)])]
    .filter((id): id is string => !!id && id !== writerId)
    .slice(0, 31);
  if (!people.length) return;
  const [{ data: blocks }, { data: waiting }] = await Promise.all([
    db.from("blocks").select("blocker_id").eq("blocked_id", writerId).in("blocker_id", people),
    db.from("notifications").select("user_id").eq("kind", "game_comment").eq("link", link).is("read_at", null).in("user_id", people),
  ]);
  const skip = new Set([...(blocks ?? []).map((b) => b.blocker_id), ...(waiting ?? []).map((n) => n.user_id)]);
  const tell = people.filter((id) => !skip.has(id));
  if (!tell.length) return;
  const name = await nameOf(writerId);
  const { error } = await db.from("notifications").insert(
    tell.map((user_id) => ({
      user_id,
      kind: "game_comment",
      title: user_id === game.author_id ? `${name} commented on your game` : writerId === game.author_id ? `${name} answered in the comments` : `${name} commented too`,
      body: game.name,
      link,
    })),
  );
  if (error) throw new Error(error.message);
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
