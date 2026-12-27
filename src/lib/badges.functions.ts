import { createServerFn } from "@tanstack/react-start";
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

/** The badges of these players, oldest first. Nothing at all if they can't be read:
 *  a page never fails over a badge. */
export async function badgesByPlayer(supabase: any, ids: string[]): Promise<Record<string, string[] | undefined>> {
  if (!ids.length) return {};
  const { data } = await supabase.from("player_badges").select("user_id, badge").in("user_id", ids).order("earned_at");
  const all: Record<string, string[] | undefined> = {};
  for (const r of (data ?? []) as { user_id: string; badge: string }[]) (all[r.user_id] ??= []).push(r.badge);
  return all;
}

/** The level of each of these players. Left out when it can't be read, or for someone brand new. */
export async function levelsByPlayer(supabase: any, ids: string[]): Promise<Record<string, number | undefined>> {
  if (!ids.length) return {};
  const { data } = await supabase.from("player_levels").select("user_id, level").in("user_id", ids);
  return Object.fromEntries(((data ?? []) as { user_id: string; level: number }[]).map((r) => [r.user_id, r.level]));
}
