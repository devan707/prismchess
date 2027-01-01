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
import { possible, turnsIn } from "@/lib/leaders";

export async function giveChest(supabase: SupabaseClient<Database>, userId: string, win: Win): Promise<Kept> {
  const { data: profile, error: noProfile } = await supabase.rpc("get_my_profile");
  if (noProfile) throw new Error(noProfile.message);
  if (!(profile as { onboarded?: boolean } | null)?.onboarded) throw new Error("Finish setting up your account first.");

  const badge = chestId(win.quest, win.level);
  const mine = await supabase.from("player_badges").select("badge").eq("user_id", userId).eq("badge", badge).maybeSingle();
  if (mine.error) throw new Error(mine.error.message);
  // Won before: it's only worth going over when it beats the player's best, for the leaderboard.
  const turns = turnsIn(win.quest, win.moves.length), ms = possible(turns, win.ms);
  if (mine.data && !(await better(userId, win, turns, ms))) return "had";

  const castle = castleWon(win), dungeon = DUNGEONS.find((d) => d.id === win.quest);
  if (castle === false || (castle === null && !dungeon) || !levelsOf(win.quest).includes(win.level)) return mine.data ? "had" : "refused";
  if (!(await withinLimit(`quest:${userId}`, 30, 3600))) {
    if (mine.data) return "had";
    throw new Error("Too many tries. Wait a while.");
  }
  // Impossible used to be called Hard. A win from then can still be waiting on a device, and it's worth the Hard chest.
  const as = win.level === "hard" && levelsOf(win.quest).includes("impossible") ? ["hard", "impossible"] : [win.level];
  let byOldRules = false;
  if (dungeon && !as.some((level) => Dungeon.check(dungeon, win.moves, level))) {
    const { wonBefore } = await import("./before/check.js");
    if (mine.data || !wonBefore(win.quest, win.moves, win.level)) return mine.data ? "had" : "refused";
    byOldRules = true;
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // An older, easier level would be unfair to compare. A best that isn't kept never costs anybody their chest.
  if (!byOldRules) {
    const { error: unkept } = await supabaseAdmin.rpc("keep_best", { _user: userId, _quest: win.quest, _level: win.level, _turns: turns, _ms: ms as number });
    if (unkept) console.warn("[leaders] not kept:", unkept.message);
  }
  if (mine.data) return "had";
  const { error } = await supabaseAdmin.from("player_badges").insert({ user_id: userId, badge, gift: null });
  if (error && error.code !== "23505") throw new Error(error.message); // 23505: another tab was first
  return error ? "had" : "kept";
}

/** Fewer turns or less time than the best the server has checked. */
async function better(userId: string, win: Win, turns: number, ms: number | null): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("quest_records").select("sure_turns, sure_ms").eq("user_id", userId).eq("quest", win.quest).eq("level", win.level).maybeSingle();
  if (error) { console.warn("[leaders] not compared:", error.message); return false; }
  return turns < (data?.sure_turns ?? Infinity) || (ms !== null && ms < (data?.sure_ms ?? Infinity));
}
