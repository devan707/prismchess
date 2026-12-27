import { supabase } from "@/integrations/supabase/client";
import { keepChest, type Kept } from "./quests.functions";
import { dropWaitingWin, type Win } from "./wins";

/** Whether chests can go onto a page now: signed in, with a player name. */
export async function standing(): Promise<"visitor" | "halfway" | "ready"> {
  // The session on this device, so a lost connection doesn't make a player look like a visitor.
  const { data: here } = await supabase.auth.getSession();
  if (!here.session || here.session.user.is_anonymous) return "visitor";
  const { data, error } = await supabase.rpc("get_my_profile");
  if (error) throw new Error(error.message);
  return (data as { onboarded?: boolean } | null)?.onboarded ? "ready" : "halfway";
}

const going = new Map<string, Promise<Kept>>();

/** Hands a win to the server, once, however many places ask. It stays on the device if that fails. */
export function keepWin(win: Win): Promise<Kept> {
  const key = `${win.quest}:${win.level}:${win.moves.length}`;
  const now = going.get(key) ?? (async () => {
    try {
      const { result } = await keepChest({ data: win });
      dropWaitingWin(win);
      return result;
    } finally {
      going.delete(key);
    }
  })();
  going.set(key, now);
  return now;
}

/** The badge ids of whoever is signed in. */
export async function myBadges(): Promise<string[]> {
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.is_anonymous) return [];
  const { data: rows } = await supabase.from("player_badges").select("badge").eq("user_id", data.session.user.id);
  return (rows ?? []).map((r) => r.badge);
}
