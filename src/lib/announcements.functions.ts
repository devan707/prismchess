import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { MAX_PICTURES, updatePictureSrc } from "@/lib/updates";

const KIND = z.enum([
  "welcome",
  "update",
  "asked",
  "question",
  "feature",
  "variant",
  "spotlight",
  "challenge",
  "general",
]);

async function requireAdmin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (!roles.includes("admin") && !roles.includes("moderator")) {
    throw new Error("Admins only.");
  }
}

export const listActiveAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("announcements")
      .select("id, title, body, cta_label, cta_href, kind, pinned, active, forum_topic_id, published_at")
      .eq("active", true)
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: reads } = await context.supabase
      .from("announcement_reads")
      .select("announcement_id")
      .eq("user_id", context.userId);
    const readSet = new Set((reads ?? []).map((r: any) => r.announcement_id));
    return (data ?? []).map((a: any) => ({ ...a, read: readSet.has(a.id) }));
  });

export const getNextUnseenAnnouncement = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profile }, { data: anns }, { data: reads }] = await Promise.all([
      context.supabase.rpc("get_my_profile") as unknown as Promise<{ data: { welcomed_at: string | null } | null }>,
      context.supabase
        .from("announcements")
        .select("id, title, body, cta_label, cta_href, kind, pinned, pictures, forum_topic_id, published_at")
        .eq("active", true)
        // Old news doesn't pop up for someone who just joined.
        .gt("published_at", new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString())
        .order("pinned", { ascending: false })
        .order("published_at", { ascending: false }),
      context.supabase.from("announcement_reads").select("announcement_id").eq("user_id", context.userId),
    ]);
    const readSet = new Set((reads ?? []).map((r: any) => r.announcement_id));
    const next = (anns ?? []).find((a: any) => !readSet.has(a.id)) ?? null;
    return { welcomed: !!profile?.welcomed_at, announcement: next };
  });

export const markAnnouncementRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("announcement_reads")
      .upsert({ user_id: context.userId, announcement_id: data.id }, { onConflict: "user_id,announcement_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markWelcomed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ welcomed_at: new Date().toISOString() })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** The newest "What's new" post, for the home page. Works signed out. */
export const getLatestUpdate = createServerFn({ method: "GET" }).handler(async (): Promise<Json> => {
  const { createClient } = await import("@supabase/supabase-js");
  const supa = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supa.rpc("latest_update");
  if (error) throw new Error(error.message);
  return (data ?? null) as Json;
});

/** News in the feed on Home. */
export interface NewsItem { id: string; title: string; body: string; kind: string; pictures: Json; cta_label: string | null; cta_href: string | null; forum_topic_id: string | null; published_at: string }

/** The news of the last 30 days, newest first. Works signed out. */
export const recentNews = createServerFn({ method: "GET" }).handler(async (): Promise<NewsItem[]> => {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.from("announcements").select("id, title, body, kind, pictures, cta_label, cta_href, forum_topic_id, published_at")
    .eq("active", true).gt("published_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("published_at", { ascending: false }).limit(8);
  if (error) throw new Error(error.message);
  return data ?? [];
});

// ---------- Admin ----------

export const listAllAnnouncementsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    // Each goes out by its own timer. One that was missed, such as while the server was down, goes now.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("publish_due_announcements");
    const { data, error } = await context.supabase
      .from("announcements")
      .select("id, title, body, cta_label, cta_href, kind, pinned, active, pictures, to_forum, forum_topic_id, published_at, publish_at, created_at, updated_at, created_by")
      .order("pinned", { ascending: false })
      .order("published_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const upsertSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(3).max(140),
  body: z.string().min(1).max(8000),
  kind: KIND.default("general"),
  ctaLabel: z.string().max(40).optional().nullable(),
  ctaHref: z.string().max(500).optional().nullable(),
  pinned: z.boolean().default(false),
  active: z.boolean().default(true),
  syncForumThread: z.boolean().default(true),
  /** When a draft goes out by itself. The timer works in whole minutes, so it needs one still to come. */
  publishAt: z.string().datetime({ offset: true }).nullable().optional()
    .refine((t) => !t || Date.parse(t) > Date.now() + 60_000, "Pick a time that's at least two minutes from now."),
  pictures: z
    .array(z.object({ src: z.string().max(500).refine(updatePictureSrc, "Pictures must be uploaded here or files in /updates/."), alt: z.string().trim().min(1).max(160) }))
    .max(MAX_PICTURES)
    .default([]),
});

/** What goes in the table. Its own forum thread follows by itself: see announce_in_forum() in the database. */
const columns = (d: z.infer<typeof upsertSchema>) => ({
  title: d.title, body: d.body, kind: d.kind, cta_label: d.ctaLabel ?? null, cta_href: d.ctaHref ?? null,
  pinned: d.pinned, active: d.active, pictures: d.pictures, to_forum: d.syncForumThread,
  publish_at: d.active ? null : d.publishAt ?? null,
});

export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { data: row, error } = await context.supabase.from("announcements").insert({ ...columns(data), created_by: context.userId }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const updateAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => upsertSchema.extend({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("announcements").update(columns(data)).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const togglePinned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), pinned: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase
      .from("announcements")
      .update({ pinned: data.pinned })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("announcements").update({ active: data.active }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("announcements").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
