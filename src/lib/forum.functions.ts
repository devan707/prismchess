import { stageIn } from "./stage-post";
import { looksIn } from "@/looks/strip";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { badgesByPlayer, levelsByPlayer } from "@/lib/badges.functions";
import { MOST_MOVES, type BoardMeta } from "@/lib/board-post";
import { isReaction, readCounts, REACTIONS, type ReactionCode } from "@/lib/reactions";
import { isNpc, NPCS } from "@/lib/npcs";
import { MOST_POST_PICTURES } from "@/lib/post-media";
import { withoutBlocked } from "@/lib/reply-tree";
import { outsideLink } from "@/lib/outside-link";
import { playableHere } from "@/lib/showcase";
import { PLAYER_SECTIONS, SHOWCASE_CATEGORY, UPDATES_CATEGORY } from "@/lib/updates";
import type { SharedCard } from "@/lib/shared-cards.server";
import type { Database } from "@/integrations/supabase/types";

type Json = Database["public"]["Tables"]["forum_topics"]["Row"]["shared_design"];
type Ctx = { supabase: any; userId: string };

/** How many topics one page of the forum shows. */
export const TOPICS_PER_PAGE = 20;

export const Title = z.string().trim().min(3).max(140);
export const Body = z.string().trim().min(1).max(8000);
const Id = z.string().uuid();
/** A game or piece that goes with a post. */
const Shared = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("game"), id: Id }),
  z.object({ kind: z.literal("piece"), id: Id }),
  z.object({ kind: z.literal("builtin"), id: z.string().regex(/^[a-z0-9-]{1,60}$/) }),
]);
const sharedColumn = (s?: z.infer<typeof Shared>) => (s ? { [`shared_${s.kind}_id`]: s.id } : {}) as { shared_game_id?: string };
const oursByName = async () => {
  const { oursOf } = await import("@/lib/ours");
  return (id?: string | null) => oursOf(id)?.name ?? null;
};

export interface ForumAuthor {
  /** Null for a visitor, who sees only the name. */
  id: string | null;
  username: string | null;
  /** The name to show. */
  name: string;
  avatar: string | null;
  avatar_url: string | null;
  /** Badge ids, oldest first. Left out for a visitor. */
  badges?: string[];
  /** The badge they show first. */
  featured?: string | null;
  /** Left out for a visitor too. */
  level?: number;
  /** One of the game's own characters. */
  npc?: boolean;
}

async function authorsOf(ctx: Ctx, ids: string[]): Promise<Record<string, ForumAuthor | undefined>> {
  const unique = Array.from(new Set(ids));
  if (!unique.length) return {};
  const [{ data }, badges, levels] = await Promise.all([
    ctx.supabase.from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", unique),
    badgesByPlayer(ctx.supabase, unique),
    levelsByPlayer(ctx.supabase, unique),
  ]);
  return Object.fromEntries(
    (data ?? []).map((p: any) => [
      p.id,
      { id: p.id, username: p.username, name: p.display_name || p.username, avatar: p.avatar, avatar_url: p.avatar_url, ...badges[p.id], ...(isNpc(p.id) ? { npc: true } : { level: levels[p.id] ?? 1 }) },
    ]),
  );
}

/** Players this person blocked. Their posts are left out. */
async function blockedBy(ctx: Ctx): Promise<Set<string>> {
  const { data } = await ctx.supabase.from("blocks").select("blocked_id").eq("blocker_id", ctx.userId);
  return new Set((data ?? []).map((b: any) => b.blocked_id as string));
}

/** The start of a post as one line of plain text, without the marks for bold and lists. */
export const preview = (body: string, length = 240) =>
  looksIn(stageIn(body).words).words.replaceAll("**", "").replace(/^\s*[-*] +/gm, "").replace(/\s+/g, " ").trim().slice(0, length);

/** My reactions in one topic: to it, and to its replies. */
async function myReactions(ctx: Ctx, topicId: string, replyIds: string[]): Promise<(id: string) => ReactionCode[]> {
  const { data } = await ctx.supabase.from("forum_reactions").select("topic_id, reply_id, code").eq("user_id", ctx.userId).order("id", { ascending: false }).limit(2000);
  const here = new Set([topicId, ...replyIds]);
  const mine = new Map<string, ReactionCode[]>();
  for (const r of data ?? []) {
    const id = (r.topic_id ?? r.reply_id) as string;
    if (here.has(id) && isReaction(r.code)) mine.set(id, [...(mine.get(id) ?? []), r.code]);
  }
  return (id) => mine.get(id) ?? [];
}

