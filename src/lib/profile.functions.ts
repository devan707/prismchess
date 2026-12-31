import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isReservedUsername, TOS_VERSION, PRIVACY_VERSION } from "@/lib/legal";

const UsernameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9_]+$/, "Username must be lowercase letters, numbers, or underscores")
  .refine((u) => !isReservedUsername(u), { message: "That username isn't available." });

/** One of our symbols, or a piece from the game's own art. */
const AvatarSchema = z.string().max(80);
async function checkAvatar(avatar: string | null | undefined) {
  if (!avatar) return;
  const { isKnownAvatar } = await import("@/looks/avatar");
  if (!isKnownAvatar(avatar)) throw new Error("That picture isn't available. Pick another one.");
}

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("get_my_profile");
    if (error) throw new Error(error.message);
    return (data as any) ?? null;
  });

export const getMyRole = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    const roles = (data ?? []).map((r) => r.role as string);
    return {
      isAdmin: roles.includes("admin"),
      isModerator: roles.includes("moderator"),
      roles,
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        username: UsernameSchema,
        display_name: z.string().trim().min(1).max(60),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ username: data.username, display_name: data.display_name })
      .eq("id", context.userId);
    if (error) {
      if (error.code === "23505") throw new Error("That username is already taken.");
      throw new Error(error.message);
    }
    return { ok: true };
  });

/** Saves the answers from the sign-up form on their own, so they survive if the
 *  player leaves before picking a name. */
export const saveConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        age_confirmed: z.literal(true),
        tos_version: z.string().min(1).max(40),
        privacy_version: z.string().min(1).max(40),
        email_updates: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.tos_version !== TOS_VERSION || data.privacy_version !== PRIVACY_VERSION) {
      throw new Error("Please review and accept the current Terms and Privacy Policy.");
    }
    const { error } = await context.supabase
      .from("profiles")
      .update({
        age_confirmed: true,
        tos_version: data.tos_version,
        tos_accepted_at: new Date().toISOString(),
        privacy_version: data.privacy_version,
        marketing_opt_in: data.email_updates,
        community_updates_opt_in: data.email_updates,
        email_choice_at: new Date().toISOString(),
      })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** For a player who finished setup under older terms. Leaves their age and email
 *  answers alone. */
export const acceptTerms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ tos_version: z.string().max(40), privacy_version: z.string().max(40), after: z.string().max(120).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    // Every failure is in the log, and so in the daily check. What failed before it got here comes along with the next try.
    if (data.after) console.warn("[terms-again] saved only after:", data.after);
    if (data.tos_version !== TOS_VERSION || data.privacy_version !== PRIVACY_VERSION) {
      console.warn("[terms] not saved: the page is from before the newest terms");
      throw new Error("Please review and accept the current Terms and Privacy Policy.");
    }
    const { error, count } = await context.supabase
      .from("profiles")
      .update({
        tos_version: data.tos_version,
        privacy_version: data.privacy_version,
        tos_accepted_at: new Date().toISOString(),
      }, { count: "exact" })
      .eq("id", context.userId);
    if (error || count === 0) {
      const reason = error?.message ?? "no account was changed";
      console.warn("[terms] not saved:", reason);
      throw new Error(reason);
    }
    return { ok: true };
  });

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        username: UsernameSchema,
        display_name: z.string().min(1).max(60),
        avatar: AvatarSchema.nullable().optional(),
        avatar_url: z.string().url().max(1024).nullable().optional(),
        age_confirmed: z.literal(true),
        tos_version: z.string().min(1).max(40),
        privacy_version: z.string().min(1).max(40),
        marketing_opt_in: z.boolean().optional(),
        community_updates_opt_in: z.boolean().optional(),
        gameplay_notify_opt_in: z.boolean().optional(),
        /** Whose link brought them here. */
        friend: z.string().regex(/^[0-9a-f]{12}$/).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.tos_version !== TOS_VERSION || data.privacy_version !== PRIVACY_VERSION) {
      throw new Error("Please review and accept the current Terms and Privacy Policy.");
    }
    await checkAvatar(data.avatar);
    const { error } = await context.supabase
      .from("profiles")
      .update({
        username: data.username,
        display_name: data.display_name,
        // Setup no longer asks for these, so leave any earlier answer alone.
        ...("avatar" in data ? { avatar: data.avatar ?? null } : {}),
        ...("avatar_url" in data ? { avatar_url: data.avatar_url ?? null } : {}),
        ...(typeof data.gameplay_notify_opt_in === "boolean" ? { gameplay_notify_opt_in: data.gameplay_notify_opt_in } : {}),
        onboarded: true,
        age_confirmed: true,
        tos_version: data.tos_version,
        tos_accepted_at: new Date().toISOString(),
        privacy_version: data.privacy_version,
        marketing_opt_in: data.marketing_opt_in ?? false,
        community_updates_opt_in: data.community_updates_opt_in ?? false,
        email_choice_at: new Date().toISOString(),
      })
      .eq("id", context.userId);
    if (error) {
      if (error.code === "23505") throw new Error("That username is already taken.");
      throw new Error(error.message);
    }
    const friend = data.friend ? await import("@/lib/friends-brought.server").then((m) => m.cameFrom(context.userId, data.friend!)).catch(() => false) : false;
    return { ok: true, friend };
  });

