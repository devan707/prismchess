// Server-only. Closes games whose host never tapped Ready.
import { READY_GRACE_MS } from "./ready-step";
import type { TooLate } from "./back-out";

/** Whoever comes by first does this: either player's page, their list of games, or the sweep
 *  every few minutes. One step on the row decides it, so a tap at the last second either
 *  starts the game or comes too late, never both. Returns how many it closed. */
export async function closeLate(only?: string[]): Promise<number> {
  if (only && !only.length) return 0;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const cutoff = () => new Date(Date.now() - READY_GRACE_MS).toISOString();
  let find = db.from("matches").select("id").eq("status", "ready_check").lte("expires_at", cutoff());
  if (only) find = find.in("id", only);
  const { data: late, error } = await find.limit(200);
  if (error) throw new Error(error.message);
  let closed = 0;
  for (const { id } of late ?? []) {
    // A rematch was never a challenge, so there's nothing to put back up.
    const { data: rematch } = await db
      .from("match_events").select("id").eq("kind", "rematch_accept").eq("payload->>newMatchId", id).limit(1);
    const wasChallenge = !rematch?.length;
    const { data: row } = await db
      .from("matches")
      .update({ status: "aborted", result_reason: "aborted", finished_at: new Date().toISOString(), ...(wasChallenge ? {} : { expires_at: null }) } as never)
      .eq("id", id).eq("status", "ready_check").lte("expires_at", cutoff())
      .select("host_id, guest_id, host_color, ready_w, ready_b, design_name").maybeSingle();
    if (!row) continue; // it started, or someone else closed it
    closed++;
    const hostReady = row.host_color === "w" ? row.ready_w : row.ready_b;
    const [slow, waited] = hostReady ? [row.guest_id, row.host_id] : [row.host_id, row.guest_id];
    const note: TooLate = { what: "too_late" };
    await db.from("match_events").insert({ match_id: id, kind: "system", actor_id: slow, payload: note } as never);

    const { tellPlayer } = await import("./match-notices.server");
    const game = `"${row.design_name}"`;
    await tellPlayer(slow, {
      kind: "match_reopened", matchId: id, title: "Your opponent couldn't wait any longer",
      body: wasChallenge ? `${game} is off the list. Open it to put it back up.` : `The rematch of ${game} is off. Nobody loses.`,
    });
    await tellPlayer(waited, { kind: "match_reopened", matchId: id, title: "Your opponent didn't start in time", body: `${game} is off. Nobody loses.` });
  }
  return closed;
}
