// Server-only. Tells makers who asked for it that people played what they shared. The database hands
// each maker out at most once a day, so it's safe to call more often.
import { APP_URL, emailIsConfigured, sendEmail, stopLine } from "@/lib/email.server";

export async function sendPlayNotices(): Promise<number> {
  // Claiming marks makers as told, so don't claim what can't be sent.
  if (!emailIsConfigured()) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("claim_play_notices", { _limit: 50 });
  if (error) throw new Error(error.message);
  const byOwner = new Map<string, typeof data>();
  for (const row of data) byOwner.set(row.owner_id, [...(byOwner.get(row.owner_id) ?? []), row]);
  let sent = 0;
  for (const [ownerId, items] of byOwner) {
    try {
      const { data: account } = await supabaseAdmin.auth.admin.getUserById(ownerId);
      const to = account.user?.email;
      if (!to) continue;
      const lines = items.map((i) => `${i.name}: ${i.new_plays} new ${i.new_plays === 1 ? "game" : "games"}\n${APP_URL}/${i.kind === "piece" ? "pieces" : "g"}/${i.slug}`);
      await sendEmail({
        to,
        subject: items.length === 1 ? `Someone played ${items[0].name}` : "People played what you made",
        text: `People have been playing what you shared on Prism Chess.\n\n${lines.join("\n\n")}${stopLine("stop-plays", ownerId)}`,
      });
      sent++;
    } catch (e) {
      console.warn("[play-notices] send failed:", (e as Error).message);
    }
  }
  return sent;
}
