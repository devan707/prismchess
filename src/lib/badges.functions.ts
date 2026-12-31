import { createServerFn } from "@tanstack/react-start";
import { FORMER } from "@/lib/former";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Keeps one badge of a gift for good. `badge` is the one this player has from that gift now:
 *  the earlier pick if there was one, and null when the badge isn't being given out. A game
 *  against the computer ends on the player's device, so this takes their word for having
 *  finished it. The database checks everything else. */
export const claimBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ badge: z.string().min(1).max(60) }).parse(i))
  .handler(async ({ data, context }): Promise<{ badge: string | null }> => {
    const { data: held, error } = await context.supabase.rpc("claim_badge", { _badge: data.badge });
    if (error) throw new Error(error.message);
    return { badge: held ?? null };
  });

/** Shows one of the player's own badges first beside their name. Null shows none first. */
export const featureBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ badge: z.string().min(1).max(60).nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { error } = await context.supabase.rpc("feature_badge", { _badge: data.badge as string });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface TheirBadges {
  /** Badge ids, oldest first. */
  badges: string[];
  /** The one they picked to show first. */
  featured: string | null;
}

/** The badges of these players. Nothing at all if they can't be read: a page never fails over a badge. */
export async function badgesByPlayer(supabase: any, ids: string[]): Promise<Record<string, TheirBadges | undefined>> {
  if (!ids.length) return {};
  const { data } = await supabase.from("player_badges").select("user_id, badge, featured").in("user_id", ids).order("earned_at");
  const all: Record<string, TheirBadges | undefined> = {};
  for (const r of (data ?? []) as { user_id: string; badge: string; featured: boolean }[]) {
    const theirs = (all[r.user_id] ??= { badges: [], featured: null });
    theirs.badges.push(r.badge);
    if (r.featured) theirs.featured = r.badge;
  }
  return all;
}

/** The level of each of these players. Left out when it can't be read, or for someone brand new. */
export async function levelsByPlayer(supabase: any, ids: string[]): Promise<Record<string, number | undefined>> {
  if (!ids.length) return {};
  const { data } = await supabase.from("player_levels").select("user_id, level").in("user_id", ids);
  // Someone who left has none, not the first one.
  return Object.fromEntries([[FORMER, 0], ...((data ?? []) as { user_id: string; level: number }[]).map((r) => [r.user_id, r.level] as const)]);
}
