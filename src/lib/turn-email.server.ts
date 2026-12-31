// Server-only. Emails about slow games: it's your move, someone joined, someone challenges you.
// Only for players who asked for them.
import { answeredKeys, challengeMail, lastDayMail, LAST_DAY_MS, overMail, startMail, turnKey, turnMail, TURN_WAIT_MS } from "@/lib/turn-email";

/** For one player, all games together. */
// Most are taken back before they leave, when both players happen to be here.
const A_DAY = 200;

/** Where to write to them, or null when they don't want it. `orPlays`: hearing about plays covers it too. */
async function addressOf(playerId: string, orPlays = false): Promise<{ to: string; stop: "stop-turns" | "stop-plays" } | null> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("profiles").select("turn_email_opt_in, play_email_opt_in").eq("id", playerId).maybeSingle();
  const p = data as { turn_email_opt_in?: boolean; play_email_opt_in?: boolean } | null;
  const stop = p?.turn_email_opt_in ? "stop-turns" as const : orPlays && p?.play_email_opt_in ? "stop-plays" as const : null;
  if (!stop) return null;
  const { data: account } = await db.auth.admin.getUserById(playerId);
  return account.user?.email_confirmed_at && account.user.email ? { to: account.user.email, stop } : null;
}

async function nameOf(playerId: string): Promise<string> {
  const { publicProfiles } = await import("@/lib/public-profiles.server");
  const p = (await publicProfiles([playerId])).get(playerId);
  return p?.display_name || p?.username || "Your opponent";
}

async function send(playerId: string, mails: { subject: string; text: string; key: string; wait?: number }[], orPlays = false): Promise<void> {
  const { emailIsConfigured, sendEmail, stopLine } = await import("./email.server");
  if (!emailIsConfigured()) return;
  const who = await addressOf(playerId, orPlays);
  if (!who) return;
  const { withinLimit } = await import("./rate-limit.server");
  if (!(await withinLimit(`turn-email:${playerId}`, A_DAY, 86_400))) return;
  for (const { subject, text, key, wait } of mails) {
    await sendEmail({ to: who.to, subject, text: text + stopLine(who.stop, playerId), key, ...(wait ? { sendAt: new Date(Date.now() + wait) } : {}) });
  }
}

const boardUrl = async (matchId: string) => `${(await import("./email.server")).APP_URL}/multiplayer/${matchId}`;

/** A move was played in a slow game. What waited to tell the mover is taken back, and the other one
 *  hears about it, unless they answer within ten minutes. */
export async function emailAfterMove(m: { id: string; design_name: string }, ply: number, moverId: string, nextId: string | null, over: boolean): Promise<void> {
  const { emailIsConfigured, takeBackEmail } = await import("./email.server");
  if (!emailIsConfigured()) return;
  await Promise.all(answeredKeys(m.id, ply).map((k) => takeBackEmail(k).catch(() => undefined)));
  if (!nextId) return;
  const about = { game: m.design_name, opponent: await nameOf(moverId), url: await boardUrl(m.id) };
  await send(nextId, over
    ? [{ ...overMail(about), key: turnKey(m.id, ply + 1), wait: TURN_WAIT_MS }]
    : [
        { ...turnMail(about), key: turnKey(m.id, ply + 1), wait: TURN_WAIT_MS },
        { ...lastDayMail(about), key: turnKey(m.id, ply + 1, true), wait: LAST_DAY_MS },
      ]);
}

/** It ended without a last move, so nobody has to be told that it's their turn. */
export async function noMoreTurns(matchId: string): Promise<void> {
  const { emailIsConfigured, takeBackEmail } = await import("./email.server");
  if (!emailIsConfigured()) return;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { count } = await db.from("match_moves").select("id", { count: "exact", head: true }).eq("match_id", matchId);
  await Promise.all([turnKey(matchId, count ?? 0), turnKey(matchId, count ?? 0, true)].map((k) => takeBackEmail(k).catch(() => undefined)));
}

/** Someone sat down at a slow game, and it's on. */
export async function emailAfterJoin(m: { id: string; design_name: string; host_id: string; host_color: string }, joinerId: string): Promise<void> {
  const about = { game: m.design_name, opponent: await nameOf(joinerId), url: await boardUrl(m.id) }, first = m.host_color === "w";
  await send(m.host_id, [
    { ...startMail(about, first), key: turnKey(m.id, 0) },
    ...(first ? [{ ...lastDayMail(about), key: turnKey(m.id, 0, true), wait: LAST_DAY_MS }] : []),
  ]);
}

/** Someone wants to play the maker of a game at it. */
export async function emailChallenge(makerId: string, m: { id: string; game: string; token: string }, from: string): Promise<void> {
  const { APP_URL } = await import("./email.server");
  await send(makerId, [{ ...challengeMail({ game: m.game, opponent: from, url: `${APP_URL}/multiplayer/join/${encodeURIComponent(m.token)}` }), key: `challenge-${m.id}` }], true);
}

