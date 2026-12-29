// Server-only. What the AI in the piece maker may be asked for, by every player together.
// Shards are what a player notices. This is the backstop behind them: it's all paid from one
// balance that the live game runs on too, so when in doubt the answer is no.

/** Asks a day. All of them together can't cost more in a day than the community chest gets in a week. */
export const MAKER_LIMITS = { wizard: 1000, drawing: 400 } as const;
/** Asks in any 30 days. New accounts and raid packs get their shards even when the community chest is empty, so this is where it ends. */
export const MAKER_MONTH = { wizard: 6000, drawing: 3000 } as const;
/** Asks a day from one account. Shards that go back don't slow anybody down, and one player can't use
 *  up everybody's day. It's more than a chest full of won shards pays for. */
export const MAKER_PLAYER = { wizard: 200, drawing: 90 } as const;

export async function playerMay(user: string, what: keyof typeof MAKER_PLAYER): Promise<boolean> {
  const { withinLimit } = await import("@/lib/rate-limit.server");
  return withinLimit(`maker:${what}:${user}`, MAKER_PLAYER[what], 86_400);
}

/** Counts one ask. Anything but "ok" means don't make it: the limit is reached, or it couldn't be counted. */
export async function takeMakerAi(what: keyof typeof MAKER_LIMITS): Promise<"ok" | "day" | "unknown"> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("take_ai_use" as never, { _what: what, _day_max: MAKER_LIMITS[what], _month_max: MAKER_MONTH[what] } as never);
    const said = data as unknown;
    // The 30 days move along, so when they're full it opens a little again tomorrow, like a full day does.
    return error ? "unknown" : said === "ok" ? "ok" : said === "day" || said === "month" ? "day" : "unknown";
  } catch {
    return "unknown";
  }
}
