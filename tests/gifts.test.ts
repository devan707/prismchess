import { afterAll, beforeEach, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { broughtBy, CHESTS, chestFor, chestOfSize, GIFT, isKeep, lightFor, LIGHTS, readAmount, shardsFor, SPLITS } from "../src/lib/gifts";
import { aboutGift, checkoutFor, formOf, giftMode, signedByStripe, startCheckout, stopWeekly, stripeNotice, weeklyState, type Db } from "../src/lib/gifts.server";
import { POINTS } from "../src/lib/levels";
import { SHARDS } from "../src/lib/shards";

const first = readFileSync("supabase/migrations/20261230010000_giving.sql", "utf8");
const sql = readFileSync("supabase/migrations/20261230021000_giving_slider.sql", "utf8");
const weekly = readFileSync("supabase/migrations/20261231200000_weekly_chest.sql", "utf8");

test("the game and the database agree on what a gift brings", () => {
  const sizes = [...weekly.matchAll(/WHEN _cents >= (\d+) THEN (\d+)/g)].map((m) => [+m[1] / 100, +m[2]]);
  expect(sizes).toEqual(CHESTS.slice(1).map((c) => [c.from, c.holds] as [number, number]).reverse());
  expect(weekly).toContain(`ELSE ${SHARDS.chest} END\n$$`);
  expect(first).toContain(`cents integer NOT NULL CHECK (cents >= ${GIFT.least * 100})`);
  const [, rates, least] = /_cents \* CASE (.*) ELSE (\d+) END \/ 100/.exec(sql)!;
  const steps = [...rates.matchAll(/WHEN _cents >= (\d+) THEN (\d+)/g)].map((m) => [+m[1] / 100, +m[2]]);
  for (let d: number = GIFT.least; d <= GIFT.most; d++) expect(shardsFor(d)).toBe(d * (steps.find(([from]) => d >= from)?.[1] ?? +least));
  expect(sql).toContain(`_keep NOT IN (${SPLITS.map((s) => s.keep).sort().join(", ")})`);
  expect(sql).toContain(`HAVING sum(n.shards) >= ${LIGHTS[0].from}`);
  expect(sql).toContain(`light_of(_user) >= ${LIGHTS[0].from}`);
  expect(sql).toContain(`'given', ${POINTS.give} *`);
});

test("points for games and talking are counted as before", () => {
  const body = (s: string) => /FUNCTION public\.point_sources[\s\S]*?\$\$([\s\S]*?)\$\$/.exec(s)![1].replace(/,\s*'given'.*/, ")").replace(/\s+/g, "").replace(/\)+$/, "");
  expect(body(sql)).toBe(body(readFileSync("supabase/migrations/20261227060000_levels_and_badges.sql", "utf8")));
});

