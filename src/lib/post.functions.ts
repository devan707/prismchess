import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { isNpc } from "@/lib/npcs";
import type { Counts, Post } from "@/lib/post";
import type { PublicProfile } from "@/lib/public-profiles.server";
import { canRate, NOTE_LENGTH, WHY, type Score, type Why } from "@/lib/rating";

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
  const { data, error } = await (await visitor()).from("builtin_games").select("id, like_count, comment_count, play_count, rating_count, rating_sum");
  if (error) throw new Error(error.message);
  return Object.fromEntries((data ?? []).map((g) => [g.id, { likes: g.like_count, comments: g.comment_count, plays: g.play_count, score: { count: g.rating_count, sum: g.rating_sum } }]));
});

/** The post itself, for whoever is asking. A hidden one only for its maker and staff. Null when it's gone. */
async function postRow(which: Which, me: { id: string; staff: boolean } | null) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  if (which.kind === "builtin") {
    const { oursOf } = await import("@/lib/ours");
    const ours = oursOf(which.id);
    const { data: g } = await db.from("builtin_games").select("like_count, comment_count, play_count, rating_count, rating_sum").eq("id", which.id).maybeSingle();
    return ours && g ? { ...g, author_id: null, slug: ours.id, name: ours.name, comments_off: false, is_hidden: false, cover_url: null } : null;
  }
  const { data: g } = which.kind === "game"
    ? await db.from("published_games").select("author_id, slug, name, like_count, comment_count, play_count, comments_off, is_hidden, cover_url, rating_count, rating_sum").eq("id", which.id).maybeSingle()
    : await db.from("custom_pieces").select("author_id, slug, name, like_count, comment_count, play_count, comments_off, is_hidden, visibility").eq("id", which.id).maybeSingle();
  if (!g) return null;
  const mine = !!me && (me.staff || me.id === g.author_id);
  if (("visibility" in g && g.visibility !== "public") || (g.is_hidden && !mine)) return null;
  return { cover_url: null, rating_count: 0, rating_sum: 0, ...g };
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

/** Who wrote a comment. Their uploaded picture is left out for a visitor. */
export type Writer = PublicProfile & { avatar_url?: string | null };

export interface GameOver {
  post: Post;
  counts: Counts;
  off: boolean;
  mine: boolean;
  /** Null for what nobody rates, such as normal chess. */
  score: Score | null;
  /** What I gave it before. */
  rated: number | null;
  /** The newest comment by somebody else. */
  latest: { id: string; body: string; created_at: string; maker: boolean; author: Writer | null } | null;
}