const ListInput = (input: unknown) =>
  z
    .object({ category: z.string().min(1).max(40).optional(), page: z.number().int().min(0).max(500).optional() })
    .optional()
    .parse(input) ?? {};

export const listTopics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(ListInput)
  .handler(async ({ data, context }) => {
    const from = (data.page ?? 0) * TOPICS_PER_PAGE;
    let q = context.supabase
      .from("forum_topics")
      .select("id, title, body, author_id, reply_count, like_count, last_activity_at, created_at, is_featured, is_pinned, is_announcement, category, stage, outside_url, made_by, missing_rule, test_question, adaptation_note, shared_game_id, update_kind, shared_design, shared_design_name, shared_piece_id, shared_builtin_id, board:shared_position->meta, shared_game:published_games!forum_topics_shared_game_id_fkey(name, is_hidden)")
      .order("is_pinned", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .order("id")
      .range(from, from + TOPICS_PER_PAGE);
    if (data.category === "showcase-here") q = q.eq("category", SHOWCASE_CATEGORY).or("shared_game_id.not.is.null,shared_piece_id.not.is.null,shared_builtin_id.not.is.null,shared_design_name.not.is.null");
    else if (data.category === "showcase-test") q = q.eq("category", SHOWCASE_CATEGORY).not("test_question", "is", null);
    else if (data.category) q = q.eq("category", data.category);
    // News has its own section, so it never buries what players start.
    else q = q.or(`category.is.null,category.neq.${UPDATES_CATEGORY}`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    // One row more than a page says whether there is another page.
    const more = (rows ?? []).length > TOPICS_PER_PAGE;
    const blocked = await blockedBy(context);
    const topics = (rows ?? []).slice(0, TOPICS_PER_PAGE).filter((t) => !blocked.has(t.author_id));
    const authors = await authorsOf(context, topics.map((t) => t.author_id));
    const { data: likes } = await context.supabase
      .from("forum_likes")
      .select("target_id")
      .eq("user_id", context.userId)
      .eq("target_type", "topic")
      .in("target_id", topics.map((t) => t.id));
    const liked = new Set((likes ?? []).map((l) => l.target_id));
    const ours = await oursByName();
    return {
      more,
      topics: topics.map(({ body, shared_game, board, ...t }) => ({
        ...t,
        shared_design_name: t.shared_design_name ?? (shared_game && !shared_game.is_hidden ? shared_game.name : ours(t.shared_builtin_id)) ?? (board as unknown as BoardMeta | null)?.name ?? null,
        preview: preview(body),
        playable: playableHere(t),
        author: authors[t.author_id] ?? null,
        liked_by_me: liked.has(t.id),
      })),
    };
  });

export const getTopic = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topicId: Id }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: topic, error } = await context.supabase
      .from("forum_topics")
      .select("id, title, body, author_id, reply_count, like_count, created_at, edited_at, is_hidden, is_featured, is_pinned, category, stage, outside_url, made_by, missing_rule, test_question, adaptation_note, update_kind, pictures, shared_design, shared_design_name, shared_piece_id, shared_game_id, shared_builtin_id, is_showcase, reaction_counts, rating_count, rating_sum, board:shared_position->meta")
      .eq("id", data.topicId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!topic) return null;

    const { data: all, error: rErr } = await context.supabase
      .from("forum_replies")
      .select("id, body, author_id, like_count, created_at, edited_at, is_hidden, shared_game_id, shared_piece_id, shared_builtin_id, under, reaction_counts")
      .eq("topic_id", data.topicId)
      .order("created_at", { ascending: true })
      .limit(1000);
    if (rErr) throw new Error(rErr.message);
    const blocked = await blockedBy(context);
    const replies = withoutBlocked(all ?? [], blocked);

    const authors = await authorsOf(context, [context.userId, topic.author_id, ...replies.map((r) => r.author_id)]);
    // Every like this person gave in this topic. Asked for by person, so a long
    // topic doesn't turn into a very long address.
    const { data: likes } = await context.supabase
      .from("forum_likes")
      .select("target_id")
      .eq("user_id", context.userId);
    const liked = new Set((likes ?? []).map((l) => l.target_id));

    const { sharedCards } = await import("./shared-cards.server");
    const own = topic.author_id === context.userId, outside = topic.stage === "elsewhere" || topic.stage === "idea";
    const [cardOf, mine, rated, tried, opens] = await Promise.all([
      sharedCards([topic, ...replies]), myReactions(context, topic.id, replies.map((r) => r.id)),
      outside && !own ? context.supabase.from("game_ratings").select("prisms").eq("topic_id", topic.id).eq("user_id", context.userId).maybeSingle() : null,
      outside && !own ? import("@/integrations/supabase/client.server").then(({ supabaseAdmin: db }) => db.from("outside_opens").select("who").eq("topic_id", topic.id).eq("user_id", context.userId).limit(1)) : null,
      own && topic.outside_url ? import("./outside.server").then((o) => o.opensOf([topic.id])) : null,
    ]);
    const { reaction_counts, rating_count, rating_sum, ...rest } = topic;
    return {
      me: authors[context.userId] ?? null,
      hidden: (all ?? []).length - replies.length,
      topic: {
        ...rest,
        board: rest.board as unknown as BoardMeta | null,
        reactions: readCounts(reaction_counts),
        mine: mine(topic.id),
        author: authors[topic.author_id] ?? null,
        liked_by_me: liked.has(topic.id),
        shared: cardOf(topic) as SharedCard | null,
        score: { count: rating_count, sum: rating_sum },
        rated: rated?.data?.prisms ?? null, tried: !!tried?.data?.length, opens: opens?.get(topic.id) ?? null,
      },
      replies: replies.map(({ reaction_counts: counts, ...r }) => ({
        ...r, author: authors[r.author_id] ?? null, liked_by_me: liked.has(r.id), shared: cardOf(r) as SharedCard | null, reactions: readCounts(counts), mine: mine(r.id),
      })),
    };
  });

