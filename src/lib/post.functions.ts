import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type { Counts, Post } from "@/lib/post";
import type { PublicProfile } from "@/lib/public-profiles.server";

const Id = z.string().uuid();
const Which = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("game"), id: Id }),
  z.object({ kind: z.literal("piece"), id: Id }),
  z.object({ kind: z.literal("builtin"), id: z.string().regex(/^[a-z0-9-]{1,60}$/) }),
]);
type Which = z.infer<typeof Which>;

const COLUMN = { game: "game_id", piece: "piece_id", builtin: "builtin_id" } as const;
const LIKES = { game: "game_likes", piece: "piece_likes", builtin: "builtin_likes" } as const;

/** Someone without an account. The database picks what they may see. */
async function visitor() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

/** What went wrong, in words for a player. The database's own rules already speak plainly. */
const say = (e: { code?: string; message: string }) =>
  new Error(e.code === "42501" ? "Your account can't do that right now." : e.message);

/** What my account adds to every card: whether it's set up, and what I liked. */
export const mySocial = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const mine = <T extends "game_likes" | "piece_likes" | "builtin_likes">(t: T) =>
      supabase.from(t as "game_likes").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000);
    const [me, games, pieces, ours] = await Promise.all([
      supabase.rpc("get_my_profile"), mine("game_likes"), mine("piece_likes"), mine("builtin_likes"),
    ]);
    const ids = (r: { data: unknown }, col: string) => ((r.data ?? []) as Record<string, string>[]).map((x) => x[col]);
    return {
      ready: (me.data as { onboarded?: boolean } | null)?.onboarded !== false,
      likes: [
        ...ids(games, "game_id").map((id) => `game:${id}`),
        ...ids(pieces, "piece_id").map((id) => `piece:${id}`),
        ...ids(ours, "builtin_id").map((id) => `builtin:${id}`),
      ],
    };
  });

/** What players did with our own games, by id. */
export const builtinCounts = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, Counts>> => {
  const { data, error } = await (await visitor()).from("builtin_games").select("id, like_count, comment_count, play_count");
  if (error) throw new Error(error.message);
  return Object.fromEntries((data ?? []).map((g) => [g.id, { likes: g.like_count, comments: g.comment_count, plays: g.play_count }]));
});

/** The post itself, for whoever is asking. A hidden one only for its maker and staff. Null when it's gone. */
async function postRow(which: Which, me: { id: string; staff: boolean } | null) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  if (which.kind === "builtin") {
    const { BUILTIN_GAMES } = await import("@/game/library");
    const ours = BUILTIN_GAMES.find((g) => g.id === which.id);
    const { data: g } = await db.from("builtin_games").select("like_count, comment_count, play_count").eq("id", which.id).maybeSingle();
    return ours && g ? { ...g, author_id: null, slug: ours.id, name: ours.name, comments_off: false, is_hidden: false, cover_url: null } : null;
  }
  const { data: g } = which.kind === "game"
    ? await db.from("published_games").select("author_id, slug, name, like_count, comment_count, play_count, comments_off, is_hidden, cover_url").eq("id", which.id).maybeSingle()
    : await db.from("custom_pieces").select("author_id, slug, name, like_count, comment_count, play_count, comments_off, is_hidden, visibility").eq("id", which.id).maybeSingle();
  if (!g) return null;
  const mine = !!me && (me.staff || me.id === g.author_id);
  if (("visibility" in g && g.visibility !== "public") || (g.is_hidden && !mine)) return null;
  return { cover_url: null, ...g };
}

async function whoAmI() {
  const { signedInUser } = await import("./signed-in-user.server");
  const user = await signedInUser();
  if (!user || user.guest) return null;
  const { isModerator } = await import("./art.server");
  return { id: user.id, staff: await isModerator(user.id) };
}

/** Whether someone shared a game with this very board, hidden ones too. */
export const isShared = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ design: z.object({ rows: z.number(), cols: z.number(), placements: z.array(z.unknown()).max(1000) }).passthrough() }).parse(i))
  .handler(async ({ data }): Promise<boolean> => {
    const { designKey, withoutSpares } = await import("@/game/design-key");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: same, error } = await db.from("published_games").select("design")
      .eq("design->>rows", String(data.design.rows)).eq("design->>cols", String(data.design.cols)).order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    const keyOf = (d: unknown) => designKey(withoutSpares(d as never));
    const key = keyOf(data.design);
    return (same ?? []).some((g) => keyOf(g.design) === key);
  });

