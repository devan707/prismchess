import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { feedNumbers, type FeedNumbers, type Totals } from "@/lib/feed-numbers";
import { keenness } from "@/lib/home-feed";

const Item = z.object({ item: z.string().regex(/^[A-Za-z0-9:_-]{1,120}$/), seconds: z.number().int().min(0).max(60), act: z.boolean() });

/** Adds what somebody looked at to the day's totals. Who it was isn't kept. */
export const noteFeed = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ items: z.array(Item).min(1).max(40) }).parse(i))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const [{ withinVisitorLimit }, { supabaseAdmin: db }] = await Promise.all([import("./rate-limit.server"), import("@/integrations/supabase/client.server")]);
    // So one person can't push a game up by reloading all day.
    if (!(await withinVisitorLimit("feed", 60, 86_400))) return { ok: true };
    const { error } = await db.rpc("note_feed", { _rows: data.items });
    if (error) console.warn("[feed] not counted:", error.message);
    return { ok: true };
  });

/** How each card does with everyone, from the last three weeks. Only cards enough people saw. */
export const feedWorth = createServerFn({ method: "GET" }).handler(async (): Promise<Record<string, number>> => {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.rpc("feed_totals", { _from: 21, _to: 0, _least: 8 });
  if (error) return {};
  return Object.fromEntries(Object.entries(data as unknown as Totals).map(([id, t]) => [id, Math.round(keenness(t) * 100) / 100]));
});

/** For staff: this week against the week before. */
export const readFeedNumbers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ week: FeedNumbers; before: FeedNumbers }> => {
    const { data: staff } = await context.supabase.rpc("current_user_is_staff");
    if (!staff) throw new Error("This is for staff.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [week, before] = await Promise.all([db.rpc("feed_totals", { _from: 6, _to: 0 }), db.rpc("feed_totals", { _from: 13, _to: 7 })]);
    if (week.error || before.error) throw new Error("Couldn't read the numbers.");
    return { week: feedNumbers(week.data as unknown as Totals), before: feedNumbers(before.data as unknown as Totals) };
  });