export type ForumTopicPage = NonNullable<Awaited<ReturnType<typeof getTopic>>>;
export type ForumTopicList = Awaited<ReturnType<typeof listTopics>>;

/** Someone without an account. The database picks what they may see. */
async function visitor() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

const nameOnly = (name: string | null, npc = false): ForumAuthor | null =>
  name ? { id: null, username: null, name, avatar: null, avatar_url: null, ...(npc ? { npc } : {}) } : null;

async function scoreOfTopic(id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("forum_topics").select("rating_count, rating_sum").eq("id", id).maybeSingle();
  return { count: data?.rating_count ?? 0, sum: data?.rating_sum ?? 0 };
}
/** Which of these topics an NPC started. What a visitor may read doesn't say it. */
async function byNpcs(topicIds: string[]): Promise<Set<string>> {
  if (!topicIds.length) return new Set();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("forum_topics").select("id").in("id", topicIds).in("author_id", NPCS.map((n) => n.id));
  return new Set((data ?? []).map((t) => t.id));
}

/** The forum as anyone can read it, in the same shape as `listTopics`. */
export const readTopics = createServerFn({ method: "GET" })
  .inputValidator(ListInput)
  .handler(async ({ data }): Promise<ForumTopicList> => {
    const { data: raw, error } = await (await visitor()).rpc("public_forum_topics", {
      _category: data.category,
      _offset: (data.page ?? 0) * TOPICS_PER_PAGE,
      _limit: TOPICS_PER_PAGE + 1,
    });
    if (error) throw new Error(error.message);
    const rows = (raw ?? []) as any[];
    const [ours, npcs] = await Promise.all([oursByName(), byNpcs(rows.map((t) => t.id))]);
    return {
      more: rows.length > TOPICS_PER_PAGE,
      topics: rows.slice(0, TOPICS_PER_PAGE).map(({ body, author_name, ...t }) => ({
        ...t,
        shared_design_name: t.shared_design_name ?? ours(t.shared_builtin_id),
        preview: preview(body),
        author: nameOnly(author_name, npcs.has(t.id)),
        liked_by_me: false,
      })),
    };
  });

