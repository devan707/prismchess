// Server-only. Giving up an online game, by the button or by leaving for good.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

interface Running { id: string; host_id: string; guest_id: string | null; host_color: string; design_name: string }

/** `userId` has to be one of the two. The other one wins and hears about it. */
export async function resignAs(userId: string, match: Running): Promise<void> {
  const isHost = userId === match.host_id;
  const winner = isHost === (match.host_color === "w") ? "b" : "w";
  const { data: ended, error } = await db.from("matches").update({
    status: "finished", result: winner, result_reason: "resign", finished_at: new Date().toISOString(),
  }).eq("id", match.id).eq("status", "active").select("id");
  if (error) throw new Error(error.message);
  if (!ended?.length) return; // it ended another way a moment ago
  await db.from("match_events").insert({ match_id: match.id, kind: "resign", actor_id: userId, payload: {} } as never);
  const { tellPlayer } = await import("./match-notices.server");
  await tellPlayer(isHost ? match.guest_id : match.host_id, {
    kind: "match_over", matchId: match.id, title: "You won", body: `Your opponent resigned "${match.design_name}".`,
  });
  const { afterAnswer } = await import("./after-answer.server");
  afterAnswer("turn email", import("./turn-email.server").then((m) => m.noMoreTurns(match.id)));
}
