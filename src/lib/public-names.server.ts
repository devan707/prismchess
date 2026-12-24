/** Player names are hidden from signed-out visitors in the database. Pages that
 *  anyone can open still credit the maker, so the server reads just the public
 *  fields for them. Never add anything else here. */
export type PublicProfile = { id: string; username: string; display_name: string | null; avatar: string | null };

export async function publicProfiles(ids: (string | null | undefined)[]): Promise<Map<string, PublicProfile>> {
  const unique = Array.from(new Set(ids.filter((x): x is string => !!x)));
  if (unique.length === 0) return new Map();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("profiles").select("id, username, display_name, avatar").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, p as PublicProfile]));
}