/** One topic as anyone can read it, in the same shape as `getTopic`. */
export const readTopic = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ topicId: z.string().max(80) }).parse(input))
  .handler(async ({ data }): Promise<ForumTopicPage | null> => {
    // An address with a typo is a missing topic, not an error.
    if (!Id.safeParse(data.topicId).success) return null;
    const { data: raw, error } = await (await visitor()).rpc("public_forum_topic", { _id: data.topicId });
    if (error) throw new Error(error.message);
    if (!raw) return null;
    const { replies, author_name, edited, shared_piece: _piece, reaction_counts, ...topic } = raw as any;
    void _piece;
    const { sharedCards } = await import("./shared-cards.server");
    const [cardOf, npcs, score] = await Promise.all([sharedCards([topic, ...replies]), byNpcs([topic.id]), scoreOfTopic(topic.id)]);
    const post = (p: any) => ({ author: nameOnly(p.author_name, p.npc), author_id: null, edited_at: p.edited ? p.created_at : null, liked_by_me: false });
    return {
      me: null,
      hidden: 0,
      topic: {
        ...topic,
        ...post({ author_name, edited, created_at: topic.created_at, npc: npcs.has(topic.id) }),
        shared_design: null,
        shared: cardOf(topic),
        reactions: readCounts(reaction_counts),
        mine: [],
        score, rated: null, tried: false, opens: null,
      },
      replies: replies.map((r: any) => ({
        id: r.id, body: r.body, created_at: r.created_at, like_count: r.like_count, under: r.under ?? [], ...post(r), shared: cardOf(r), reactions: readCounts(r.reaction_counts), mine: [],
      })),
    };
  });

const Words = (n: number) => z.string().trim().max(n).nullable().optional();
const Link = z.string().trim().max(500).nullable().optional().refine((u) => !u || !!outsideLink(u), "That link doesn't look right. Copy it from the address bar. It should start with https://");
/** What a Showcase post can have besides its words. */
const Showcase = z.object({ outsideUrl: Link, madeBy: Words(80), missingRule: Words(140), testQuestion: Words(200), adaptationNote: Words(300) });
const showcaseColumns = (s: z.infer<typeof Showcase>) => Object.fromEntries(
  Object.entries({ outside_url: s.outsideUrl, made_by: s.madeBy, missing_rule: s.missingRule, test_question: s.testQuestion, adaptation_note: s.adaptationNote })
    .flatMap(([k, v]) => (v === undefined ? [] : [[k, v || null]])),
) as { outside_url?: string | null };

/** The author adds to their own Showcase post: a link, a version or a piece to play here, a question for testers. */
export const updateShowcase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Showcase.extend({ id: Id, shared: Shared.optional() }).parse(input))
  .handler(async ({ data: { id, shared, ...bits }, context }) => {
    const { data: done, error } = await context.supabase.from("forum_topics")
      .update({ ...showcaseColumns(bits), ...sharedColumn(shared) })
      .eq("id", id).eq("author_id", context.userId).eq("category", SHOWCASE_CATEGORY).select("id");
    if (error) throw new Error(error.message);
    if (!done?.length) throw new Error("You can only change your own posts.");
    return { ok: true };
  });

export const createTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: Title,
        body: z.string().trim().max(8000),
        isFeatured: z.boolean().optional(),
        /** The section it goes in, when it isn't Discussions. */
        section: z.enum(PLAYER_SECTIONS).optional(),
        sharedDesign: z.object({ design: z.unknown(), name: z.string().min(1).max(80) }).optional(),
        shared: Shared.optional(),
        /** Only in Showcase. */
        showcase: Showcase.extend({ stage: z.enum(["here", "elsewhere", "idea"]) }).optional(),
        /** A moment from one of their finished games. */
        board: z.object({ source: z.enum(["solo", "multiplayer"]), id: Id, move: z.number().int().min(0).max(MOST_MOVES), puzzle: z.boolean() }).optional(),
        /** Pictures they just sent, in this order. */
        pictures: z.array(Id).max(MOST_POST_PICTURES).optional(),
      })
      .refine((d) => d.body || d.sharedDesign || d.shared || d.board || d.pictures?.length, "Write something, or add a picture, a board, a game or a piece.")
      .refine((d) => [d.sharedDesign, d.shared, d.board].filter(Boolean).length <= 1, "Add one thing at a time.")
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // Read from the game itself, so a post can't claim a board that never was.
    const board = data.board && await (await import("./board-post.server")).boardFromGame(context.userId, data.board);
    // The database ignores "featured" from anyone who isn't staff.
    const { data: row, error } = await context.supabase
      .from("forum_topics")
      .insert({
        title: data.title,
        body: data.body,
        author_id: context.userId,
        is_featured: data.isFeatured ?? false,
        category: data.section ?? null,
        shared_design: (data.sharedDesign?.design ?? null) as Json,
        shared_design_name: data.sharedDesign?.name ?? null,
        ...sharedColumn(data.shared),
        ...(data.section === SHOWCASE_CATEGORY && data.showcase ? { stage: data.showcase.stage, ...showcaseColumns(data.showcase) } : {}),
        is_showcase: data.shared?.kind === "piece",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    if (data.pictures?.length) {
      const { artTable, showPostPictures } = await import("./art.server");
      // Only their own, and only ones no other post has.
      await (await artTable()).update({ target_id: row.id }).in("id", data.pictures).eq("owner_id", context.userId)
        .eq("kind", "post").eq("target_id", context.userId).neq("status", "replaced");
      await showPostPictures(row.id);
    }
    if (board) await (await import("./board-post.server")).keepBoard(row.id, board);
    return { id: row.id };
  });

