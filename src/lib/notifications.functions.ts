import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Per-user notifications inbox. Powers the bell icon in the topbar and the
 * "next time you open the app" message after admins promote your content.
 */

type NotificationMetadata = {
  target_type?: string;
  target_id?: string;
  target_slug?: string;
  target_name?: string;
  forum_topic_id?: string;
};

export type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  metadata: NotificationMetadata;
  read_at: string | null;
  created_at: string;
};

/** One page of the bell. Older pages use `before` and `beforeId`, the last notice already shown. */
export const NOTICE_PAGE = 40;

/** What the staff pages have to do with. An admin reads those on the desk, and the bell keeps to what
 *  happened to them as a player. Everybody else, moderators too, has only the bell. */
const forDesk = (q: any) => q.like("link", "/admin%"), forBell = (q: any) => q.or("link.is.null,link.not.like./admin%");
const isAdmin = async (ctx: { supabase: any; userId: string }) =>
  !!(await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId).eq("role", "admin").limit(1)).data?.length;

export const listMyNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        before: z.string().min(1).max(64).optional(),
        beforeId: z.string().uuid().optional(),
        ids: z.array(z.string().uuid()).max(100).optional(),
        /** The desk's own list. Without it, an admin gets everything but that. */
        desk: z.boolean().optional(),
      })
      .parse(i ?? {}),
  )
  .handler(async ({ data, context }) => {
    const read = (only: (q: any) => any) => {
      let query = only(context.supabase
        .from("notifications")
        .select("id, kind, title, body, link, metadata, read_at, created_at")
        .eq("user_id", context.userId))
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(NOTICE_PAGE + 1);
      if (data.ids?.length) {
        query = query.in("id", data.ids).limit(data.ids.length);
      } else if (data.before && data.beforeId) {
        query = query.or(
          `created_at.lt.${data.before},and(created_at.eq.${data.before},id.lt.${data.beforeId})`,
        );
      } else if (data.before) {
        query = query.lt("created_at", data.before);
      }
      return Promise.all([
        query,
        only(context.supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", context.userId))
          .is("read_at", null),
      ]);
    };
    // Nearly everybody isn't an admin, so their list doesn't wait to find that out.
    let [got, admin] = await Promise.all([read(data.desk ? forDesk : (q) => q), data.desk ? false : isAdmin(context)]);
    if (admin) got = await read(forBell);
    const [{ data: rows, error }, { count, error: unreadError }] = got;
    if (error) throw new Error(error.message);
    if (unreadError) throw new Error(unreadError.message);
    const found = (rows ?? []) as Notification[];
    if (data.ids?.length) return { items: found, unread: count ?? 0, more: false };
    const more = found.length > NOTICE_PAGE;
    return { items: found.slice(0, NOTICE_PAGE), unread: count ?? 0, more };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Reading a page answers every notice that points to it. */
export const markLinkRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ link: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .eq("link", data.link)
      .is("read_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Everything in the bell, or with `desk` everything on the desk's list. One leaves the other alone. */
export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ desk: z.boolean().optional() }).parse(i ?? {}))
  .handler(async ({ data, context }) => {
    const only = data.desk ? forDesk : (await isAdmin(context)) ? forBell : (q: any) => q;
    const { error } = await only(context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null));
    if (error) throw new Error(error.message);
    return { ok: true };
  });
