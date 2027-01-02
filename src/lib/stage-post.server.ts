import type { Level } from "@/quests/quests";
/** Only the best scores checked by the game referee, never device-submitted records. */
export async function readStageBest(user: string, stage: { quest: string; level: Level }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("quest_records")
    .select("sure_turns, sure_ms")
    .eq("user_id", user)
    .eq("quest", stage.quest)
    .eq("level", stage.level)
    .maybeSingle();
  if (error) throw new Error("Couldn't load your saved record. Try again.");
  return { turns: data?.sure_turns ?? null, ms: data?.sure_ms ?? null };
}