/** The covers of these shared games, by id. A game without one, or that's gone, is left out. */
export const coversOf = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ ids: z.array(Id).max(12) }).parse(i))
  .handler(async ({ data }): Promise<Record<string, string>> => {
    const { data: games, error } = await (await visitor()).from("published_games").select("id, cover_url").in("id", data.ids).eq("is_hidden", false);
    if (error) throw new Error(error.message);
    return Object.fromEntries((games ?? []).flatMap((g) => (g.cover_url ? [[g.id, g.cover_url]] : [])));
  });

/** The numbers of one post, for a place that only knows its id. Null when it can't be liked or talked about. */
export const readPost = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => Which.parse(i))
  .handler(async ({ data }): Promise<{ post: Post; counts: Counts; off: boolean; cover: string | null; mine: boolean } | null> => {
    const row = await postRow(data, null);
    if (!row) return null;
    const { signedInUserId } = await import("./signed-in-user.server");
    return {
      post: { kind: data.kind, id: data.id, slug: row.slug, name: row.name },
      counts: { likes: row.like_count, comments: row.comment_count, plays: row.play_count },
      off: row.comments_off,
      cover: row.cover_url,
      mine: !!row.author_id && row.author_id === (await signedInUserId()),
    };
  });

/** The same for the game an online match was played with, when it still is one everyone can open. */
export const postOfMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ matchId: Id }).parse(i))
  .handler(async ({ data, context }): Promise<Awaited<ReturnType<typeof readPost>>> => {
    // Only the two who played it can read it.
    const { data: match } = await context.supabase.from("matches").select("design, design_name").eq("id", data.matchId).maybeSingle();
    if (!match) return null;
    const { gameOf } = await import("./game-of.server");
    const from = await gameOf(match.design_name, match.design);
    const row = from && await postRow({ kind: from.post.kind, id: from.post.id } as Which, null);
    return row && from && { post: from.post, counts: { likes: row.like_count, comments: row.comment_count, plays: row.play_count }, off: row.comments_off, cover: from.cover, mine: row.author_id === context.userId };
  });

/** Sets my like, so asking twice changes nothing. Gives back the new number. */
export const likePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ post: Which, on: z.boolean() }).parse(i))
  .handler(async ({ data: { post, on }, context }) => {
    const col = COLUMN[post.kind];
    const table = context.supabase.from(LIKES[post.kind] as "game_likes");
    const { error } = on
      ? await table.insert({ [col]: post.id, user_id: context.userId } as never)
      : await table.delete().eq(col as "game_id", post.id).eq("user_id", context.userId);
    if (error && error.code !== "23505") throw say(error);
    if (on && !error && post.kind !== "builtin") {
      const { noticeLike } = await import("./made-notices.server");
      await noticeLike(post.kind, post.id, context.userId).catch((e) => console.warn("[likes] notice failed:", (e as Error).message));
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: row } = post.kind === "builtin"
      ? await db.from("builtin_games").select("like_count").eq("id", post.id).maybeSingle()
      : await db.from(post.kind === "game" ? "published_games" : "custom_pieces").select("like_count").eq("id", post.id).maybeSingle();
    return { liked: on, likes: row?.like_count ?? 0 };
  });

export interface Comment {
  id: string;
  parent_id: string | null;
  /** The comment it answers, when that isn't the one at the top. */
  reply_to: string | null;
  body: string;
  created_at: string;
  is_hidden: boolean;
  like_count: number;
  liked: boolean;
  mine: boolean;
  /** Written by whoever made this game or piece. */
  maker: boolean;
  author: PublicProfile | null;
  badges?: string[];
  level?: number;
}
export interface CommentsPage {
  post: Post;
  counts: Counts;
  /** Its maker turned comments off. */
  off: boolean;
  /** Can turn them off or on: the maker, and staff. */
  canSwitch: boolean;
  staff: boolean;
  comments: Comment[];
}

const COMMENT = "id, parent_id, reply_to, author_id, body, created_at, is_hidden, like_count";
/** The most comments one page of them holds, newest first. */
const MOST = 500;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

