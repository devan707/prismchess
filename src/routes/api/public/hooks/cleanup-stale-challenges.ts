import { createFileRoute } from "@tanstack/react-router";

/** Cron-invoked sweep: deletes open (unjoined) challenges whose
 *  `expires_at` has passed, and closes joined games that never started.
 *  No body, no auth — `/api/public/*` is open, but it only clears rows that
 *  are already out of time, which has no leak risk. */
export const Route = createFileRoute("/api/public/hooks/cleanup-stale-challenges")({
  server: {
    handlers: {
      POST: async () => {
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
        // Joined games that nobody started: give both players a day to tap
        // Ready, then close the game so it stops sitting in their lists.
        const { data: stale, error: staleErr } = await supabaseAdmin
          .from("matches")
          .update({ status: "aborted", result_reason: "aborted", finished_at: new Date().toISOString() })
          .eq("status", "ready_check")
          .lt("updated_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
          .select("id");
        if (staleErr) {
          return Response.json({ ok: false, error: staleErr.message }, { status: 500 });
        }
        return Response.json({ ok: true, deleted: data?.length ?? 0, closed: stale?.length ?? 0 });
      },
      GET: async () =>
        Response.json({ ok: true, hint: "POST to run cleanup" }),
    },
  },
});
