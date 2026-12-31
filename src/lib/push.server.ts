// Server-only push helpers. Never import from client code.
import webpush from "web-push";
import { afterAnswer } from "./after-answer.server";
import { pushKeys } from "./push-key.server";

let configured = false;
function configure() {
  if (configured) return;
  const { publicKey, privateKey } = pushKeys();
  webpush.setVapidDetails("mailto:hello@prismchess.app", publicKey, privateKey);
  configured = true;
}

export interface PushPayload {
  title: string;
  body: string;
  /** Click target — relative path inside the app. */
  url?: string;
  /** Used to coalesce repeated notifications for the same conversation/match. */
  tag?: string;
  icon?: string;
  /** The daily check: the device takes it, shows it without a sound and puts it away at once. */
  check?: boolean;
}

/** 404 and 410: the device is gone. 403: it signed up with a key we no longer use. Microsoft says 401 for that;
 *  from anyone else a 401 is our own mistake, and stays in the report. The device signs up again on its next visit. */
export function signUpIsOver(endpoint: string, status: number | undefined): boolean {
  if (status === 403 || status === 404 || status === 410) return true;
  if (status !== 401) return false;
  try { return new URL(endpoint).hostname.endsWith(".notify.windows.com"); } catch { return false; }
}

/** Send a notification to every device a user has registered. Best-effort:
 *  failed sends are logged but never thrown. Expired endpoints are purged. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<{ sent: number; failed: string[] }> {
  const failed: string[] = [];
  const nothing = { sent: 0, failed };
  try {
    configure();
  } catch (e) {
    console.warn("[push] not configured, skipping:", (e as Error).message);
    return { sent: 0, failed: [(e as Error).message] };
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Respect the recipient's opt-in: every push we send today is gameplay-related
  // (your move, challenge accepted, draw/rematch offers, DMs, friend requests).
  // If the user opted out of gameplay notifications, don't even fetch their subs.
  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("gameplay_notify_opt_in")
    .eq("id", userId)
    .maybeSingle();
  if (prof && prof.gameplay_notify_opt_in === false) return nothing;

  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    console.warn("[push] fetch subs failed:", error.message);
    return { sent: 0, failed: [error.message] };
  }
  if (!subs || subs.length === 0) return nothing;

  const body = JSON.stringify(payload);
  const stale: string[] = [];
  const sent: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 60 * 12 },
        );
        sent.push(s.id);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (signUpIsOver(s.endpoint, status)) {
          stale.push(s.id);
        } else {
          failed.push(`${status ?? ""} ${(err as Error).message}`.trim());
          console.warn("[push] send failed:", status, (err as Error).message);
        }
      }
    }),
  );
  if (sent.length) {
    await supabaseAdmin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", sent);
  }
  if (stale.length) {
    await supabaseAdmin.from("push_subscriptions").delete().in("id", stale);
  }
  return { sent: sent.length, failed };
}

/** Fire-and-forget — never block the caller on push delivery. */
export function sendPushBackground(userId: string, payload: PushPayload): void {
  afterAnswer("push", sendPushToUser(userId, payload));
}