/** Everything said about one game or piece. Null when it's gone. */
export const readComments = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => Which.parse(i))
  .handler(async ({ data: which }): Promise<CommentsPage | null> => {
    const me = await whoAmI();
    const row = await postRow(which, me);
    if (!row) return null;
    const col = COLUMN[which.kind];
    const page: Omit<CommentsPage, "comments"> = {
      post: { kind: which.kind, id: which.id, slug: row.slug, name: row.name },
      counts: { likes: row.like_count, comments: row.comment_count, plays: row.play_count },
      off: row.comments_off,
      canSwitch: which.kind !== "builtin" && !!me && (me.staff || me.id === row.author_id),
      staff: me?.staff ?? false,
    };
    // While they're off, only the maker and staff still see what was said, so it can be put back as it was.
    if (page.off && !page.canSwitch) return { ...page, comments: [] };

    const anyone = await visitor();
    const { data: rows, error } = await anyone.from("game_comments").select(COMMENT).eq(col, which.id)
      .order("created_at", { ascending: false }).limit(MOST);
    if (error) throw new Error(error.message);
    const { hiddenCommentsForMe } = await import("./hidden.server");
    const all = [...(rows ?? []), ...(await hiddenCommentsForMe(col, which.id))];
    // An answer can be newer than the cut while the comment it's under is older.
    const have = new Set(all.map((c) => c.id));
    const above = [...new Set(all.flatMap((c) => (c.parent_id && !have.has(c.parent_id) ? [c.parent_id] : [])))];
    if (above.length) all.push(...((await anyone.from("game_comments").select(COMMENT).in("id", above)).data ?? []));

    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const { badgesByPlayer, levelsByPlayer } = await import("@/lib/badges.functions");
    const writers = [...new Set(all.map((c) => c.author_id))];
    const [authors, badges, levels, liked, blocked] = await Promise.all([
      publicProfiles(writers),
      me ? badgesByPlayer(db, writers) : {} as Record<string, string[] | undefined>,
      me ? levelsByPlayer(db, writers) : {} as Record<string, number | undefined>,
      me ? db.from("comment_likes").select("comment_id").eq("user_id", me.id).order("created_at", { ascending: false }).limit(1000).then((r) => new Set((r.data ?? []).map((l) => l.comment_id))) : new Set<string>(),
      me ? db.from("blocks").select("blocked_id").eq("blocker_id", me.id).then((r) => new Set((r.data ?? []).map((b) => b.blocked_id))) : new Set<string>(),
    ]);
    const shown = all.filter((c) => !blocked.has(c.author_id));
    const tops = new Set(shown.filter((c) => !c.parent_id).map((c) => c.id));
    return {
      ...page,
      comments: shown.filter((c) => !c.parent_id || tops.has(c.parent_id)).map(({ author_id, ...c }) => ({
        ...c,
        reply_to: c.reply_to === c.parent_id ? null : c.reply_to,
        // As in the forum: a visitor, and a search engine, reads no email addresses.
        body: me ? c.body : c.body.replace(EMAIL, "[email]"),
        liked: liked.has(c.id),
        mine: author_id === me?.id,
        maker: !!row.author_id && author_id === row.author_id,
        author: authors.get(author_id) ?? null,
        badges: badges[author_id],
        level: me && authors.has(author_id) ? levels[author_id] ?? 1 : undefined,
      })),
    };
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ post: Which, replyTo: Id.nullable().optional(), body: z.string().trim().min(1).max(1000) }).parse(i))
  .handler(async ({ data: { post, replyTo, body }, context }) => {
    // The database puts an answer to an answer under the same comment, and checks where it goes.
    const { data: said, error } = await context.supabase.from("game_comments")
      .insert({ [COLUMN[post.kind]]: post.id, parent_id: replyTo ?? null, reply_to: replyTo ?? null, author_id: context.userId, body } as never)
      .select("id, parent_id, reply_to").single();
    if (error) throw say(error);
    const { noticeComment } = await import("./made-notices.server");
    await noticeComment(post, context.userId, said).catch((e) => console.warn("[comments] notice failed:", (e as Error).message));
    return { id: said.id };
  });

export const deleteComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ commentId: Id }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("game_comments").delete().eq("id", data.commentId).eq("author_id", context.userId);
    if (error) throw say(error);
    return { ok: true };
  });

export const likeComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ commentId: Id, on: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const table = context.supabase.from("comment_likes");
    const { error } = data.on
      ? await table.insert({ comment_id: data.commentId, user_id: context.userId })
      : await table.delete().eq("comment_id", data.commentId).eq("user_id", context.userId);
    if (error && error.code !== "23505") throw say(error);
    return { ok: true };
  });

/** A maker's choice for one of their games or pieces. Likes stay either way. */
export const switchComments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ post: Which, off: z.boolean() }).parse(i))
  .handler(async ({ data: { post, off }, context }) => {
    if (post.kind === "builtin") throw new Error("Comments stay on here.");
    // The database lets only the maker and staff change it.
    const { data: done, error } = await context.supabase
      .from(post.kind === "game" ? "published_games" : "custom_pieces").update({ comments_off: off }).eq("id", post.id).select("id");
    if (error) throw say(error);
    if (!done?.length) throw new Error("Only its maker can change that.");
    return { off };
  });
