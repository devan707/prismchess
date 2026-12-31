import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** How long ago they may have typed their password. */
const FRESH = 15 * 60;

/** Whether the password was typed for this very session, a moment ago. */
export function justSignedIn(claims: { amr?: unknown }, now = Date.now() / 1000): boolean {
  return Array.isArray(claims.amr) && claims.amr.some((a: { method?: unknown; timestamp?: unknown } | null) =>
    a?.method === "password" && typeof a.timestamp === "number" && now - a.timestamp < FRESH);
}

/** Deletes the player's own account for good. Whoever has a password has just typed it. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ sure: z.literal(true), keepShared: z.boolean() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const me = context.userId;
    if (context.claims.is_anonymous) return { ok: false, error: "There's no account to delete." };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: account, error }, { data: roles }] = await Promise.all([
      db.auth.admin.getUserById(me),
      db.from("user_roles").select("role").eq("user_id", me).in("role", ["admin", "moderator"]),
    ]);
    if (error || !account.user) return { ok: false, error: "That didn't work. Try again." };
    if (roles?.length) return { ok: false, error: "A staff account can't be deleted here." };
    if (account.user.identities?.some((i) => i.provider === "email") && !justSignedIn(context.claims)) return { ok: false, error: "Type your password again." };

    // Nothing may be charged to someone who's gone, so this comes first, and without it the rest waits.
    try {
      await (await import("@/lib/gifts.server")).stopGivingOf(me);
    } catch (e) {
      console.warn("[account] weekly gift not stopped:", (e as Error).message);
      return { ok: false, error: "We couldn't stop your weekly gift just now, so nothing was deleted. Try again in a few minutes." };
    }
    const { data: running, error: gamesError } = await db.from("matches").select("id, host_id, guest_id, host_color, design_name").eq("status", "active").or(`host_id.eq.${me},guest_id.eq.${me}`);
    if (gamesError) return { ok: false, error: "That didn't work. Nothing was deleted. Try again." };
    const { resignAs } = await import("@/lib/resign.server");
    for (const m of running ?? []) await resignAs(me, m);

    const { data: wrote } = await db.from("support_messages").select("id").eq("user_id", me);
    const { data: files, error: notDeleted } = await db.rpc("delete_account" as never, { _user: me, _keep_shared: data.keepShared } as never) as { data: string[] | null; error: { message: string } | null };
    if (notDeleted) {
      console.error("[account] not deleted:", notDeleted.message);
      return { ok: false, error: "That didn't work, and your account is still here. Write to us and we'll do it." };
    }
    // The account is gone. A file that stays behind can't be opened by anyone, and is only worth a line in the log.
    try {
      const { ART_BUCKET } = await import("@/lib/art.server");
      if (files?.length) await db.storage.from(ART_BUCKET).remove(files);
      await (await import("@/lib/support-about.server")).dropAbout((wrote ?? []).map((w) => w.id));
      const { data: old } = await db.storage.from("avatars").list(me);
      if (old?.length) await db.storage.from("avatars").remove(old.map((f) => `${me}/${f.name}`));
    } catch (e) {
      console.warn("[account] pictures not removed:", (e as Error).message);
    }
    return { ok: true };
  });
