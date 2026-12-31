// Server-only. The maker had a day to take a challenge. Now anyone can.
import { FOR_THE_MAKER_MS } from "@/lib/maker-challenge";
import { DAILY_INVITE_MS } from "@/lib/invite-time";

export async function openToEveryone(): Promise<number> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: waiting } = await db.from("matches").select("id").eq("status", "open").eq("visibility", "link").eq("time_control", "3day")
    .lt("created_at", new Date(Date.now() - FOR_THE_MAKER_MS).toISOString()).limit(200);
  if (!waiting?.length) return 0;
  // Only challenges. A friend's link stays between friends.
  const { data: asked, error } = await db.from("match_events").select("match_id").in("match_id", waiting.map((m) => m.id)).eq("kind", "system").eq("payload->>what", "challenge");
  if (error || !asked?.length) return 0;
  const now = Date.now();
  const { data: open } = await db.from("matches")
    .update({ visibility: "public", expires_at: new Date(now + DAILY_INVITE_MS).toISOString(), created_at: new Date(now).toISOString() } as never)
    .in("id", asked.map((a) => a.match_id)).eq("status", "open").eq("visibility", "link").select("id");
  return open?.length ?? 0;
}