test("what's shown before paying", () => {
  expect(GIFT.picks.map(shardsFor)).toEqual([1000, 4500, 8750, 20000]);
  expect(broughtBy(15, 80)).toMatchObject({ mine: 3600, everybody: 900, grows: true, light: 1, brighter: true });
  expect(broughtBy(15, 50)).toMatchObject({ mine: 2250, everybody: 2250, light: 1 });
  expect(broughtBy(15, 20)).toMatchObject({ mine: 900, everybody: 3600, light: 2 });
  expect(broughtBy(5, 80)).toMatchObject({ mine: 800, everybody: 200, grows: false, light: 0, brighter: false });
  // Between two steps it goes by the lower one, and every split is whole shards.
  expect(broughtBy(24, 50)).toMatchObject({ all: 7200 });
  for (let d: number = GIFT.least; d <= GIFT.most; d++) for (const { keep } of SPLITS) {
    const b = broughtBy(d, keep);
    expect(Number.isInteger(b.mine) && Number.isInteger(b.everybody) && b.mine + b.everybody === b.all).toBe(true);
    if (d > GIFT.least) expect(b.all).toBeGreaterThan(shardsFor(d - 1));
  }
  // What they gave before counts, for the chest and for the light.
  expect(broughtBy(5, 50, 10, 2600)).toMatchObject({ grows: true, light: 2, brighter: true });
  expect([0, 499, 500, 2999, 3000, 24999, 25000].map(lightFor)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  // One payment of $50 can't buy the full light.
  expect(broughtBy(50, 20).light).toBe(2);
  expect([80, 50, 20, 100, 0, "50", null].map(isKeep)).toEqual([true, true, true, false, false, false, false]);
  expect(chestFor(49).id).toBe("gold");
  expect(chestOfSize(SHARDS.chest).id).toBe("wood");
  expect(chestOfSize(500).id).toBe("crystal");
});

test("an amount somebody types", () => {
  expect(["5", " $20 ", "35.00", "500"].map(readAmount)).toEqual([5, 20, 35, 500]);
  for (const no of ["", "4", "501", "5.50", "1,000", "-5", "ten", "5e2", "0x10"]) expect(readAmount(no)).toBeNull();
});

test("only the server can touch gifts, and every change says which row", () => {
  for (const [, name] of first.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(first).toContain(`'${name}(`);
  for (const [, name] of sql.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(sql.includes(`'${name}(`) || sql.includes(`REVOKE ALL ON FUNCTION public.${name}(`)).toBe(true);
  for (const [, table] of sql.matchAll(/CREATE TABLE IF NOT EXISTS public\.(\w+)/g)) {
    expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    expect(sql).toContain(`REVOKE ALL ON public.${table} FROM anon, authenticated`);
  }
  for (const [c] of sql.replace(/--.*$/gm, "").matchAll(/\b(?:UPDATE public\.\w+(?:\s+AS)?(?:\s+\w+)? SET|DELETE FROM)\b[^;$]*/g)) expect(c).toMatch(/\bWHERE\b/);
});

test("nothing on a page calls it a donation", () => {
  for (const f of ["src/routes/give.tsx", "src/lib/gifts.ts", "src/components/give/GiveLink.tsx", "src/routes/terms.tsx"]) {
    expect(readFileSync(f, "utf8").replace(/\/\*\*[\s\S]*?\*\/|\/\/.*$/gm, "")).not.toMatch(/donat/i);
  }
});

// ── A stand-in for Stripe ────────────────────────────────────────────────
const USER = "00000000-0000-4000-8000-00000000000a", GIFT_ID = "10000000-0000-4000-8000-00000000000a", SECRET = "whsec_test";
const about = { prism: "gift", gift: GIFT_ID, user: USER, cents: "1500", name: "yes", keep: "20" };
let things: Record<string, unknown> = {};
let asked: { method: string; path: string; body: string; once: string | null; key: string | null; version: string | null }[] = [];
const service = Bun.serve({
  port: 0,
  async fetch(req) {
    const u = new URL(req.url), path = u.pathname.replace("/v1/", "");
    asked.push({ method: req.method, path: path + u.search, body: await req.text(), once: req.headers.get("idempotency-key"), key: req.headers.get("authorization"), version: req.headers.get("stripe-version") });
    const found = things[`${req.method} ${path}`] ?? things[path];
    if (typeof found === "function") return found(asked.at(-1));
    return found ? Response.json(found) : Response.json({ error: { type: "invalid_request_error", code: "resource_missing", message: "No such thing" } }, { status: 404 });
  },
});
const was = { ...process.env };
afterAll(() => { service.stop(true); for (const k of ["STRIPE_API_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k]; });

let calls: [string, Record<string, unknown>][] = [];
let isNew = true;
const db: Db = async (what, args) => { calls.push([what, args]); return isNew as never; };
beforeEach(() => {
  things = { disputes: { data: [] } }; asked = []; calls = []; isNew = true;
  Object.assign(process.env, { STRIPE_API_URL: `http://localhost:${service.port}`, STRIPE_SECRET_KEY: "rk_test_x", STRIPE_WEBHOOK_SECRET: SECRET });
});
const sign = (body: string, at = Math.floor(Date.now() / 1000), secret = SECRET) => `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${body}`).digest("hex")},v0=abc`;
const notice = (type: string, object: object, { live = false, header }: { live?: boolean; header?: string } = {}) => {
  const body = JSON.stringify({ type, livemode: live, data: { object } });
  return stripeNotice(new Request("https://x/hook", { method: "POST", body, headers: { "stripe-signature": header ?? sign(body) } }), db);
};
const paidIntent = { id: "pi_1", amount_received: 1500, latest_charge: { amount: 1500, amount_refunded: 0, disputed: false } };

test("the key says which mode it is, and both are needed", () => {
  expect(giftMode({ STRIPE_SECRET_KEY: "rk_live_1", STRIPE_WEBHOOK_SECRET: "w" })).toBe("live");
  expect(giftMode({ STRIPE_SECRET_KEY: " sk_test_1 ", STRIPE_WEBHOOK_SECRET: "w" })).toBe("test");
  for (const env of [{}, { STRIPE_SECRET_KEY: "rk_live_1" }, { STRIPE_WEBHOOK_SECRET: "w" }, { STRIPE_SECRET_KEY: "pk_live_1", STRIPE_WEBHOOK_SECRET: "w" }]) expect(giftMode(env)).toBe("off");
});

test("a signature counts only when it's Stripe's, for these words, and new", () => {
  const now = Date.now(), at = Math.floor(now / 1000);
  expect(signedByStripe("{}", sign("{}", at), SECRET, now)).toBe(true);
  // While the secret is being changed there are two, and one of them is ours.
  expect(signedByStripe("{}", `t=${at},v1=${"0".repeat(64)},${sign("{}", at).split(",")[1]}`, SECRET, now)).toBe(true);
  for (const bad of [null, "", "nonsense", `t=${at}`, sign("{ }", at), sign("{}", at, "other"), sign("{}", at - 301), sign("{}", at + 301), sign("{}", at).replace("v1", "v0"), `t=${at},v1=zz`]) {
    expect(signedByStripe("{}", bad, SECRET, now)).toBe(false);
  }
  expect(signedByStripe("{}", sign("{}", at, ""), "", now)).toBe(false);
});

test("a notice nobody signed does nothing", async () => {
  things["checkout/sessions/cs_1"] = { id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: "pi_1", livemode: false, metadata: about };
  expect((await notice("checkout.session.completed", { id: "cs_1", mode: "payment" }, { header: sign("other") })).status).toBe(400);
  expect(asked).toEqual([]); expect(calls).toEqual([]);
  delete process.env.STRIPE_WEBHOOK_SECRET;
  expect((await notice("checkout.session.completed", { id: "cs_1", mode: "payment" })).status).toBe(503);
});

test("a paid gift counts by what Stripe answers, not by what the notice says", async () => {
  things["checkout/sessions/cs_1"] = { id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: "pi_1", livemode: false, metadata: about };
  things["payment_intents/pi_1"] = paidIntent;
  expect((await notice("checkout.session.completed", { id: "cs_1", mode: "payment", metadata: { ...about, cents: "50000" } })).status).toBe(200);
  expect(calls[0]).toEqual(["take_gift", { _id: GIFT_ID, _user: USER, _payment: "cs_1", _charge: "pi_1", _weekly: null, _starts: false, _cents: 1500, _live: false, _show: true, _keep: 20 }]);
  expect(calls[1]).toEqual(["settle_gift", { _charge: "pi_1", _back: 0, _all: 1500 }]);
});

test("what isn't paid, isn't ours or isn't from this mode counts for nothing", async () => {
  const s = { id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: "pi_1", livemode: false, metadata: about };
  for (const no of [{ ...s, payment_status: "unpaid" }, { ...s, metadata: {} }, { ...s, metadata: { ...about, prism: "other" } }, { ...s, metadata: { ...about, cents: "100" } }, { ...s, metadata: { ...about, user: "me" } }, { ...s, metadata: { ...about, keep: "100" } }]) {
    things["checkout/sessions/cs_1"] = no;
    expect((await notice("checkout.session.completed", { id: "cs_1", mode: "payment" })).status).toBe(200);
  }
  things["checkout/sessions/cs_1"] = s;
  expect((await notice("checkout.session.completed", { id: "cs_1", mode: "payment" }, { live: true })).status).toBe(200);
  // The first payment of a weekly gift comes with its bill.
  expect((await notice("checkout.session.completed", { id: "cs_1", mode: "subscription" })).status).toBe(200);
  expect((await notice("checkout.session.completed", { id: "../refunds", mode: "payment" })).status).toBe(200);
  expect(calls).toEqual([]);
});

test("a week that's paid counts, and says when the next one is", async () => {
  things["invoices/in_1"] = { id: "in_1", status: "paid", amount_paid: 1500, currency: "usd", billing_reason: "subscription_create", livemode: false,
    parent: { subscription_details: { subscription: "sub_1", metadata: about } }, payments: { data: [{ status: "paid", payment: { payment_intent: "pi_1" } }] } };
  things["subscriptions/sub_1"] = { id: "sub_1", status: "active", livemode: false, metadata: about, items: { data: [{ current_period_end: 1798800000 }] } };
  things["payment_intents/pi_1"] = paidIntent;
  expect((await notice("invoice.paid", { id: "in_1" })).status).toBe(200);
  expect(calls.map(([w]) => w)).toEqual(["take_gift", "keep_weekly", "settle_gift"]);
  expect(calls[0][1]).toMatchObject({ _payment: "in_1", _charge: "pi_1", _weekly: "sub_1", _starts: true, _show: true });
  expect(calls[1][1]).toMatchObject({ _id: "sub_1", _state: "active", _next: new Date(1798800000000).toISOString() });
  // Later weeks aren't news for the feed.
  things["invoices/in_1"] = { ...(things["invoices/in_1"] as object), billing_reason: "subscription_cycle" };
  calls = []; isNew = false;
  await notice("invoice.paid", { id: "in_1" });
  expect(calls.map(([w]) => w)).toEqual(["take_gift", "keep_weekly"]);
  expect(calls[0][1]).toMatchObject({ _starts: false, _show: false });
  // A bill for nothing, and one from another product of the same account.
  calls = [];
  things["invoices/in_2"] = { ...(things["invoices/in_1"] as object), amount_paid: 0 };
  things["invoices/in_4"] = { ...(things["invoices/in_1"] as object), billing_reason: "subscription_update" };
  things["invoices/in_5"] = { ...(things["invoices/in_1"] as object), amount_paid: 500 };
  things["invoices/in_3"] = { ...(things["invoices/in_1"] as object), parent: null };
  await notice("invoice.paid", { id: "in_2" }); await notice("invoice.paid", { id: "in_3" }); await notice("invoice.paid", { id: "in_4" }); await notice("invoice.paid", { id: "in_5" });
  expect(calls).toEqual([]);
});

test("money that goes back: refunds and disputes together, and never more than was paid", async () => {
  const back = async (refunded: number, disputes: { amount: number; status: string }[]) => {
    calls = [];
    things["payment_intents/pi_1"] = { ...paidIntent, latest_charge: { ...paidIntent.latest_charge, amount_refunded: refunded } };
    things.disputes = { data: disputes };
    await notice("charge.refunded", { id: "ch_1", payment_intent: "pi_1" });
    return calls[0]?.[1]._back;
  };
  expect(await back(0, [])).toBe(0);
  expect(await back(500, [])).toBe(500);
  expect(await back(0, [{ amount: 1500, status: "needs_response" }])).toBe(1500);
  expect(await back(0, [{ amount: 1500, status: "lost" }])).toBe(1500);
  expect(await back(0, [{ amount: 1500, status: "won" }])).toBe(0);
  expect(await back(0, [{ amount: 1500, status: "warning_needs_response" }])).toBe(0);
  expect(await back(1000, [{ amount: 1500, status: "under_review" }])).toBe(1500);
  calls = [];
  for (const type of ["refund.updated", "refund.failed", "charge.dispute.created", "charge.dispute.closed"]) await notice(type, { id: "x_1", payment_intent: "pi_1" });
  expect(calls).toHaveLength(4);
  await notice("charge.refunded", { id: "ch_2", payment_intent: null });
  expect(calls).toHaveLength(4);
});

test("when it couldn't be done, Stripe is told to send it again", async () => {
  const log = console.error; console.error = () => {};
  expect((await notice("checkout.session.completed", { id: "cs_gone", mode: "payment" })).status).toBe(500);
  console.error = log;
  expect((await notice("customer.created", { id: "cus_1" })).status).toBe(200);
});

test("how a weekly gift stands", async () => {
  expect(["active", "trialing", "past_due", "unpaid", "canceled", "incomplete_expired", "incomplete"].map(weeklyState)).toEqual(["active", "active", "failing", "failing", "ended", "ended", null]);
  things["subscriptions/sub_1"] = { id: "sub_1", status: "past_due", livemode: false, metadata: about, items: { data: [{}] } };
  await notice("customer.subscription.updated", { id: "sub_1" });
  expect(calls[0]).toEqual(["keep_weekly", { _id: "sub_1", _user: USER, _cents: 1500, _live: false, _state: "failing", _next: null }]);
  // One they end on Stripe's own page isn't charged again, so for the game it has ended.
  things["subscriptions/sub_1"] = { ...(things["subscriptions/sub_1"] as object), status: "active", cancel_at_period_end: true };
  await notice("customer.subscription.updated", { id: "sub_1" });
  expect(calls[1][1]._state).toBe("ended");
});

test("stopping one, also when Stripe has stopped it already", async () => {
  const s = { id: "sub_1", status: "canceled", livemode: false, metadata: about, items: { data: [{}] } };
  things["DELETE subscriptions/sub_1"] = s;
  await stopWeekly("sub_1", db);
  expect(asked[0]).toMatchObject({ method: "DELETE", path: "subscriptions/sub_1" });
  expect(calls[0][1]).toMatchObject({ _state: "ended" });
  things = { "GET subscriptions/sub_1": s }; calls = [];
  await stopWeekly("sub_1", db);
  expect(calls[0][1]).toMatchObject({ _state: "ended" });
});

const start = { id: GIFT_ID, user: USER, email: "a@example.com", dollars: 15, often: "once" as const, keep: 50 as const, name: false, site: "https://www.prismchess.app" };
test("what the payment page is asked for", () => {
  const once = Object.fromEntries(formOf(checkoutFor(start)));
  expect(once).toMatchObject({
    mode: "payment", "line_items[0][price_data][unit_amount]": "1500", "line_items[0][price_data][currency]": "usd", "line_items[0][price_data][tax_behavior]": "inclusive",
    "line_items[0][price_data][product_data][tax_code]": "txcd_10105001", "managed_payments[enabled]": "true", "metadata[cents]": "1500", "metadata[name]": "no", "metadata[keep]": "50",
    "line_items[0][price_data][product_data][description]": "Your own chest filled up, 2,250 bonus shards for you and 2,250 for everyone",
    success_url: `https://www.prismchess.app/give?thanks=${GIFT_ID}`, cancel_url: "https://www.prismchess.app/give",
  });
  expect(Object.keys(once).some((k) => k.includes("recurring") || k.startsWith("subscription_data"))).toBe(false);
  const weekly = Object.fromEntries(formOf(checkoutFor({ ...start, often: "weekly" })));
  expect(weekly).toMatchObject({ mode: "subscription", "line_items[0][price_data][recurring][interval]": "week", "subscription_data[metadata][gift]": GIFT_ID });
  expect(aboutGift(Object.fromEntries(Object.entries(weekly).flatMap(([k, v]) => { const m = /^subscription_data\[metadata\]\[(\w+)\]$/.exec(k); return m ? [[m[1], v]] : []; })))).toEqual({ gift: GIFT_ID, user: USER, cents: 1500, name: false, keep: 50 });
  expect(JSON.stringify(once) + JSON.stringify(weekly)).not.toMatch(/donat/i);
});

test("the payment page opens once for a gift, and never without the tax service when it's real", async () => {
  things["checkout/sessions"] = { url: "https://checkout.stripe.com/c/1" };
  expect(await startCheckout(start)).toBe("https://checkout.stripe.com/c/1");
  expect(asked[0]).toMatchObject({ method: "POST", once: `gift-${GIFT_ID}`, key: "Bearer rk_test_x", version: "2025-03-31.basil" });
  const no = (a: { body: string }) => a.body.includes("managed_payments") ? Response.json({ error: { type: "invalid_request_error", message: "Not enabled", param: "managed_payments[enabled]" } }, { status: 400 }) : Response.json({ url: "https://checkout.stripe.com/c/2" });
  things["checkout/sessions"] = no;
  expect(await startCheckout(start)).toBe("https://checkout.stripe.com/c/2");
  process.env.STRIPE_SECRET_KEY = "rk_live_x";
  await expect(startCheckout(start)).rejects.toThrow("Not enabled");
  things["checkout/sessions"] = { url: "javascript:alert(1)" };
  await expect(startCheckout(start)).rejects.toThrow();
});