/** Changes the text of your own topic or reply. */
export const editPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ type: z.enum(["topic", "reply"]), id: Id, body: Body }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: done, error } = await context.supabase
      .from(data.type === "topic" ? "forum_topics" : "forum_replies")
      .update({ body: data.body })
      .eq("id", data.id)
      .eq("author_id", context.userId)
      .select("id");
    if (error) throw new Error(error.message);
    if (!done?.length) throw new Error("You can only change your own posts.");
    return { ok: true };
  });

/** Deletes your own topic, with its replies, or your own reply. */
export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ type: z.enum(["topic", "reply"]), id: Id }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: done, error } = await context.supabase
      .from(data.type === "topic" ? "forum_topics" : "forum_replies")
      .delete()
      .eq("id", data.id)
      .eq("author_id", context.userId)
      .select("id");
    if (error) throw new Error(error.message);
    if (!done?.length) throw new Error("You can only delete your own posts.");
    // The post is gone either way. Files that stay behind are never shown.
    if (data.type === "topic") await (await import("./art.server")).purgePostPictures(data.id).catch(() => {});
    return { ok: true };
  });

export const createReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topicId: Id, body: Body, shared: Shared.optional(), answers: Id.optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: said, error } = await context.supabase
      .from("forum_replies")
      // The database works out where an answer stands.
      .insert({ topic_id: data.topicId, body: data.body, author_id: context.userId, under: data.answers ? [data.answers] : [], ...sharedColumn(data.shared) })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    // The reply is saved. A failed notice must never fail it.
    try {
      const { notifyTopic } = await import("./forum-notices.server");
      await notifyTopic(data.topicId, context.userId, data.answers);
    } catch (e) {
      console.warn("[forum] reply notice failed:", (e as Error).message);
    }
    return { id: said.id };
  });

/** Topics to put a game or piece into: the latest ones, or those whose title has these words.
 *  News from the Prism Chess team isn't among them. */
export const topicsToShareIn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ find: z.string().trim().max(80).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("forum_topics")
      .select("id, title, reply_count, last_activity_at, author_id")
      .eq("is_announcement", false).eq("is_hidden", false).is("update_kind", null)
      .or(`category.is.null,category.neq.${UPDATES_CATEGORY}`)
      .order("last_activity_at", { ascending: false })
      .limit(20);
    // Every word, wherever it stands.
    for (const word of (data.find ?? "").split(/\s+/).filter(Boolean).slice(0, 6)) q = q.ilike("title", `%${word.replace(/[\\%_]/g, "\\$&")}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const blocked = await blockedBy(context);
    return (rows ?? []).filter((t) => !blocked.has(t.author_id)).map(({ author_id: _by, ...t }) => t);
  });

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ targetType: z.enum(["topic", "reply"]), targetId: Id }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("forum_likes")
      .select("id")
      .eq("user_id", context.userId)
      .eq("target_type", data.targetType)
      .eq("target_id", data.targetId)
      .maybeSingle();
    if (existing) {
      const { error } = await context.supabase.from("forum_likes").delete().eq("id", existing.id);
      if (error) throw new Error(error.message);
      return { liked: false };
    }
    const { error } = await context.supabase.from("forum_likes").insert({
      user_id: context.userId,
      target_type: data.targetType,
      target_id: data.targetId,
    });
    if (error) throw new Error(error.message);
    return { liked: true };
  });

/** Sets one of my reactions, so asking twice changes nothing. */
export const react = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ targetType: z.enum(["topic", "reply"]), targetId: Id, code: z.enum(REACTIONS.map((r) => r.code) as [ReactionCode, ...ReactionCode[]]), on: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const column = data.targetType === "topic" ? "topic_id" : "reply_id";
    const table = context.supabase.from("forum_reactions");
    const { error } = data.on
      ? await table.insert({ [column]: data.targetId, user_id: context.userId, code: data.code } as { user_id: string; code: string })
      : await table.delete().eq(column, data.targetId).eq("user_id", context.userId).eq("code", data.code);
    if (error && error.code !== "23505") throw new Error(error.code === "42501" ? "Your account can't do that right now." : error.message);
    return { on: data.on };
  });
