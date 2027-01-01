// Server-only. Games from elsewhere: who opened one from here, and the special for their makers.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Special } from "@/lib/showcase";

/** How many people opened each of these from Prism Chess. Its maker isn't in there. */
export async function opensOf(topicIds: string[]): Promise<Map<string, number>> {
  return new Map(await Promise.all(topicIds.map(async (id): Promise<[string, number]> =>
    [id, (await db.from("outside_opens").select("who", { count: "exact", head: true }).eq("topic_id", id).eq("opened", true)).count ?? 0])));
}

export async function readSpecial(): Promise<Special | null> {
  const { data } = await db.from("showcase_special").select("starts_at, ends_at").maybeSingle();
  return data;
}
