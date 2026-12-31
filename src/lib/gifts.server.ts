// Server-only. Payments for gifts to the community chest, through Stripe's own payment page. Nothing about
// a card ever comes here. Both keys are server settings and never in the code:
//   STRIPE_SECRET_KEY       a key that can only do what's here. One from a test account gives test mode,
//                           which only staff see.
//   STRIPE_WEBHOOK_SECRET   what Stripe signs its notices with
//   STRIPE_API_URL          only for tests
import { createHmac, timingSafeEqual } from "node:crypto";
import { broughtBy, GIFT, isKeep, type Keep, type Often } from "@/lib/gifts";
import { count } from "@/lib/shards";

const VERSION = "2025-03-31.basil";
/** Digital goods made by an AI, for a person. Stripe works out the taxes by it. */
const TAX_CODE = "txcd_10105001";
const MARK = "gift";
/** A notice older than this is turned away. */
const FRESH = 300;

export type Mode = "live" | "test" | "off";
export function giftMode(env: Record<string, string | undefined> = process.env): Mode {
  const key = env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (!env.STRIPE_WEBHOOK_SECRET?.trim()) return "off";
  return /^[rs]k_live_/.test(key) ? "live" : /^[rs]k_test_/.test(key) ? "test" : "off";
}

type Fields = { [k: string]: string | number | boolean | Fields | Fields[] | undefined };
/** Stripe takes forms, with names like `line_items[0][quantity]`. */
export function formOf(fields: Fields, under = "", out = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(fields)) {
    const name = under ? `${under}[${k}]` : k;
    if (v === undefined) continue;
    if (typeof v === "object") formOf(v as Fields, name, out);
    else out.append(name, String(v));
  }
  return out;
}

export class StripeError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly param = "") { super(message); }
}
export async function stripe<T>(method: "GET" | "POST" | "DELETE", path: string, fields: Fields = {}, once?: string): Promise<T> {
  const body = formOf(fields).toString();
  const res = await fetch(`${process.env.STRIPE_API_URL ?? "https://api.stripe.com"}/v1/${path}${method === "GET" && body ? `?${body}` : ""}`, {
    method,
    headers: {
      authorization: `Bearer ${process.env.STRIPE_SECRET_KEY?.trim()}`,
      "stripe-version": VERSION,
      ...(method === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      ...(once ? { "idempotency-key": once } : {}),
    },
    ...(method === "POST" ? { body } : {}),
    signal: AbortSignal.timeout(20_000),
  });
  const said = (await res.json().catch(() => null)) as { error?: { code?: string; type?: string; message?: string; param?: string } } | null;
  if (!res.ok || !said) throw new StripeError(res.status, said?.error?.code ?? said?.error?.type ?? "", said?.error?.message ?? `Stripe answered ${res.status}`, said?.error?.param);
  return said as T;
}

export interface Start { id: string; user: string; email?: string; dollars: number; often: Often; keep: Keep; name: boolean; site: string }
/** What Stripe is asked for. The mark says that it's one of ours, whose it is, and which gift. */
export function checkoutFor(g: Start, managed = true): Fields {
  const about = { prism: MARK, gift: g.id, user: g.user, cents: g.dollars * 100, name: g.name ? "yes" : "no", keep: g.keep };
  const weekly = g.often === "weekly", b = broughtBy(g.dollars, g.keep);
  return {
    mode: weekly ? "subscription" : "payment",
    line_items: { 0: {
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: g.dollars * 100,
        // $5 is $5: a tax comes out of it, not on top.
        tax_behavior: "inclusive",
        product_data: { name: "Shards for Prism Chess", description: `Your own chest filled up, ${count(b.mine)} bonus shards for you and ${count(b.everybody)} for everyone${weekly ? ", every week" : ""}`, tax_code: TAX_CODE },
        ...(weekly ? { recurring: { interval: "week" } } : {}),
      },
    } },
    ...(managed ? { managed_payments: { enabled: true } } : {}),
    client_reference_id: g.user,
    customer_email: g.email,
    metadata: about,
    ...(weekly ? { subscription_data: { metadata: about } } : {}),
    success_url: `${g.site}/give?thanks=${g.id}`,
    cancel_url: `${g.site}/give`,
  };
}

