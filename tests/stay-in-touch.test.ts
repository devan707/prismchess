import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { whoseTurn } from "../src/lib/prompt-turn";
import { answeredSoFar, mayAsk, offerFor } from "../src/lib/stay-in-touch";

const nobody = { box: false, card: false };

test("one tap does both where the browser can, and nothing is offered that's done", () => {
  expect(offerFor("ask", "ask")).toBe("both");
  expect(offerFor("android", "ask")).toBe("notify"); // no install question to ask: straight to notifications
  expect(offerFor(null, "ask")).toBe("notify"); // on the home screen already, or a computer
  expect(offerFor("iphone", "unsupported")).toBe("iphone");
  expect(offerFor("ask", "granted")).toBeNull();
  expect(offerFor("ask", "denied")).toBeNull();
  expect(offerFor(null, "unsupported")).toBeNull();
  expect(offerFor("iphone", "preview")).toBeNull();
});

test("Not now comes back once, at a later moment, and then never", () => {
  expect(mayAsk("visit", 0)).toBe(true);
  expect(mayAsk("visit", 1)).toBe(false);
  expect(mayAsk("later", 1)).toBe(true);
  expect(mayAsk("later", 2)).toBe(false);
});

test("a no goes with the account, a yes only with the device", () => {
  expect(answeredSoFar(0, [])).toBe(0); // said yes on the other phone: this one may still be asked
  expect(answeredSoFar(0, ["notify"])).toBe(1);
  expect(answeredSoFar(0, ["notify", "notify-again"])).toBe(2);
  expect(answeredSoFar(2, ["notify"])).toBe(2);
});

test("notifications come after setup and new terms, and never two boxes in one visit", () => {
  expect(whoseTurn({ notify: true, terms: true }, nobody)).toBe("terms");
  expect(whoseTurn({ notify: true, setup: true }, nobody)).toBe("setup");
  expect(whoseTurn({ notify: true, news: true }, nobody)).toBe("notify");
  // The welcome letter belongs to the first game they just finished.
  expect(whoseTurn({ notify: true, intro: true, news: true }, nobody)).toBe("intro");
  expect(whoseTurn({ notify: true, intro: null }, nobody)).toBeNull();
  expect(whoseTurn({ notify: null, news: true, install: true }, nobody)).toBeNull();
  expect(whoseTurn({ notify: true, install: true }, { box: true, card: false })).toBe("install");
});

// ── Keeping them working ────────────────────────────────────────────────────
const saved: string[] = [];
let known = new Set<string>();
let serverKey = "AAAA";
mock.module("../src/lib/push.functions", () => ({
  getPushKey: async () => ({ key: serverKey }),
  savePushSubscription: async ({ data }: { data: { endpoint: string } }) => {
    saved.push(data.endpoint);
    const isNew = !known.has(data.endpoint);
    known.add(data.endpoint);
    return { ok: true, isNew };
  },
  deletePushSubscription: async () => ({ ok: true }),
}));

const g = globalThis as Record<string, unknown>;
const before = { window: g.window, navigator: g.navigator, localStorage: g.localStorage, Notification: g.Notification };
const put = (o: Record<string, unknown>) => { for (const [k, value] of Object.entries(o)) Object.defineProperty(g, k, { value, configurable: true, writable: true }); };
let sub: { endpoint: string; options?: { applicationServerKey: ArrayBuffer }; unsubscribe: () => Promise<void>; toJSON: () => object } | null;
let made = 0;
let asked = 0;
beforeEach(() => {
  serverKey = "AAAA"; saved.length = 0; known = new Set(); sub = null; made = 0; asked = 0;
  const store = new Map<string, string>();
  const pushManager = {
    getSubscription: async () => sub,
    subscribe: async (o: { applicationServerKey: Uint8Array<ArrayBuffer> }) => (sub = { endpoint: `https://push.example/${++made}`, options: { applicationServerKey: o.applicationServerKey.buffer }, unsubscribe: async () => { sub = null; }, toJSON: () => ({ keys: { p256dh: "p", auth: "a" } }) }),
  };
  const window = { location: { hostname: "www.prismchess.app" }, PushManager: {}, Notification: {} } as Record<string, unknown>;
  Object.assign(window, { self: window, top: window });
  put({
    window,
    Notification: { permission: "granted", requestPermission: async () => { asked++; return "granted"; } },
    navigator: { userAgent: "test", serviceWorker: { getRegistration: async () => ({ pushManager }), register: async () => {}, ready: Promise.resolve({ pushManager }) } },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});
afterEach(() => put(before));

test("a yes without a working address is renewed quietly, once a day", async () => {
  const { keepPushWorking } = await import("../src/lib/push-device");
  await keepPushWorking("me", 1_000);
  expect(saved).toEqual(["https://push.example/1"]);
  await keepPushWorking("me", 2_000);
  expect(saved.length).toBe(1);
  await keepPushWorking("me", 90_000_000);
  expect(saved).toEqual(["https://push.example/1", "https://push.example/1"]);
  // Our server threw it out because it stopped working: a new one takes its place.
  known.clear();
  await keepPushWorking("me", 190_000_000);
  expect(saved.at(-1)).toBe("https://push.example/2");
  expect(asked).toBe(0);
});

test("someone who turned them off is left alone, and nobody is asked without a tap", async () => {
  const { keepPushWorking, turnOffPush, turnOnPush } = await import("../src/lib/push-device");
  await keepPushWorking("me", 1_000);
  await turnOffPush();
  saved.length = 0;
  await keepPushWorking("me", 900_000_000);
  expect(saved).toEqual([]);
  await turnOnPush();
  expect(asked).toBe(1);
  expect(saved.length).toBe(1);
  put({ Notification: { permission: "default", requestPermission: async () => { asked++; return "default"; } } });
  await keepPushWorking("me", 1_900_000_000);
  expect(asked).toBe(1);
});

test("a device that signed up with another key signs up again by itself", async () => {
  const { keepPushWorking } = await import("../src/lib/push-device");
  await keepPushWorking("me", 1_000);
  serverKey = "BBBB";
  await keepPushWorking("me", 90_000_000);
  expect(saved).toEqual(["https://push.example/1", "https://push.example/2"]);
  expect(asked).toBe(0);
});

test("the key pair is always the same for a secret, and really signs", async () => {
  const { pushKeysFrom } = await import("../src/lib/push-key.server");
  const webpush = (await import("web-push")).default;
  const keys = pushKeysFrom("a secret");
  expect(pushKeysFrom("a secret")).toEqual(keys);
  expect(pushKeysFrom("another").publicKey).not.toBe(keys.publicKey);
  expect(Buffer.from(keys.publicKey, "base64url").length).toBe(65);
  const { Authorization } = webpush.getVapidHeaders("https://push.example", "mailto:a@b.co", keys.publicKey, keys.privateKey, "aes128gcm");
  const [, jwt, k] = Authorization.match(/^vapid t=(.+), k=(.+)$/)!;
  expect(k).toBe(keys.publicKey);
  const [head, body, sig] = jwt.split(".");
  const key = await crypto.subtle.importKey("raw", Buffer.from(k, "base64url"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, Buffer.from(sig, "base64url"), Buffer.from(`${head}.${body}`))).toBe(true);
});
