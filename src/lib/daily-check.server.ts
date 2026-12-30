// Server-only. Once a day the game looks itself over, and tells the admins only when something is broken.
// It uses the real services: a real push to the admins' own devices, and a real email that waits.
// That email is the alarm for the check itself: each day takes back the last one, so it only arrives
// when nobody did, because the schedule stopped.
import { APP_URL, sendEmail, takeBackEmail } from "@/lib/email.server";
import { giftMode, stripe } from "@/lib/gifts.server";
import { adminEmails, adminIds, notifyAdmins } from "@/lib/notify-admins.server";
import { checkDay, problemLine, worthTelling } from "@/lib/problems";
import { sendPushToUser } from "@/lib/push.server";
import { withinLimit } from "@/lib/rate-limit.server";
import { PROBLEM } from "@/lib/watch.server";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const HOUR = 3_600_000;
const ago = (ms: number, now: Date) => new Date(now.getTime() - ms).toISOString();

/** Nothing, or what's wrong, in words for the admins. */
type Look = (now: Date) => Promise<string | null>;

const settings: Look = async () => {
  const missing = ["LOVABLE_API_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"].filter((k) => !process.env[k]?.trim());
  return missing.length ? `These settings are missing: ${missing.join(", ")}.` : null;
};

const email: Look = async (now) => {
  const day = checkDay(now), before = checkDay(new Date(now.getTime() - 24 * HOUR));
  for (const [i, to] of (await adminEmails()).entries()) {
    await sendEmail({
      to, key: `quiet-${day}-${i}`, sendAt: new Date(now.getTime() + 30 * HOUR),
      subject: "Prism Chess: the daily check has stopped",
      text: `Prism Chess looks itself over every morning, and today it didn't. The schedule that runs it may have stopped. That same schedule clears old challenges and lets the NPCs work.\n\n${APP_URL}/admin`,
    });
    await takeBackEmail(`quiet-${before}-${i}`);
  }
  return null;
};

const push: Look = async () => {
  const all = await Promise.all((await adminIds()).map((id) => sendPushToUser(id, { title: "Daily check", body: "Notifications work.", tag: "check", check: true })));
  const failed = all.flatMap((r) => r.failed);
  return failed.length ? `Notifications don't go out: ${failed[0]}` : null;
};

const payments: Look = async () => {
  if (giftMode() === "off") return null;
  await stripe("GET", "checkout/sessions", { limit: 1 });
  return null;
};

const rounds: Look = async (now) => {
  const { data: on } = await db.from("npcs" as never).select("key").eq("on_duty", true) as unknown as { data: { key: string }[] | null };
  if (!on?.length) return null;
  const { data, error } = await db.from("rate_limits").select("key, window_start").in("key", ["npc:look", "gatekeeper:round"]);
  if (error) throw new Error(error.message);
  const late = (key: string, ms: number) => !data.some((r) => r.key === key && r.window_start > ago(ms, now));
  if (on.some((n) => n.key === "gatekeeper") && late("gatekeeper:round", 13 * HOUR)) return "The Gatekeeper hasn't made his round in 13 hours.";
  return on.some((n) => n.key !== "gatekeeper") && late("npc:look", 3 * HOUR) ? "The NPCs haven't looked around in 3 hours." : null;
};

const leftovers: Look = async (now) => {
  const [open, art] = await Promise.all([
    db.from("matches").select("id", { count: "exact", head: true }).eq("status", "open").lt("expires_at", ago(HOUR, now)),
    db.from("art_uploads" as never).select("id", { count: "exact", head: true }).eq("status", "pending").lt("created_at", ago(24 * HOUR, now)),
  ]);
  if (open.error || art.error) throw new Error((open.error ?? art.error)!.message);
  if (open.count) return `${open.count} challenges ran out and are still there.`;
  return art.count ? `${art.count} pictures have waited more than a day for their check.` : null;
};

const LOOKS: Record<string, Look> = { Settings: settings, Email: email, Notifications: push, Payments: payments, Rounds: rounds, Leftovers: leftovers };

/** What the server wrote to its log since the last check. */
async function fromTheLog(): Promise<string[]> {
  const { data, error } = await db.from("rate_limits").select("key, hits").like("key", `${PROBLEM}%`).order("hits", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  if (data.length) {
    const { error: kept } = await db.from("rate_limits").delete().like("key", `${PROBLEM}%`);
    if (kept) throw new Error(kept.message);
  }
  return data.map((r) => ({ name: r.key.slice(PROBLEM.length), times: r.hits })).filter(worthTelling).slice(0, 15).map(problemLine);
}

export async function lookItOver(now = new Date()): Promise<string[]> {
  const found: string[] = [];
  for (const [name, look] of Object.entries(LOOKS)) {
    try {
      const wrong = await look(now);
      if (wrong) found.push(`${name}: ${wrong}`);
    } catch (e) {
      found.push(`${name}: ${(e as Error).message}`);
    }
  }
  try { found.push(...(await fromTheLog())); } catch (e) { found.push(`Log: ${(e as Error).message}`); }
  return found;
}

/** Called every five minutes, and works once a day. */
export async function dailyRound(now = new Date()): Promise<string[] | null> {
  if (!(await withinLimit(`daily-check:${checkDay(now)}`, 1, 172_800))) return null;
  // First the day's own work, so that a failure there is in today's report.
  await (await import("@/lib/play-notices.server")).sendPlayNotices().catch((e) => console.warn("[play-notices] failed:", (e as Error).message));
  await db.rpc("tidy_player_email");
  const found = await lookItOver(now);
  if (found.length) {
    await notifyAdmins({
      kind: "broken", title: found.length === 1 ? "Something is broken" : `${found.length} things are broken`,
      body: found.join("\n").slice(0, 1500), link: "/admin", email: { noReplyHint: "Show this to Claude to get it fixed." },
    });
  }
  return found;
}
