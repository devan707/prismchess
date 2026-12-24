import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isStandardChess } from "@/game/standard";
import type { Design } from "@/game/types";
import { parseTimeControl } from "@/lib/chess-setup";

/** Open games of normal chess at this speed that this player could sit down at.
 *  Newest first, because that host is the most likely to still be there. */
export const findOpenChess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        timeControl: z.string().max(12).refine((v) => parseTimeControl(v) !== null, { message: "Invalid time control" }),
        color: z.enum(["w", "b", "random"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("matches")
      .select("id, host_id, host_color, design")
      .eq("status", "open")
      .eq("visibility", "public")
      .eq("time_control", data.timeControl)
      .gt("expires_at", new Date().toISOString());
    // The host keeps their color, so this player gets the other one.
    const hostColor = data.color === "random" ? null : data.color === "w" ? "b" : "w";
    if (hostColor) q = q.or(`host_color.eq.${hostColor},host_id.eq.${context.userId}`);
    const { data: rows, error } = await q.order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error(error.message);
    const chess = (rows ?? []).filter((r) => isStandardChess(r.design as unknown as Design));
    const mine = chess.find(
      (r) => r.host_id === context.userId && (data.color === "random" || r.host_color === data.color),
    );
    return {
      /** A game this player already posted with these choices. */
      mine: mine?.id ?? null,
      open: chess.filter((r) => r.host_id !== context.userId).map((r) => r.id).slice(0, 5),
    };
  });
