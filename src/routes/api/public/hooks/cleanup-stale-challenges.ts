import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Cron-invoked sweep: deletes open (unjoined) challenges whose
 *  `expires_at` has passed, and closes joined games that never started.
 *  Only our own clock may start it: it sends a secret that nobody else has. */
export const Route = createFileRoute("/api/public/hooks/cleanup-stale-challenges")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const refused = await authenticateCronRequest(request);
        if (refused) return refused;
        // The same clock gives picture checks that failed another go. It works on after the
        // answer, and a problem there never stops the sweep below.
        const { afterAnswer } = await import("@/lib/after-answer.server");
        afterAnswer("pictures", import("@/lib/picture-review.server").then((m) => m.retryFailedChecks()));

        // The NPCs look around, or say one thing that's due. Nothing happens while they're off duty.
        afterAnswer("npcs", import("@/lib/npcs.server").then((m) => m.npcRound()));
        // New requests get their plain-words summary, so the owner's desk is ready.
        afterAnswer("desk", import("@/lib/desk.server").then((m) => m.deskRound()));
        // The Gatekeeper's round, twice a day: what's shared and has a fault, and how the new games play.
        afterAnswer("gatekeeper", import("@/lib/gatekeeper.server").then((m) => m.gateRound()));

        // A maker had a day to take a challenge. Before the sweep, so none is swept on the way.
        afterAnswer("challenges", import("@/lib/maker-challenge.server").then((m) => m.openToEveryone()));

        // Chests whose week is over fill up, and their players hear about it.
        afterAnswer("chests", import("@/lib/chest-round.server").then((m) => m.chestRound()));

        // Once a day: the emails about plays, and a look at whether everything still works.
        afterAnswer("daily check", import("@/lib/daily-check.server").then((m) => m.dailyRound()));

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("matches")
          .delete()
          .eq("status", "open")
          .lt("expires_at", new Date().toISOString())
          .select("id");
        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }
        // Someone joined, and the host never tapped Ready in time.
        let late = 0;
        try {
          late = await (await import("@/lib/ready-step.server")).closeLate();
        } catch (e) {
          return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
        }
        // The rest have no such limit: a friend's game waits as long as its link would have, and
        // one from before there was a limit gets a day. Then it stops sitting in their lists.
        const day = 24 * 60 * 60 * 1000;
        const close = (visibility: string, days: number) => supabaseAdmin
          .from("matches")
          .update({ status: "aborted", result_reason: "aborted", finished_at: new Date().toISOString() })
          .eq("status", "ready_check").eq("visibility", visibility).is("expires_at", null)
          .lt("updated_at", new Date(Date.now() - days * day).toISOString())
          .select("id");
        const swept = await Promise.all([close("public", 1), close("link", 7)]);
        const staleErr = swept.find((r) => r.error)?.error;
        if (staleErr) {
          return Response.json({ ok: false, error: staleErr.message }, { status: 500 });
        }
        return Response.json({ ok: true, deleted: data?.length ?? 0, late, closed: swept.reduce((n, r) => n + (r.data?.length ?? 0), 0) });
      },
      GET: async () =>
        Response.json({ ok: true, hint: "POST to run cleanup" }),
    },
  },
});
