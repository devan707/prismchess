import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** What goes along by itself is only for finding out what happened, so a very big one is left out. */
const MOST = 300_000;

/** A wish the Wizard couldn't make, or something that's wrong with a piece. It joins the requests, with
 *  what was on the screen, and is answered there like the rest. */
export const sendToMaker = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ kind: z.enum(["wish", "bug"]), text: z.string().trim().min(1).max(1200), details: z.unknown() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    if (context.claims?.is_anonymous) throw new Error("Sign in first, so that we can answer.");
    const { withinLimit } = await import("./rate-limit.server");
    if (!(await withinLimit(`to-maker:${context.userId}`, 20, 86_400))) throw new Error("That's a lot for one day. Try again tomorrow.");
    const stored = JSON.stringify(data.details ?? null).length < MOST ? (data.details ?? null) : null;
    const { data: row, error } = await context.supabase.from("piece_ability_requests").insert({
      piece_id: null, author_id: context.userId, request_text: data.text, kind: data.kind,
      details: stored,
    } as never).select("id").single();
    if (error) throw new Error("Couldn't send that. Please try again.");
    // Bugs still go to a person. A wish waits for the Blacksmith, unless the piece that came with it can't be read.
    const { makerNotice } = await import("./wish-sent");
    const notice = makerNotice(data.kind, data.text, stored);
    if (notice) try {
      const { notifyAdmins } = await import("./notify-admins.server");
      await notifyAdmins({ kind: "ability_request", title: notice.title, body: notice.body, link: "/admin/reports?tab=abilities", about: row.id });
      if (data.kind === "wish") {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("piece_ability_requests").update({ list_unclear: true } as never).eq("id", row.id);
      }
    } catch (e) {
      console.warn("[to-maker] admin notice failed:", (e as Error).message);
    }
    return { ok: true };
  });