/** All the end of a game shows about the game itself. Null for one that isn't shared, or isn't anymore. */
export const gameOver = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.union([z.object({ post: Which }), z.object({ matchId: Id })]).parse(i))
  .handler(async ({ data }): Promise<GameOver | null> => {
    const { signedInUser } = await import("./signed-in-user.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const user = await signedInUser();
    const me = user?.id ?? null;
    let which: Which;
    if ("matchId" in data) {
      // Only the two who played it hear which game it was.
      const { data: match } = await db.from("matches").select("design, design_name, host_id, guest_id").eq("id", data.matchId).maybeSingle();
      if (!match || !me || (me !== match.host_id && me !== match.guest_id)) return null;
      const { gameOf } = await import("./game-of.server");
      const from = await gameOf(match.design_name, match.design);
      if (!from) return null;
      which = { kind: from.post.kind, id: from.post.id } as Which;
    } else which = data.post;
    const row = await postRow(which, null);
    if (!row) return null;
    const rates = canRate(which);
    const col = COLUMN[which.kind];
    const [mine, said, blocked] = await Promise.all([
      rates && me ? db.from("game_ratings").select("prisms").eq(col as "game_id", which.id).eq("user_id", me).maybeSingle() : null,
      row.comments_off ? null : (await visitor()).from("game_comments").select("id, body, created_at, author_id").eq(col, which.id).is("parent_id", null).order("created_at", { ascending: false }).limit(10),
      me ? db.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`) : null,
    ]);
    const away = new Set([me, ...(blocked?.data ?? []).flatMap((b) => [b.blocker_id, b.blocked_id])]);
    const newest = said?.data?.find((c) => !away.has(c.author_id));
    const { publicProfiles, uploadedPictures } = await import("@/lib/public-profiles.server");
    const [writer, pictures] = newest
      ? await Promise.all([publicProfiles([newest.author_id]), user && !user.guest ? uploadedPictures([newest.author_id]) : null])
      : [null, null];
    const author = newest && writer?.get(newest.author_id);
    return {
      post: { kind: which.kind, id: which.id, slug: row.slug, name: row.name },
      counts: { likes: row.like_count, comments: row.comment_count, plays: row.play_count },
      off: row.comments_off,
      mine: !!row.author_id && row.author_id === me,
      score: rates ? { count: row.rating_count, sum: row.rating_sum } : null,
      rated: mine?.data?.prisms ?? null,
      latest: newest ? {
        id: newest.id, created_at: newest.created_at, maker: newest.author_id === row.author_id,
        body: me ? newest.body : newest.body.replace(EMAIL, "[email]"),
        author: author ? { ...author, ...(pictures && { avatar_url: pictures.get(author.id) ?? null }) } : null,
      } : null,
    };
  });

/** Whether they played it: here, online, or on this connection before they signed in. A quest is
 *  taken on trust: raids weren't counted at first. */
async function played(which: Which, name: string, me: string): Promise<boolean> {
  const { questOf } = await import("@/quests/quests");
  if (which.kind === "builtin" && questOf(which.id)) return true;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { visitorMark } = await import("./rate-limit.server");
  const [counted, before, online] = await Promise.all([
    db.from("variant_plays").select("plays").eq("variant_key", `${which.kind === "game" ? "published" : "builtin"}:${which.id}`).eq("user_id", me).limit(1),
    db.from("rate_limits" as never).select("key").in("key", [`played:${which.id}:${me}`, `played:${which.id}:${visitorMark()}`]).limit(1),
    db.from("matches").select("id").eq("design_name", name).eq("status", "finished").or(`host_id.eq.${me},guest_id.eq.${me}`).limit(1),
  ]);
  return [counted, before, online].some((r) => !!r.data?.length);
}

/** My rating, once per game. Rating again changes it. The words are for a low one. */
export const ratePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    post: Which, prisms: z.number().int().min(1).max(5),
    why: z.enum(Object.keys(WHY) as [Why, ...Why[]]).nullable().optional(), note: z.string().trim().max(NOTE_LENGTH).optional(),
  }).parse(i))
  .handler(async ({ data: { post, prisms, why, note }, context }): Promise<Score> => {
    if (!canRate(post)) throw new Error("This one isn't rated.");
    const { supabase, userId } = context;
    const row = await postRow(post, null);
    if (!row) throw new Error("This isn't here anymore.");
    const col = COLUMN[post.kind] as "game_id";
    const words = { prisms, ...(why !== undefined && { why }), ...(note !== undefined && { note }) };
    const again = () => supabase.from("game_ratings").update(words).eq(col, post.id).eq("user_id", userId).select("id");
    const changed = await again();
    if (changed.error) throw say(changed.error);
    const first = !changed.data.length;
    if (first) {
      if (!(await played(post, row.name, userId))) throw new Error("Play it first, then say how it was.");
      // The database looks as well, and can't know what this connection played before they had an account.
      const { withinLimit } = await import("./rate-limit.server");
      await withinLimit(`played:${post.id}:${userId}`, 5, 86_400);
      const { error } = await supabase.from("game_ratings").insert({ [col]: post.id, user_id: userId, ...words } as never);
      // Two taps at once: the second one changes the first.
      if (error?.code === "23505") await again();
      else if (error) throw say(error);
    }
    const { noticeRating } = await import("./made-notices.server");
    await noticeRating(post, userId, { prisms, first, why: why ?? null, note: note ?? "" }).catch((e) => console.warn("[ratings] notice failed:", (e as Error).message));
    const now = await postRow(post, null);
    return { count: now?.rating_count ?? 0, sum: now?.rating_sum ?? 0 };
  });

export interface PrivateNote { id: string; why: Why | null; note: string; at: string }

/** What players said went wrong with a game, newest first. For its maker and staff, and never who said it. */
export const privateNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Which.parse(i))
  .handler(async ({ data: which }): Promise<PrivateNote[]> => {
    if (which.kind === "piece") return [];
    const me = await whoAmI();
    const row = me && await postRow(which, me);
    if (!row || !(me.staff || row.author_id === me.id)) return [];
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("game_ratings").select("id, why, note, updated_at").eq(COLUMN[which.kind] as "game_id", which.id)
      .or("why.not.is.null,note.neq.").order("updated_at", { ascending: false }).limit(50);
    return (data ?? []).map((n) => ({ id: n.id, why: n.why as Why | null, note: n.note, at: n.updated_at }));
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
    // Nothing is said about one they can't see.
    const row = await postRow(post, await whoAmI());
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
  author: Writer | null;
  badges?: string[];
  /** The badge they show first. */
  featured?: string | null;
  level?: number;
  /** One of the game's own characters. */
  npc?: boolean;
  /** It played this game, and liked it. */
  liked_it?: boolean;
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

const COMMENT = "id, parent_id, reply_to, author_id, body, created_at, is_hidden, like_count, liked_it" as "id, parent_id, reply_to, author_id, body, created_at, is_hidden, like_count";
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

    // Who may read this was settled above. The database itself shows a visitor nothing while comments are off.
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await db.from("game_comments").select(COMMENT).eq(col, which.id).eq("is_hidden", false)
      .order("created_at", { ascending: false }).limit(MOST);
    if (error) throw new Error(error.message);
    const { hiddenCommentsForMe } = await import("./hidden.server");
    const all = [...(rows ?? []), ...(await hiddenCommentsForMe(col, which.id))];
    // An answer can be newer than the cut while the comment it's under is older.
    const have = new Set(all.map((c) => c.id));
    const above = [...new Set(all.flatMap((c) => (c.parent_id && !have.has(c.parent_id) ? [c.parent_id] : [])))];
    if (above.length) all.push(...((await db.from("game_comments").select(COMMENT).in("id", above).eq("is_hidden", false)).data ?? []));

    const { publicProfiles, uploadedPictures } = await import("@/lib/public-profiles.server");
    const { badgesByPlayer, levelsByPlayer } = await import("@/lib/badges.functions");
    const writers = [...new Set(all.map((c) => c.author_id))];
    const [authors, pictures, badges, levels, liked, blocked] = await Promise.all([
      publicProfiles(writers),
      me ? uploadedPictures(writers) : null,
      me ? badgesByPlayer(db, writers) : {} as Awaited<ReturnType<typeof badgesByPlayer>>,
      me ? levelsByPlayer(db, writers) : {} as Record<string, number | undefined>,
      me ? db.from("comment_likes").select("comment_id").eq("user_id", me.id).order("created_at", { ascending: false }).limit(1000).then((r) => new Set((r.data ?? []).map((l) => l.comment_id))) : new Set<string>(),
      me ? db.from("blocks").select("blocked_id").eq("blocker_id", me.id).then((r) => new Set((r.data ?? []).map((b) => b.blocked_id))) : new Set<string>(),
    ]);
    const shown = all.filter((c) => !blocked.has(c.author_id));
    const tops = new Set(shown.filter((c) => !c.parent_id).map((c) => c.id));
    const authorOf = (id: string): Writer | null => {
      const p = authors.get(id);
      return p ? { ...p, ...(pictures && { avatar_url: pictures.get(id) ?? null }) } : null;
    };
    return {
      ...page,
      comments: shown.filter((c) => !c.parent_id || tops.has(c.parent_id)).map(({ author_id, ...c }) => ({
        ...c,
        ...badges[author_id],
        reply_to: c.reply_to === c.parent_id ? null : c.reply_to,
        // As in the forum: a visitor, and a search engine, reads no email addresses.
        body: me ? c.body : c.body.replace(EMAIL, "[email]"),
        liked: liked.has(c.id),
        mine: author_id === me?.id,
        maker: !!row.author_id && author_id === row.author_id,
        author: authorOf(author_id),
        level: me && authors.has(author_id) && !isNpc(author_id) ? levels[author_id] ?? 1 : undefined,
        npc: isNpc(author_id),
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
