import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { badgesByPlayer } from "@/lib/badges.functions";
import { UPDATES_CATEGORY } from "@/lib/updates";
import type { Database } from "@/integrations/supabase/types";

type Json = Database["public"]["Tables"]["forum_topics"]["Row"]["shared_design"];
type Ctx = { supabase: any; userId: string };

/** How many topics one page of the forum shows. */
export const TOPICS_PER_PAGE = 20;

export const Title = z.string().trim().min(3).max(140);
export const Body = z.string().trim().min(1).max(8000);
const Id = z.string().uuid();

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
}

interface SharedPiece {
  id: string;
  slug: string;
  name: string;
  description: string;
  /** Null for a visitor. The piece's own page draws it. */
  def: Json;
  image_url: string | null;
}

async function authorsOf(ctx: Ctx, ids: string[]): Promise<Record<string, ForumAuthor | undefined>> {
  const unique = Array.from(new Set(ids));
  if (!unique.length) return {};
  const [{ data }, badges] = await Promise.all([
    ctx.supabase.from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", unique),
    badgesByPlayer(ctx.supabase, unique),
  ]);
  return Object.fromEntries(
    (data ?? []).map((p: any) => [
      p.id,
      { id: p.id, username: p.username, name: p.display_name || p.username, avatar: p.avatar, avatar_url: p.avatar_url, badges: badges[p.id] },
    ]),
  );
}

/** Players this person blocked. Their posts are left out. */
async function blockedBy(ctx: Ctx): Promise<Set<string>> {
  const { data } = await ctx.supabase.from("blocks").select("blocked_id").eq("blocker_id", ctx.userId);
  return new Set((data ?? []).map((b: any) => b.blocked_id as string));
}

const preview = (body: string) => body.replaceAll("**", "").replace(/\s+/g, " ").slice(0, 240);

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
      .select("id, title, body, author_id, reply_count, like_count, last_activity_at, created_at, is_featured, is_pinned, is_announcement, category, update_kind, shared_design, shared_design_name, shared_piece_id")
      .order("is_pinned", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .order("id")
      .range(from, from + TOPICS_PER_PAGE);
    if (data.category) q = q.eq("category", data.category);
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
    return {
      more,
      topics: topics.map(({ body, ...t }) => ({
        ...t,
        preview: preview(body),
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
      .select("id, title, body, author_id, reply_count, like_count, created_at, edited_at, is_hidden, is_featured, is_pinned, category, update_kind, pictures, shared_design, shared_design_name, shared_piece_id, is_showcase")
      .eq("id", data.topicId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!topic) return null;

    // Resolve the linked custom piece, if any.
    let sharedPiece = null as SharedPiece | null;
    if (topic.shared_piece_id) {
      const { data: p } = await context.supabase
        .from("custom_pieces")
        .select("id, slug, name, description, def, image_url")
        .eq("id", topic.shared_piece_id)
        .maybeSingle();
      if (p) sharedPiece = p as unknown as SharedPiece;
    }

    const { data: all, error: rErr } = await context.supabase
      .from("forum_replies")
      .select("id, body, author_id, like_count, created_at, edited_at, is_hidden")
      .eq("topic_id", data.topicId)
      .order("created_at", { ascending: true })
      .limit(1000);
    if (rErr) throw new Error(rErr.message);
    const blocked = await blockedBy(context);
    const replies = (all ?? []).filter((r) => !blocked.has(r.author_id));

    const authors = await authorsOf(context, [context.userId, topic.author_id, ...replies.map((r) => r.author_id)]);
    // Every like this person gave in this topic. Asked for by person, so a long
    // topic doesn't turn into a very long address.
    const { data: likes } = await context.supabase
      .from("forum_likes")
      .select("target_id")
      .eq("user_id", context.userId);
    const liked = new Set((likes ?? []).map((l) => l.target_id));

    return {
      me: authors[context.userId] ?? null,
      hidden: (all ?? []).length - replies.length,
      topic: {
        ...topic,
        author: authors[topic.author_id] ?? null,
        liked_by_me: liked.has(topic.id),
        shared_piece: sharedPiece,
      },
      replies: replies.map((r) => ({ ...r, author: authors[r.author_id] ?? null, liked_by_me: liked.has(r.id) })),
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

const nameOnly = (name: string | null): ForumAuthor | null =>
  name ? { id: null, username: null, name, avatar: null, avatar_url: null } : null;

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
    return {
      more: rows.length > TOPICS_PER_PAGE,
      topics: rows.slice(0, TOPICS_PER_PAGE).map(({ body, author_name, ...t }) => ({
        ...t,
        preview: preview(body),
        author: nameOnly(author_name),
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
    const { replies, author_name, edited, shared_piece, ...topic } = raw as any;
    const post = (p: any) => ({ author: nameOnly(p.author_name), author_id: null, edited_at: p.edited ? p.created_at : null, liked_by_me: false });
    return {
      me: null,
      hidden: 0,
      topic: {
        ...topic,
        ...post({ author_name, edited, created_at: topic.created_at }),
        shared_design: null,
        shared_piece: shared_piece && { id: shared_piece.slug, description: "", def: null, image_url: null, ...shared_piece },
      },
      replies: replies.map((r: any) => ({ id: r.id, body: r.body, created_at: r.created_at, like_count: r.like_count, ...post(r) })),
    };
  });

export const createTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: Title,
        body: Body,
        isFeatured: z.boolean().optional(),
        sharedDesign: z.object({ design: z.unknown(), name: z.string().min(1).max(80) }).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // The database ignores "featured" from anyone who isn't staff.
    const { data: row, error } = await context.supabase
      .from("forum_topics")
      .insert({
        title: data.title,
        body: data.body,
        author_id: context.userId,
        is_featured: data.isFeatured ?? false,
        shared_design: (data.sharedDesign?.design ?? null) as Json,
        shared_design_name: data.sharedDesign?.name ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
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
    return { ok: true };
  });

export const createReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topicId: Id, body: Body }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("forum_replies")
      .insert({ topic_id: data.topicId, body: data.body, author_id: context.userId });
    if (error) throw new Error(error.message);
    // The reply is saved. A failed notice must never fail it.
    try {
      const { notifyTopic } = await import("./forum-notices.server");
      await notifyTopic(data.topicId, context.userId);
    } catch (e) {
      console.warn("[forum] reply notice failed:", (e as Error).message);
    }
    return { ok: true };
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
