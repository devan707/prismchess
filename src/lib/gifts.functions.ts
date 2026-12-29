import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dollars, GIFT, type Giving, type Thanks, type Weekly } from "@/lib/gifts";
import type { Chest } from "@/lib/shards";

/** Where the payment page sends them back to. The name without www only leads here. */
const GIFT_SITE = "https://www.prismchess.app";
const NOBODY = { given: 0, weekly: null };
const isStaff = async (user: string) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", user).eq("role", "admin").limit(1);
  return !!data?.length;
};

/** Whether giving is open, and what this player has given. In test mode it's open to staff only. */
export const giving = createServerFn({ method: "POST" }).handler(async (): Promise<Giving> => {
  const { giftMode } = await import("@/lib/gifts.server");
  const { shards, whoAsks } = await import("@/lib/shards.server");
  const mode = giftMode();
  if (mode === "off") return { on: false, test: false, visitor: true, ...NOBODY };
  const me = await whoAsks();
  if (mode === "test" && !(me && (await isStaff(me)))) return { on: false, test: true, visitor: !me, ...NOBODY };
  const mine = me ? await shards<{ given: number; weekly: Weekly | null }>("my_giving", { _user: me, _live: mode === "live" }) : NOBODY;
  return { on: true, test: mode === "test", visitor: !me, given: Number(mine.given), weekly: mine.weekly && { cents: mine.weekly.cents, state: mine.weekly.state, next_at: mine.weekly.next_at } };
});

/** Opens the payment page for a gift. */
export const startGift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    dollars: z.number().int().min(GIFT.least).max(GIFT.most),
    often: z.enum(["once", "weekly"]),
    name: z.boolean(),
    // "I'm 18 or older, or a parent or guardian said yes."
    may: z.literal(true),
  }).parse(i))
  .handler(async ({ data, context }): Promise<{ to: string } | { error: string }> => {
    if (context.claims.is_anonymous) return { error: "Giving needs a free account." };
    const { giftMode, startCheckout } = await import("@/lib/gifts.server");
    const { shards } = await import("@/lib/shards.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    const mode = giftMode(), user = context.userId;
    if (mode === "off" || (mode === "test" && !(await isStaff(user)))) return { error: "Giving isn't open yet." };
    if (!(await withinLimit(`gift:start:${user}`, 20, 3600))) return { error: "That's a lot of tries. Wait an hour, then try again." };
    if (data.often === "weekly") {
      const { weekly } = await shards<{ weekly: Weekly | null }>("my_giving", { _user: user, _live: mode === "live" });
      if (weekly) return { error: `You already give ${dollars(weekly.cents)} every week. Stop that one first to change it.` };
    }
    try {
      const email = typeof context.claims.email === "string" ? context.claims.email : undefined;
      return { to: await startCheckout({ id: crypto.randomUUID(), user, email, dollars: data.dollars, often: data.often, name: data.name, site: process.env.GIFT_SITE_URL ?? GIFT_SITE }) };
    } catch (e) {
      console.error("[gifts] no payment page:", (e as Error).message);
      return { error: "The payment page didn't open, and nothing was charged. Try again in a moment." };
    }
  });

/** The gift they just made. Null until the payment service has told us about it. */
export const giftThanks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<Thanks | null> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: found, error } = await db.from("gifts" as never).select("cents, weekly, shards, bonus, shared, starts").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Couldn't look it up.");
    const g = found as { cents: number; weekly: string | null; shards: number; bonus: number; shared: number | null; starts: boolean } | null;
    if (!g) return null;
    // This page says it, so the chest needn't say it again.
    await db.from("shard_packs" as never).update({ told: true } as never).eq("user_id", context.userId).eq("what", `gift:${data.id}`);
    const { shards } = await import("@/lib/shards.server");
    const { given } = await shards<{ given: number }>("my_giving", { _user: context.userId, _live: true });
    const { chestFor } = await import("@/lib/gifts");
    const now = chestFor(Number(given) / 100), before = chestFor((Number(given) - g.cents) / 100);
    return { cents: g.cents, weekly: !!g.weekly, shards: g.shards, bonus: g.bonus, chose: g.shared !== null, chest: now.id, holds: now.holds, grew: now.holds > before.holds };
  });

/** "Keep my bonus" or "Give it to everybody". */
export const chooseBonus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), all: z.boolean() }).parse(i))
  .handler(async ({ data, context }): Promise<Chest & { put: number }> => {
    const { shards } = await import("@/lib/shards.server");
    return shards("choose_bonus", { _user: context.userId, _gift: data.id, _all: data.all });
  });

/** Puts some of their extra shards into the community chest. It costs no money and can't be undone. */
export const putInCommunityChest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ shards: z.number().int().min(1).max(1_000_000) }).parse(i))
  .handler(async ({ data, context }): Promise<(Chest & { put: number }) | null> => {
    if (context.claims.is_anonymous) return null;
    const { shards } = await import("@/lib/shards.server");
    return shards("put_in_community_chest", { _user: context.userId, _shards: data.shards });
  });

/** Stops the weekly gift now. What it brought stays. */
export const stopGiving = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const { giftMode, stopWeekly } = await import("@/lib/gifts.server");
    const { shards } = await import("@/lib/shards.server");
    const mode = giftMode();
    if (mode === "off") return { ok: false };
    const { weekly } = await shards<{ weekly: (Weekly & { id: string }) | null }>("my_giving", { _user: context.userId, _live: mode === "live" });
    if (weekly) await stopWeekly(weekly.id);
    return { ok: true };
  });

