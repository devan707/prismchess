import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Adds someone without an account to the email list. It only counts once they
 *  press the button in the email we send them. Until the game can send email the
 *  address is kept, and `sent` is false. */
export const joinEmailList = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        email: z.string().trim().toLowerCase().email("That email doesn't look right.").max(254),
        age_confirmed: z.literal(true),
        /** Hidden field that only form-filling bots fill in. */
        website: z.string().max(200).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    if (data.website) return { sent: true };
    const { withinLimit, withinVisitorLimit } = await import("./rate-limit.server");
    if (
      !(await withinVisitorLimit("join-list", 5, 3600)) ||
      // Nobody can use the form to flood someone else's inbox.
      !(await withinLimit(`join-list:${data.email}`, 2, 86400)) ||
      !(await withinLimit("join-list:all", 200, 86400))
    ) {
      throw new Error("Please try again later.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { newsEmailIsConfigured, emailLinkToken, sendEmail, APP_URL } = await import("./email.server");
    const { data: row, error } = await supabaseAdmin
      .from("email_subscribers")
      .upsert({ email: data.email }, { onConflict: "email" })
      .select("id, confirmed_at, unsubscribed_at")
      .single();
    if (error) throw new Error("Couldn't save that. Please try again.");
    if (!newsEmailIsConfigured()) return { sent: false };
    // Already on the list: say the same thing, so the form can't be used to look people up.
    if (row.confirmed_at && !row.unsubscribed_at) return { sent: true };
    try {
      await sendEmail({
        to: data.email,
        subject: "Confirm your email for Prism Chess",
        text:
          "Someone asked for Prism Chess updates at this address.\n\n" +
          `If it was you, confirm here: ${APP_URL}/email?confirm=${emailLinkToken("confirm", row.id)}\n\n` +
          "If it wasn't, ignore this and you won't hear from us again.",
      });
    } catch (e) {
      console.warn("[email-list] confirmation failed:", (e as Error).message);
      throw new Error("Couldn't send the email. Please try again later.");
    }
    return { sent: true };
  });

export const followEmailLink = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ token: z.string().min(1).max(400) }).parse(i))
  .handler(async ({ data }) => {
    const { applyEmailLink } = await import("./email.server");
    return { action: await applyEmailLink(data.token) };
  });

/** Counts a new game, or a raid in a quest, toward its card and the makers of what's in it.
 *  Works signed out too, since most games are played that way. */
export const recordCreationPlays = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        pieceDefIds: z.array(z.string().regex(/^u:[a-z0-9]{1,20}$/)).max(40),
        gameId: z.string().uuid().nullable(),
        builtinId: z.string().regex(/^[a-z0-9-]{1,60}$/).nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    if (data.pieceDefIds.length === 0 && !data.gameId && !data.builtinId) return { ok: true };
    const { visitorMark, withinVisitorLimit } = await import("./rate-limit.server");
    if (!(await withinVisitorLimit("plays", 30, 3600))) return { ok: true };
    const { signedInUserId } = await import("./signed-in-user.server");
    const { countPlay } = await import("./count-plays.server");
    const player = await signedInUserId();
    await countPlay({ who: player ?? visitorMark(), player, gameId: data.gameId, builtinId: data.builtinId ?? null, pieceDefIds: data.pieceDefIds });
    return { ok: true };
  });
