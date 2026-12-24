import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const SUPPORT_TOPICS = [
  { value: "bug", label: "Something is broken" },
  { value: "idea", label: "I have an idea" },
  { value: "account", label: "My account or privacy" },
  { value: "other", label: "Something else" },
] as const;

const SupportInput = z.object({
  topic: z.enum(["bug", "idea", "account", "other"]),
  message: z.string().trim().min(5, "Please tell us a little more.").max(3000),
  replyEmail: z.string().trim().email("That email doesn't look right.").max(254).or(z.literal("")).optional(),
  /** Hidden field. People never fill it in, form-filling bots do. */
  website: z.string().max(200).optional(),
  /** How long the form was open. Bots send at once. */
  openMs: z.number().int().nonnegative(),
});

export const sendSupportMessage = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => SupportInput.parse(i))
  .handler(async ({ data }) => {
    // Look the same as a success, so a bot learns nothing.
    if (data.website || data.openMs < 2000) return { ok: true };

    const { withinVisitorLimit, withinLimit } = await import("./rate-limit.server");
    if (!(await withinVisitorLimit("support", 5, 3600)) || !(await withinLimit("support:all", 200, 86400))) {
      throw new Error("That's a lot of messages. Please try again in an hour.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signedInUserId } = await import("./signed-in-user.server");
    const userId = await signedInUserId();
    const replyEmail = data.replyEmail || null;
    const { error } = await supabaseAdmin.from("support_messages").insert({
      user_id: userId,
      topic: data.topic,
      message: data.message,
      reply_email: replyEmail,
    });
    if (error) throw new Error("Couldn't send that. Please try again.");

    // The message is saved. A failed notice must never look like a lost message.
    try {
      const { notifyAdmins } = await import("./notify-admins.server");
      const label = SUPPORT_TOPICS.find((t) => t.value === data.topic)?.label ?? data.topic;
      let from = "someone who isn't signed in";
      if (userId) {
        const { data: prof } = await supabaseAdmin.from("profiles").select("username").eq("id", userId).maybeSingle();
        from = `@${prof?.username ?? "a player"}`;
      }
      await notifyAdmins({
        kind: "support_message",
        title: `Support: ${label}`,
        body: data.message,
        link: "/admin/reports?tab=support",
        email: {
          details: [`From: ${from}`],
          replyTo: replyEmail ?? undefined,
          noReplyHint: userId
            ? "They left no email. You can message them in the game."
            : "They left no email, so there is no way to answer.",
        },
      });
    } catch (e) {
      console.warn("[support] admin notice failed:", (e as Error).message);
    }
    return { ok: true };
  });

// Only admins can read these rows, so a non-admin gets an empty list.
export const adminListSupportMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_messages")
      .select("id, user_id, topic, message, reply_email, status, created_at")
      .order("status", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((data ?? []).map((r) => r.user_id).filter((v): v is string => !!v)));
    const { data: profs } = ids.length
      ? await context.supabase.from("profiles").select("id, username").in("id", ids)
      : { data: [] };
    const names = new Map((profs ?? []).map((p) => [p.id, p.username]));
    return (data ?? []).map((r) => ({ ...r, username: r.user_id ? (names.get(r.user_id) ?? null) : null }));
  });

export const adminSetSupportStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["open", "closed"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("support_messages")
      .update({ status: data.status })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Not allowed.");
    return { ok: true };
  });
