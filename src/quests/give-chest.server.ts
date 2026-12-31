// Server-only. The one way a quest's chest gets onto a player's page.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { withinLimit } from "@/lib/rate-limit.server";
import { DUNGEONS } from "./frame/dungeons.js";
import { Dungeon } from "./frame/engine.js";
import { castleWon } from "./castle/check";
import { chestId, levelsOf } from "./quests";
import type { Kept } from "./quests.functions";
import type { Win } from "./wins";

export async function giveChest(supabase: SupabaseClient<Database>, userId: string, win: Win): Promise<Kept> {
  const { data: profile, error: noProfile } = await supabase.rpc("get_my_profile");
  if (noProfile) throw new Error(noProfile.message);
  if (!(profile as { onboarded?: boolean } | null)?.onboarded) throw new Error("Finish setting up your account first.");

  const badge = chestId(win.quest, win.level);
  const mine = await supabase.from("player_badges").select("badge").eq("user_id", userId).eq("badge", badge).maybeSingle();
  if (mine.error) throw new Error(mine.error.message);
  if (mine.data) return "had";

  const castle = castleWon(win), dungeon = DUNGEONS.find((d) => d.id === win.quest);
  if (castle === false || (castle === null && !dungeon) || !levelsOf(win.quest).includes(win.level)) return "refused";
  if (!(await withinLimit(`quest:${userId}`, 30, 3600))) throw new Error("Too many tries. Wait a while.");
  // Impossible used to be called Hard. A win from then can still be waiting on a device, and it's worth the Hard chest.
  const as = win.level === "hard" && levelsOf(win.quest).includes("impossible") ? ["hard", "impossible"] : [win.level];
  if (dungeon && !as.some((level) => Dungeon.check(dungeon, win.moves, level))) {
    const { wonBefore } = await import("./before/check.js");
    if (!wonBefore(win.quest, win.moves, win.level)) return "refused";
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("player_badges").insert({ user_id: userId, badge, gift: null });
  if (error && error.code !== "23505") throw new Error(error.message); // 23505: another tab was first
  return error ? "had" : "kept";
}
