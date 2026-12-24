import { createFileRoute } from "@tanstack/react-router";

/** Cron-invoked once a day: tells makers who asked for it that people played
 *  what they shared. Safe to call more often, because the database hands each
 *  maker out at most once a day. */
export const Route = createFileRoute("/api/public/hooks/play-notices")({
  server: {
    handlers: {
      POST: async () => {
        const { APP_URL, emailLinkToken, playerEmailIsConfigured, playerFooter, sendEmail } = await import("@/lib/email.server");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.rpc("tidy_player_email");
        // Claiming marks makers as told, so don't claim what can't be sent.
        if (!playerEmailIsConfigured()) return Response.json({ ok: true, sent: 0 });

        const { data, error } = await supabaseAdmin.rpc("claim_play_notices", { _limit: 50 });
        if (error) return Response.json({ ok: false }, { status: 500 });

        const byOwner = new Map<string, typeof data>();
        for (const row of data) byOwner.set(row.owner_id, [...(byOwner.get(row.owner_id) ?? []), row]);
        let sent = 0;
        for (const [ownerId, items] of byOwner) {
          try {
            const { data: account } = await supabaseAdmin.auth.admin.getUserById(ownerId);
            const to = account.user?.email;
            if (!to) continue;
            const lines = items.map(
              (i) => `${i.name}: ${i.new_plays} new ${i.new_plays === 1 ? "game" : "games"}\n${APP_URL}/${i.kind === "piece" ? "pieces" : "g"}/${i.slug}`,
            );
            const token = emailLinkToken("stop-plays", ownerId);
            await sendEmail({
              to,
              subject: items.length === 1 ? `Someone played ${items[0].name}` : "People played what you made",
              text: `People have been playing what you shared on Prism Chess.\n\n${lines.join("\n\n")}${playerFooter(token)}`,
              unsubscribeToken: token,
            });
            sent++;
          } catch (e) {
            console.warn("[play-notices] send failed:", (e as Error).message);
          }
        }
        return Response.json({ ok: true, sent });
      },
    },
  },
});
