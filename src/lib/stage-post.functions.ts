import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LEVELS } from "@/quests/quests";
import { DARK_PRISM_CATEGORY } from "./updates";
import { stageWords } from "./stage-post";

const Stage = z.object({ quest: z.string().max(60), level: z.enum(LEVELS) });
export const stageToShare = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Stage.parse(i))
  .handler(async ({ data, context }) => {
    const { readStageBest } = await import("./stage-post.server");
    return stageWords(data.quest, data.level, await readStageBest(context.userId, data));
  });
export const postStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Stage.extend({ words: z.string().trim().max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    const { readStageBest } = await import("./stage-post.server");
    const { title, result, marker } = stageWords(
      data.quest,
      data.level,
      await readStageBest(context.userId, data),
    );
    // Reusing today's post keeps repeat wins from filling the feed. No automatic posts.
    const today = new Date().toISOString().slice(0, 10);
    const { data: old, error: missing } = await context.supabase
      .from("forum_topics")
      .select("id")
      .eq("author_id", context.userId)
      .eq("category", DARK_PRISM_CATEGORY)
      .eq("title", title)
      .gte("created_at", `${today}T00:00:00Z`)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (missing) throw new Error("Couldn't check your earlier post. Try again.");
    if (old) return { id: old.id, existing: true };
    const { data: post, error } = await context.supabase
      .from("forum_topics")
      .insert({
        author_id: context.userId,
        title,
        body: `${result}\n\n${data.words}\n\n${marker}`,
        category: DARK_PRISM_CATEGORY,
      })
      .select("id")
      .single();
    if (error) throw new Error("Couldn't post your record. Try again.");
    return { id: post.id, existing: false };
  });