/** Opens Stripe's page for this gift and answers with its address. */
export async function startCheckout(g: Start): Promise<string> {
  const open = (managed: boolean) => stripe<{ url: string | null }>("POST", "checkout/sessions", checkoutFor(g, managed), `gift-${g.id}${managed ? "" : "-plain"}`);
  const page = await open(true).catch((e) => {
    // A test account may not have Stripe's tax service yet. With real money it has to be on.
    if (giftMode() === "test" && e instanceof StripeError && e.status === 400 && /managed_payments/.test(`${e.param} ${e.message}`)) return open(false);
    throw e;
  });
  if (!page.url || new URL(page.url).protocol !== "https:") throw new Error("Stripe gave no page");
  return page.url;
}

/** Whether Stripe really sent this, just now. `header` is its own signature line. */
export function signedByStripe(body: string, header: string | null, secret: string, now = Date.now()): boolean {
  const parts = (header ?? "").split(",").map((p) => p.trim().split("=") as [string, string | undefined]);
  const t = parts.find(([k]) => k === "t")?.[1];
  if (!secret || !t || !/^\d+$/.test(t) || Math.abs(now / 1000 - +t) > FRESH) return false;
  const want = createHmac("sha256", secret).update(`${t}.${body}`).digest();
  return parts.some(([k, v]) => {
    if (k !== "v1" || !v || !/^[0-9a-f]{64}$/.test(v)) return false;
    return timingSafeEqual(Buffer.from(v, "hex"), want);
  });
}

type About = Record<string, string | undefined> | null | undefined;
interface Session { id: string; mode: string; payment_status: string; payment_intent: string | null; livemode: boolean; metadata: About }
interface Subscription { id: string; status: string; livemode: boolean; metadata: About; cancel_at_period_end?: boolean; items: { data: { current_period_end?: number }[] } }
interface Invoice {
  id: string; status: string; amount_paid: number; currency: string; billing_reason: string | null; livemode: boolean;
  parent: { subscription_details: { subscription: string; metadata: About } | null } | null;
  payments?: { data: { status: string; payment: { payment_intent?: string } }[] };
}
interface Intent { id: string; amount_received: number; latest_charge: { amount: number; amount_refunded: number; disputed: boolean } | null }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** What we wrote on it when it began. Null for a payment that isn't a gift, like one from another page of ours. */
export function aboutGift(m: About): { gift: string; user: string; cents: number; name: boolean; keep: Keep } | null {
  const cents = Number(m?.cents), keep = Number(m?.keep);
  if (m?.prism !== MARK || !UUID.test(m.gift ?? "") || !UUID.test(m.user ?? "")) return null;
  if (!isKeep(keep) || !Number.isInteger(cents) || cents < GIFT.least * 100 || cents > GIFT.most * 100) return null;
  return { gift: m.gift!, user: m.user!, cents, name: m.name === "yes", keep };
}

/** How the game sees a weekly gift. Null while its first payment isn't through: then there is no gift yet. */
export const weeklyState = (status: string): "active" | "failing" | "ended" | null =>
  status === "active" || status === "trialing" ? "active" : status === "past_due" || status === "unpaid" || status === "paused" ? "failing"
  : status === "canceled" || status === "incomplete_expired" ? "ended" : null;

/** A dispute takes the money away while it runs. These are the ones where it's back, or never left. */
const MONEY_IS_HERE = new Set(["won", "warning_needs_response", "warning_under_review", "warning_closed", "prevented"]);

export type Db = <T>(what: string, args: Record<string, unknown>) => Promise<T>;
const database: Db = async (what, args) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc(what as never, args as never);
  if (error) throw new Error(error.message);
  return data as never;
};

async function keepWeekly(id: string, db: Db) {
  const s = await stripe<Subscription>("GET", `subscriptions/${id}`);
  const about = aboutGift(s.metadata), state = weeklyState(s.status);
  if (!about || !state) return;
  const end = s.items.data[0]?.current_period_end;
  await db("keep_weekly", { _id: s.id, _user: about.user, _cents: about.cents, _live: s.livemode, _state: s.cancel_at_period_end ? "ended" : state, _next: end ? new Date(end * 1000).toISOString() : null });
}

/** Looks up how much of a payment is with the player again, and lets the shards follow. */
async function settle(intent: string, db: Db) {
  const [p, disputes] = await Promise.all([
    stripe<Intent>("GET", `payment_intents/${intent}`, { expand: { 0: "latest_charge" } as Fields }),
    stripe<{ data: { amount: number; status: string }[] }>("GET", "disputes", { payment_intent: intent, limit: 20 }),
  ]);
  if (!p.latest_charge) return;
  const away = disputes.data.reduce((n, d) => n + (MONEY_IS_HERE.has(d.status) ? 0 : d.amount), 0);
  await db("settle_gift", { _charge: intent, _back: Math.min(p.latest_charge.amount, p.latest_charge.amount_refunded + away), _all: p.latest_charge.amount });
}

