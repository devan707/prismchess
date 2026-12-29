import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { TRIAL_UNTIL, trialAsk } from "../src/lib/ai-trial";

const KEY = "a key for this test", opens = createHash("sha256").update(KEY).digest("hex");
const ASK = { model: "google/gemini-3-flash-preview", max_tokens: 1200, messages: [{ role: "user", content: "hi" }] };
function door(body: unknown, { key = KEY as string | null, now = TRIAL_UNTIL - 1, room = true, ai = "secret" } = {}) {
  const sent: { url: string; init: RequestInit }[] = [], counted: [string, number][] = [];
  const send = (async (url: string, init: RequestInit) => { sent.push({ url, init }); return Response.json({ said: "hello" }); }) as unknown as typeof fetch;
  const request = new Request("https://x/", { method: "POST", headers: key === null ? {} : { "x-trial-key": key }, body: typeof body === "string" ? body : JSON.stringify(body) });
  return trialAsk(request, { now, key: ai, send, opens, within: async (n, m) => { counted.push([n, m]); return room; } }).then((res) => ({ res, sent, counted }));
}

test("nobody without the key gets in, and nobody after the last day", async () => {
  for (const o of [{ key: null }, { key: "" }, { key: "guess" }, { now: TRIAL_UNTIL }, { ai: "" }] as const) {
    const { res, sent, counted } = await door(ASK, o);
    expect([res.status, await res.text(), sent.length, counted.length]).toEqual([404, "Not found", 0, 0]);
  }
});

test("with the key it passes the ask on, and never says the game's own key", async () => {
  const { res, sent, counted } = await door(ASK);
  expect(await res.json()).toEqual({ said: "hello" });
  expect(sent.map((s) => s.url)).toEqual(["https://ai.gateway.lovable.dev/v1/chat/completions"]);
  expect(JSON.parse(String(sent[0].init.body))).toEqual(ASK);
  expect(counted).toEqual([["ai-trial:ask", 300]]);
  expect(JSON.stringify([...res.headers])).not.toContain("secret");
});

test("only our two models, short answers, and so many a day", async () => {
  for (const b of [{ ...ASK, model: "openai/gpt-6-sol" }, { ...ASK, model: "toString" }, { ...ASK, max_tokens: 90_000 }, { ...ASK, stream: true }, { ...ASK, n: 5 }, "nothing", "null"]) {
    const { res, sent } = await door(b);
    expect([res.status, sent.length]).toEqual([400, 0]);
  }
  // The test's key doesn't open the real door.
  expect((await trialAsk(new Request("https://x/", { method: "POST", headers: { "x-trial-key": KEY }, body: "{}" }), { now: 0, key: "secret", send: fetch, within: async () => true })).status).toBe(404);
  expect((await door("x".repeat(200_001))).res.status).toBe(413);
  const full = await door(ASK, { room: false });
  expect([full.res.status, full.sent.length]).toEqual([429, 0]);
  expect((await door({ model: "google/gemini-2.5-flash-image", modalities: ["image", "text"], messages: [] })).counted).toEqual([["ai-trial:drawing", 10]]);
});