export const updateNotificationPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        marketing_opt_in: z.boolean().optional(),
        community_updates_opt_in: z.boolean().optional(),
        play_email_opt_in: z.boolean().optional(),
        answer_email_opt_in: z.boolean().optional(),
        message_email_opt_in: z.boolean().optional(),
        turn_email_opt_in: z.boolean().optional(),
        gameplay_notify_opt_in: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const patch: {
      marketing_opt_in?: boolean;
      community_updates_opt_in?: boolean;
      play_email_opt_in?: boolean;
      answer_email_opt_in?: boolean;
      message_email_opt_in?: boolean;
      turn_email_opt_in?: boolean;
      gameplay_notify_opt_in?: boolean;
      email_choice_at?: string;
    } = {};
    if (typeof data.marketing_opt_in === "boolean") {
      patch.marketing_opt_in = data.marketing_opt_in;
      patch.email_choice_at = new Date().toISOString();
    }
    if (typeof data.community_updates_opt_in === "boolean") patch.community_updates_opt_in = data.community_updates_opt_in;
    if (typeof data.play_email_opt_in === "boolean") patch.play_email_opt_in = data.play_email_opt_in;
    if (typeof data.answer_email_opt_in === "boolean") patch.answer_email_opt_in = data.answer_email_opt_in;
    if (typeof data.message_email_opt_in === "boolean") patch.message_email_opt_in = data.message_email_opt_in;
    if (typeof data.turn_email_opt_in === "boolean") patch.turn_email_opt_in = data.turn_email_opt_in;
    if (typeof data.gameplay_notify_opt_in === "boolean") patch.gameplay_notify_opt_in = data.gameplay_notify_opt_in;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await context.supabase.from("profiles").update(patch).eq("id", context.userId);
    if (error) throw new Error(error.message);
    const address = context.claims.email as string | undefined;
    if (address && (patch.play_email_opt_in || patch.answer_email_opt_in || patch.message_email_opt_in || patch.turn_email_opt_in)) {
      const [{ allowEmailAgain }, { afterAnswer }] = await Promise.all([import("./email.server"), import("./after-answer.server")]);
      afterAnswer("email choice", allowEmailAgain(address));
    }
    return { ok: true };
  });

export const updateMyAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        avatar: AvatarSchema.nullable().optional(),
        avatar_url: z.string().url().max(1024).nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await checkAvatar(data.avatar);
    const patch: { avatar?: string | null; avatar_url?: string | null } = {};
    if ("avatar" in data) patch.avatar = data.avatar ?? null;
    if ("avatar_url" in data) patch.avatar_url = data.avatar_url ?? null;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await context.supabase.from("profiles").update(patch).eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const isUsernameAvailable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ username: UsernameSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("profiles")
      .select("id")
      .eq("username", data.username)
      .neq("id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { available: !row };
  });
