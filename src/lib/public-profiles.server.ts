import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar: string | null;
}

/** Names to show next to public games, pieces and comments, for signed-out
 *  visitors too. Only players who finished setup, and so picked their name,
 *  are included. Everyone else shows as unnamed. */
export async function publicProfiles(ids: Array<string | null | undefined>): Promise<Map<string, PublicProfile>> {
  const wanted = Array.from(new Set(ids.filter((id): id is string => !!id)));
  if (wanted.length === 0) return new Map();
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id, username, display_name, avatar")
    .in("id", wanted)
    .eq("onboarded", true);
  return new Map((data ?? []).map((p) => [p.id, p]));
}
