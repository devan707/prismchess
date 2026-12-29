// Server-only. What the AI in the piece maker may be asked for, by every player together.
// It's paid from one balance that the live game runs on too, so when in doubt the answer is no.

/** Asks a day, and in any 30 days. A drawing is two pictures. */
export const MAKER_LIMITS = {
  wizard: { day: 200, month: null },
  drawing: { day: 15, month: 100 },
} as const;

/** Counts one ask. Anything but "ok" means don't make it: a limit is reached, or it couldn't be counted. */
export async function takeMakerAi(what: keyof typeof MAKER_LIMITS): Promise<"ok" | "day" | "month" | "unknown"> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { day, month } = MAKER_LIMITS[what];
    const { data, error } = await supabaseAdmin.rpc("take_ai_use" as never, { _what: what, _day_max: day, _month_max: month } as never);
    const said = data as unknown;
    return !error && (said === "ok" || said === "day" || said === "month") ? said : "unknown";
  } catch {
    return "unknown";
  }
}
