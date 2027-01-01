import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { outsideKey, outsideLink } from "@/lib/outside-link";
import type { Score } from "@/lib/rating";
import { SPECIAL_DAYS, type Special } from "@/lib/showcase";

const Id = z.string().uuid();
const DAY = 86_400_000;

/** Somebody opened a game on its own site, or tried its demo here. Counted once for each of them, and
 *  not for its maker. A player can rate it from then on. */
export const noteOutside = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ topicId: Id, how: z.enum(["opened", "tried"]) }).parse(i))
  .handler(async ({ data }): Promise<{ ok: true }> => {
    const [{ playerHere }, { visitorMark, withinVisitorLimit }, { supabaseAdmin: db }] = await Promise.all([import("./feed.server"), import("./rate-limit.server"), import("@/integrations/supabase/client.server")]);
    const me = await playerHere();
    if (!(await withinVisitorLimit("outside", 120, 3600))) return { ok: true };
    const { data: t } = await db.from("forum_topics").select("author_id, stage, is_hidden").eq("id", data.topicId).maybeSingle();
    if (!t || t.is_hidden || t.author_id === me?.id || (t.stage !== "elsewhere" && t.stage !== "idea")) return { ok: true };
    const { error } = await db.from("outside_opens").upsert({ topic_id: data.topicId, who: me?.id ?? `v:${visitorMark()}`, user_id: me?.id ?? null, ...(data.how === "opened" ? { opened: true } : { tried: true }) }, { onConflict: "topic_id,who" });
    if (error) throw new Error("That didn't work. Try again.");
    return { ok: true };
  });

/** My rating for a game from elsewhere, once per post. Rating again changes it. The database says who may. */
export const rateOutside = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ topicId: Id, prisms: z.number().int().min(1).max(5) }).parse(i))
  .handler(async ({ data: { topicId, prisms }, context: { supabase, userId } }): Promise<Score> => {
    const again = () => supabase.from("game_ratings").update({ prisms }).eq("topic_id", topicId).eq("user_id", userId).select("id");
    const say = (e: { code?: string; message: string }) => new Error(e.code === "42501" ? "Your account can't do that right now." : e.message);
    const changed = await again();
    if (changed.error) throw say(changed.error);
    if (!changed.data.length) {
      const { error } = await supabase.from("game_ratings").insert({ topic_id: topicId, user_id: userId, prisms });
      if (error?.code === "23505") await again();
      else if (error) throw say(error);
    }
    const { data } = await supabase.from("forum_topics").select("rating_count, rating_sum").eq("id", topicId).maybeSingle();
    return { count: data?.rating_count ?? 0, sum: data?.rating_sum ?? 0 };
  });

/** The post I already have for this game, so its link, likes and comments stay in one place. */
export const myOutsidePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ url: z.string().max(500) }).parse(i))
  .handler(async ({ data, context }): Promise<{ id: string; title: string } | null> => {
    const link = outsideLink(data.url);
    if (!link) return null;
    const { data: post } = await context.supabase.from("forum_topics").select("id, title").eq("author_id", context.userId).eq("outside_key", outsideKey(link.url)).order("created_at").limit(1).maybeSingle();
    return post;
  });

/** What the invitations in the feed go by: when I last started a post, and whether I ever used Showcase. */
export const myPosting = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context: { supabase, userId } }): Promise<{ lastPost: string | null; showed: boolean }> => {
    const mine = () => supabase.from("forum_topics").select("created_at").eq("author_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const [last, showed] = await Promise.all([mine(), supabase.from("forum_topics").select("id").eq("author_id", userId).not("stage", "is", null).limit(1)]);
    return { lastPost: last.data?.created_at ?? null, showed: !!showed.data?.length };
  });

/** Founding makers, for the form and the card that invites. Null before it starts. */
export const showcaseSpecial = createServerFn({ method: "GET" }).handler(async (): Promise<Special | null> => (await import("./outside.server")).readSpecial());

/** Staff start the 60 days when they announce it, add 30 days, or end it. What got in meanwhile stays in. */
export const setSpecial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ to: z.enum(["start", "extend", "end"]) }).parse(i))
  .handler(async ({ data: { to }, context }): Promise<Special> => {
    const { data: staff } = await context.supabase.rpc("current_user_is_staff");
    if (!staff) throw new Error("This is for staff.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const was = await (await import("./outside.server")).readSpecial();
    const now = new Date(), on = !!was && Date.parse(was.ends_at) > now.getTime();
    if (to !== "start" && !on) throw new Error("It isn't running.");
    if (to === "start" && on) return was;
    const special: Special = {
      starts_at: was?.starts_at ?? now.toISOString(),
      ends_at: to === "end" ? now.toISOString() : new Date(to === "extend" ? Date.parse(was!.ends_at) + 30 * DAY : now.getTime() + SPECIAL_DAYS * DAY).toISOString(),
    };
    const { error } = await db.from("showcase_special").upsert({ id: true, ...special });
    if (error) throw new Error("Couldn't save that. Try again.");
    await context.supabase.rpc("log_admin_action", { _action: `showcase_special.${to}`, _target_type: "showcase", _target_id: null as never, _details: special as never });
    return special;
  });
