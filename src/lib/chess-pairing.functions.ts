import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { designKey } from "@/game/design-key";
import { isStandardChess } from "@/game/standard";
import type { Design } from "@/game/types";
import { parseTimeControl } from "@/lib/chess-setup";

/** Open games of this very game that a player could sit down at, at any speed
 *  and color or only the ones asked for. Newest first, because that host is the
 *  most likely to still be there. */
export const findOpenGames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        design: z.object({ rows: z.number(), cols: z.number(), placements: z.array(z.unknown()).max(400) }).passthrough(),
        name: z.string().min(1).max(80),
        timeControl: z.string().max(12).refine((v) => parseTimeControl(v) !== null, { message: "Invalid time control" }).optional(),
        color: z.enum(["w", "b", "random"]).default("random"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const design = data.design as unknown as Design;
    const chess = isStandardChess(design);
    let q = context.supabase
      .from("matches")
      .select("id, host_id, host_color, time_control, design")
      .eq("status", "open")
      .eq("visibility", "public")
      .gt("expires_at", new Date().toISOString());
    if (data.timeControl) q = q.eq("time_control", data.timeControl);
    // The name only narrows the list. The board decides.
    if (!chess) q = q.eq("design_name", data.name);
    // The host keeps their color, so this player gets the other one.
    const hostColor = data.color === "random" ? null : data.color === "w" ? "b" : "w";
    if (hostColor) q = q.or(`host_color.eq.${hostColor},host_id.eq.${context.userId}`);
    const { data: rows, error } = await q.order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error(error.message);
    const key = chess ? null : designKey(design);
    const same = (rows ?? []).filter((r) => {
      const d = r.design as unknown as Design;
      return chess ? isStandardChess(d) : designKey(d) === key;
    });
    const mine = same.find(
      (r) => r.host_id === context.userId && (data.color === "random" || r.host_color === data.color),
    );
    const open = same.filter((r) => r.host_id !== context.userId).slice(0, 5);
    const names = new Map<string, string>();
    if (open.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, username, display_name").in("id", open.map((r) => r.host_id));
      for (const p of profs ?? []) names.set(p.id, p.display_name || p.username);
    }
    return {
      /** A game this player already posted with these choices. */
      mine: mine?.id ?? null,
      open: open.map((r) => ({
        id: r.id,
        host: names.get(r.host_id) ?? null,
        host_color: r.host_color as "w" | "b",
        time_control: r.time_control,
      })),
    };
  });
