// Server-only. What the AI in the piece maker may be asked for, by every player together.
// Shards are what a player notices. This is the backstop behind them: it's all paid from one
// balance that the live game runs on too, so when in doubt the answer is no.

/** Asks a day. All of them together can't cost more in a day than the community chest gets in a week. */
export const MAKER_LIMITS = { wizard: 1000, drawing: 80 } as const;

/** Counts one ask. Anything but "ok" means don't make it: the limit is reached, or it couldn't be counted. */
export async function takeMakerAi(what: keyof typeof MAKER_LIMITS): Promise<"ok" | "day" | "unknown"> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("take_ai_use" as never, { _what: what, _day_max: MAKER_LIMITS[what], _month_max: null } as never);
    const said = data as unknown;
    return !error && (said === "ok" || said === "day") ? said : "unknown";
  } catch {
    return "unknown";
  }
}