/** One notice from Stripe. It only says where to look: what counts is what Stripe answers when it's asked.
 *  Whatever comes twice, late or in another order ends up the same. Throws when it couldn't be done, so
 *  that Stripe sends it again. */
export async function readNotice(event: { type: string; livemode: boolean; data: { object: Record<string, unknown> } }, db: Db = database): Promise<void> {
  if (event.livemode !== (giftMode() === "live")) return;
  const { type, data: { object } } = event;
  const id = String(object.id ?? "");
  if (!/^\w+$/.test(id)) return;

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    // A weekly gift is counted by its bills, the first one too.
    if (object.mode !== "payment") return;
    const s = await stripe<Session>("GET", `checkout/sessions/${id}`);
    const about = aboutGift(s.metadata);
    if (!about || s.mode !== "payment" || s.payment_status !== "paid" || !s.payment_intent) return;
    const isNew = await db<boolean>("take_gift", { _id: about.gift, _user: about.user, _payment: s.id, _charge: s.payment_intent, _weekly: null, _starts: false, _cents: about.cents, _live: s.livemode, _show: about.name, _keep: about.keep });
    // It may have gone back before we heard that it came.
    if (isNew) await settle(s.payment_intent, db);
  } else if (type === "invoice.paid") {
    const i = await stripe<Invoice>("GET", `invoices/${id}`, { expand: { 0: "payments" } as Fields });
    const from = i.parent?.subscription_details, about = aboutGift(from?.metadata);
    // Only the weeks themselves: a bill for a change in between isn't another gift.
    if (!from || !about || i.status !== "paid" || !/^subscription_(create|cycle)$/.test(i.billing_reason ?? "")) return;
    // Abroad they may pay in their own money, so only dollars can be compared.
    if (i.amount_paid <= 0 || (i.currency === "usd" && i.amount_paid < about.cents)) return;
    const charge = i.payments?.data.find((p) => p.status === "paid")?.payment.payment_intent ?? null;
    const starts = i.billing_reason === "subscription_create";
    const isNew = await db<boolean>("take_gift", { _id: about.gift, _user: about.user, _payment: i.id, _charge: charge, _weekly: from.subscription, _starts: starts, _cents: about.cents, _live: i.livemode, _show: about.name && starts, _keep: about.keep });
    await keepWeekly(from.subscription, db);
    if (isNew && charge) await settle(charge, db);
  } else if (type.startsWith("customer.subscription.")) {
    await keepWeekly(id, db);
  } else if (/^(charge\.refunded|refund\.|charge\.refund\.|charge\.dispute\.)/.test(type)) {
    const intent = object.payment_intent;
    if (typeof intent === "string" && /^\w+$/.test(intent)) await settle(intent, db);
  }
}

/** Stops a weekly gift right away. Nothing more is charged. */
export async function stopWeekly(id: string, db: Db = database): Promise<void> {
  const s = await stripe<Subscription>("DELETE", `subscriptions/${id}`).catch((e) => {
    // Stopped already, for instance on Stripe's own page.
    if (e instanceof StripeError && e.status === 404) return null;
    throw e;
  });
  const about = aboutGift(s?.metadata);
  if (s && about) await db("keep_weekly", { _id: s.id, _user: about.user, _cents: about.cents, _live: s.livemode, _state: "ended", _next: null });
  else await keepWeekly(id, db);
}

/** Stops this player's weekly gift, if they have one. False when giving is switched off. */
export async function stopGivingOf(userId: string): Promise<boolean> {
  const mode = giftMode();
  if (mode === "off") return false;
  const { shards } = await import("@/lib/shards.server");
  const { weekly } = await shards<{ weekly: { id: string } | null }>("my_giving", { _user: userId, _live: mode === "live" });
  if (weekly) await stopWeekly(weekly.id);
  return true;
}

/** Stripe's notices come in here. */
export async function stripeNotice(request: Request, db?: Db): Promise<Response> {
  if (giftMode() === "off") return new Response("Not set up", { status: 503 });
  const body = await request.text();
  if (body.length > 1_000_000 || !signedByStripe(body, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET!.trim())) return new Response("Not signed", { status: 400 });
  try {
    await readNotice(JSON.parse(body), db);
    return new Response("ok");
  } catch (e) {
    console.error("[gifts] notice not done:", (e as Error).message);
    return new Response("Try again", { status: 500 });
  }
}
