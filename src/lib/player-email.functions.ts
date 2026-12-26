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
    const { emailIsConfigured, emailLinkToken, sendEmail, APP_URL } = await import("./email.server");
    const { data: row, error } = await supabaseAdmin
      .from("email_subscribers")
      .upsert({ email: data.email }, { onConflict: "email" })
      .select("id, confirmed_at, unsubscribed_at")
      .single();
    if (error) throw new Error("Couldn't save that. Please try again.");
    if (!emailIsConfigured()) return { sent: false };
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

/** Counts a new game toward the makers of the public pieces and game in it.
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signedInUserId } = await import("./signed-in-user.server");
    const player = await signedInUserId();
    // The number on the cards.
    const { data: makers, error: counted } = await supabaseAdmin.rpc("count_play_for_makers", {
      _who: player ?? visitorMark(), _player: player, _game_id: data.gameId, _builtin_id: data.builtinId ?? null, _piece_def_ids: data.pieceDefIds,
    });
    if (counted) console.warn("[plays] not counted:", counted.message);
    if (makers?.length) {
      const { refreshMaker } = await import("./levels.server");
      for (const m of makers) {
        const { error: untold } = await supabaseAdmin.rpc("notice_plays", { _maker: m.maker, _kind: m.kind, _name: m.name, _link: m.link });
        if (untold) console.warn("[plays] notice failed:", untold.message);
        await refreshMaker(m.maker).catch((e) => console.warn("[levels] not counted:", (e as Error).message));
      }
    }
    if (data.pieceDefIds.length === 0 && !data.gameId) return { ok: true };
    const { error } = await supabaseAdmin.rpc("record_creation_plays", {
      _piece_def_ids: data.pieceDefIds,
      _game_id: data.gameId,
      _player: player,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
