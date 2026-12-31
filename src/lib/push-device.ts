import { deletePushSubscription, getPushKey, savePushSubscription } from "@/lib/push.functions";

/** Notifications on this device. The browser asks only after a tap on a button of ours:
 *  nothing here but `turnOnPush` makes it ask. */

const SW = "/push-sw.js";
/** Someone turned them off here themselves. That stays off until they turn them on again. */
const OFF_KEY = "pc:pushOff";
/** What was saved last, and when. The 2: every device has to sign up again with the key that works. */
const SAVED_KEY = "pc:pushSaved2";
const DAY = 86_400_000;

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string | null) => {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* storage blocked */ }
};

export function pushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** In the Lovable editor's preview we don't register service workers. */
export function isPreviewHost(): boolean {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return (
    h.startsWith("id-preview--") ||
    h.startsWith("preview--") ||
    h.endsWith(".lovableproject.com") ||
    h.endsWith(".lovableproject-dev.com") ||
    h.endsWith(".beta.lovable.dev") ||
    window.self !== window.top
  );
}

export type PushState = "ask" | "granted" | "denied" | "unsupported" | "preview";
export function pushState(): PushState {
  if (isPreviewHost()) return "preview";
  if (!pushSupported()) return "unsupported";
  return Notification.permission === "default" ? "ask" : Notification.permission;
}

const theKey = async (): Promise<Uint8Array<ArrayBuffer>> => {
  const { key } = await getPushKey();
  const raw = atob((key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const registration = () => navigator.serviceWorker.getRegistration(SW);
export const currentSubscription = async () => (await (await registration())?.pushManager.getSubscription()) ?? null;

/** This device's address for notifications, a new one where the old can't work anymore. */
async function subscribe(startOver = false): Promise<PushSubscription> {
  if (!(await registration())) await navigator.serviceWorker.register(SW, { scope: "/" });
  const { pushManager } = await navigator.serviceWorker.ready;
  const key = await theKey();
  const old = await pushManager.getSubscription();
  if (old) {
    const made = old.options?.applicationServerKey;
    const sameKey = !made || String(new Uint8Array(made)) === String(key);
    if (sameKey && !startOver) return old;
    await old.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function save(sub: PushSubscription) {
  const { keys } = sub.toJSON();
  return savePushSubscription({
    data: { endpoint: sub.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "", userAgent: navigator.userAgent.slice(0, 500) },
  });
}

/** Asks, and signs this device up on a yes. "default" when they closed the question. */
export async function turnOnPush(): Promise<NotificationPermission> {
  if (!pushSupported()) throw new Error("Notifications aren't supported on this device.");
  if (isPreviewHost()) throw new Error("Notifications only work on the published app, not the editor preview.");
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return answer;
  // The browser's own service can keep us waiting for good.
  await Promise.race([
    subscribe().then(save),
    new Promise((_, no) => setTimeout(() => no(new Error("That took too long. Try again.")), 20_000)),
  ]);
  write(OFF_KEY, null);
  return answer;
}

export async function turnOffPush(): Promise<void> {
  const sub = await currentSubscription();
  write(OFF_KEY, "1");
  write(SAVED_KEY, null);
  if (!sub) return;
  await deletePushSubscription({ data: { endpoint: sub.endpoint } }).catch(() => { /* gone with the next one we can't send */ });
  await sub.unsubscribe();
}

/** Once a day: someone said yes here, so make sure it still works. Asks nothing. */
export async function keepPushWorking(userId: string, now = Date.now()): Promise<void> {
  if (pushState() !== "granted" || read(OFF_KEY)) return;
  let last: { user?: string; endpoint?: string; at?: number } = {};
  try { last = JSON.parse(read(SAVED_KEY) ?? "{}") ?? {}; } catch { /* start over */ }
  const had = await currentSubscription();
  if (had && last.user === userId && last.endpoint === had.endpoint && now - (last.at ?? 0) < DAY) return;
  let sub = await subscribe();
  const { isNew } = await save(sub);
  // We saved this one before and it was thrown out: its address no longer works.
  if (isNew && last.user === userId && last.endpoint === sub.endpoint) {
    sub = await subscribe(true);
    await save(sub);
  }
  write(SAVED_KEY, JSON.stringify({ user: userId, endpoint: sub.endpoint, at: now }));
}
