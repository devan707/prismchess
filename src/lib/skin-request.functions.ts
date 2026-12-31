import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A player asks for a board, chess set or other look. It joins the piece
 *  requests, without a piece, so staff answer both in one place. */
export const requestSkin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: z.string().trim().min(3).max(800) }).parse(i))
  .handler(async ({ data, context }) => {
    if (context.claims?.is_anonymous) throw new Error("Sign in to request a skin.");
    const { withinLimit } = await import("./rate-limit.server");
    if (!(await withinLimit(`skin-request:${context.userId}`, 30, 86400))) {
      throw new Error("That's a lot of requests for one day. Try again tomorrow.");
    }
    const { data: row, error } = await context.supabase
      .from("piece_ability_requests")
      .insert({ piece_id: null, author_id: context.userId, request_text: data.text })
      .select("id")
      .single();
    if (error) throw new Error("Couldn't send that. Please try again.");
    // The request is saved. A failed notice must never look like a lost request.
    try {
      const { notifyAdmins } = await import("./notify-admins.server");
      await notifyAdmins({
        kind: "ability_request",
        title: "New skin request",
        body: data.text,
        link: "/admin/reports?tab=abilities",
        about: row.id,
      });
    } catch (e) {
      console.warn("[skin-request] admin notice failed:", (e as Error).message);
    }
    return { ok: true };
  });
