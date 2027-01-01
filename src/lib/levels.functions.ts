import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BadgeCount } from "@/lib/badges";

/** What to tell the player now. The database hands each thing out once. */
export interface News {
  points: number;
  level: number;
  /** Where they stood when they were last told. */
  from_level: number;
  /** Points from what they did themselves since then. */
  gained: number;
  badges: string[];
}

/** Null for a guest, who has no level. */
export const checkIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ set: z.string().regex(/^[\w-]{1,60}$/).optional() }).parse(i))
  .handler(async ({ data, context }): Promise<News | null> => {
    const [{ SETS, findSet }, { supabaseAdmin }] = await Promise.all([import("@/looks/catalog"), import("@/integrations/supabase/client.server")]);
    const { checkSoloGames } = await import("@/lib/solo-check.server");
    await checkSoloGames(context.userId).catch((e) => console.warn("[solo] not checked:", (e as Error).message));
    const { data: news, error } = await supabaseAdmin.rpc("check_in", {
      _user: context.userId, _all_sets: SETS.length, ...(data.set && findSet(data.set) ? { _set: data.set } : {}),
    });
    if (error) throw new Error(error.message);
    return news as unknown as News | null;
  });

export interface Standing {
  /** Badge ids, oldest first. */
  badges: string[];
  featured: string | null;
  counts: Record<BadgeCount, number>;
  points: number;
  level: number;
}

/** The player's own badges, and how far along they are with the rest. */
export const getStanding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Standing> => {
    const { badgesByPlayer } = await import("@/lib/badges.functions");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [badges, counts, at] = await Promise.all([
      badgesByPlayer(context.supabase, [context.userId]),
      supabaseAdmin.rpc("badge_counts", { _user: context.userId }),
      supabaseAdmin.from("player_levels").select("points, level").eq("user_id", context.userId).maybeSingle(),
    ]);
    if (counts.error) throw new Error(counts.error.message);
    return { badges: badges[context.userId]?.badges ?? [], featured: badges[context.userId]?.featured ?? null, counts: counts.data as Record<BadgeCount, number>, points: at.data?.points ?? 0, level: at.data?.level ?? 1 };
  });

/** Staff thank a player for a bug we fixed. The only badge given by hand. */
export const giveBugBadge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ playerId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { isModerator } = await import("./art.server");
    if (!(await isModerator(context.userId))) throw new Error("Only staff can do that.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { error } = await db.from("player_badges").insert({ user_id: data.playerId, badge: "found-a-bug", gift: null });
    if (error?.code === "23505") return { ok: true };
    if (error) throw new Error(error.message);
    await db.from("notifications").insert({
      user_id: data.playerId, kind: "new_badge", title: "New badge: Bug found", body: "You found a bug and we fixed it. Thank you.", link: "/badges",
    });
    return { ok: true };
  });
