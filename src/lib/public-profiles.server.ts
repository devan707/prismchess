import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar: string | null;
}

/** Names to show next to public games, pieces and comments, for signed-out
 *  visitors too. Only names the player picked, or that the game made up for a
 *  guest or a new player, are included. Everyone else shows as unnamed. */
export async function publicProfiles(ids: Array<string | null | undefined>): Promise<Map<string, PublicProfile>> {
  const wanted = Array.from(new Set(ids.filter((id): id is string => !!id)));
  if (wanted.length === 0) return new Map();
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id, username, display_name, avatar, onboarded")
    .in("id", wanted);
  const shown = (data ?? []).filter((p) => p.onboarded || /^(guest|player)_[0-9a-f]{10}$/.test(p.username));
  return new Map(shown.map(({ onboarded: _done, ...p }) => [p.id, p]));
}
