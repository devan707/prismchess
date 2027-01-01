// Server-only. What counts as popular is decided in the database, in popular_games and popular_pieces.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LEAST_POPULAR } from "@/lib/popular";

/** The most popular first. Empty when there are too few. */
export async function popularIds(of: "games" | "pieces"): Promise<string[]> {
  const { data, error } = await (supabaseAdmin as unknown as SupabaseClient).rpc(`popular_${of}`, { _most: 10 });
  // A page without Popular is better than no page.
  if (error) { console.warn("[popular]", error.message); return []; }
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  return ids.length < LEAST_POPULAR ? [] : ids;
}
