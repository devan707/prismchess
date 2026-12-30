// Run with: bun test
import { afterAll, beforeEach, expect, test } from "bun:test";
import { generateText } from "ai";
import { readdirSync, readFileSync } from "node:fs";
import { aiKey, askAi, type AiJob } from "../src/lib/ai-gateway.server";
import { drawBlackOf, drawOne } from "../src/lib/drawing.server";

const NAMES = ["AI_THROUGH", "LOVABLE_API_KEY", "OPENAI_API_KEY", "AI_GATEWAY_API_KEY"] as const;
const before = { fetch: globalThis.fetch, env: NAMES.map((n) => process.env[n]) };
afterAll(() => { globalThis.fetch = before.fetch; NAMES.forEach((n, i) => { if (before.env[i] === undefined) delete process.env[n]; else process.env[n] = before.env[i]; }); });
beforeEach(() => { for (const n of NAMES) delete process.env[n]; process.env.LOVABLE_API_KEY = "of-lovable"; });
const through = (way: string, name: string, key: string) => { process.env.AI_THROUGH = way; process.env[name] = key; };

/** What leaves the game when the AI is asked to do this. */
async function sentFor(job: AiJob, how: { words: number; temperature?: number }) {
  let sent: { url: string; headers: Headers; body: Record<string, unknown> } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    sent = { url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) };
    return Response.json({ id: "1", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "fine" } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
  }) as unknown as typeof fetch;
  expect((await generateText({ ...askAi(job, how), system: "rules", prompt: "wish", maxRetries: 0 })).text).toBe("fine");
  return sent!;
}
const messages = [{ role: "system", content: "rules" }, { role: "user", content: "wish" }];
const JOBS: Record<AiJob, true> = { wizard: true, check: true, question: true, picture: true, coach: true, guide: true, small: true, moves: true, news: true };
const ALL = Object.keys(JOBS) as AiJob[];

test("with nothing set, every ask goes out exactly as it always did", async () => {
  for (const job of ALL) {
    const luna = job === "check" || job === "question", how = { words: 700, temperature: 0.3 };
    const { url, headers, body } = await sentFor(job, how);
    expect(url).toBe("https://ai.gateway.lovable.dev/v1/chat/completions");
    expect(headers.get("lovable-api-key")).toBe("of-lovable");
    expect(headers.has("authorization")).toBe(false);
    expect(body).toEqual(luna
      ? { model: "openai/gpt-6-luna", max_tokens: 700, reasoning_effort: "low", messages }
      : { model: "google/gemini-3-flash-preview", max_tokens: 700, temperature: 0.3, messages });
  }
  expect((await sentFor("coach", { words: 1500 })).body).toEqual({ model: "google/gemini-3-flash-preview", max_tokens: 1500, messages });
});

test("through OpenAI, with his own key and the names it knows", async () => {
  through("openai", "OPENAI_API_KEY", "of-openai");
  expect(aiKey()).toBe("of-openai");
  for (const job of ALL) {
    const { url, headers, body } = await sentFor(job, { words: 700, temperature: 0.3 });
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(headers.get("authorization")).toBe("Bearer of-openai");
    expect(headers.has("lovable-api-key")).toBe(false);
    expect(Object.keys(body).sort()).toEqual(["max_completion_tokens", "messages", "model", "reasoning_effort"]);
    expect(body.model).toMatch(/^gpt-6(\.1)?-(luna|terra)$/);
    expect(body.max_completion_tokens as number).toBeGreaterThanOrEqual(700);
  }
  // A model that thinks needs room for it on top of the answer.
  expect((await sentFor("wizard", { words: 1200 })).body).toMatchObject({ model: "gpt-6.1-terra", max_completion_tokens: 4000, reasoning_effort: "low" });
  expect((await sentFor("small", { words: 20 })).body).toMatchObject({ max_completion_tokens: 20, reasoning_effort: "none" });
});

test("through Vercel, the same models as today", async () => {
  const today = new Map<AiJob, Record<string, unknown>>();
  for (const job of ALL) today.set(job, (await sentFor(job, { words: 700, temperature: 0.3 })).body);
  through("vercel", "AI_GATEWAY_API_KEY", "of-vercel");
  for (const job of ALL) {
    const { url, headers, body } = await sentFor(job, { words: 700, temperature: 0.3 });
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect(headers.get("authorization")).toBe("Bearer of-vercel");
    expect({ ...body, model: String(body.model).replace("gemini-3-flash", "gemini-3-flash-preview") }).toEqual(today.get(job)!);
  }
});

test("a way without its key, or one nobody knows, changes nothing", async () => {
  for (const way of ["openai", "vercel", "toString", " ", "OpenAI "]) {
    process.env.AI_THROUGH = way;
    expect(aiKey()).toBe("of-lovable");
    expect((await sentFor("wizard", { words: 5 })).url).toContain("ai.gateway.lovable.dev");
  }
  delete process.env.LOVABLE_API_KEY;
  expect(aiKey()).toBeUndefined();
});

test("drawings go the same way", async () => {
  const sent: { url: string; headers: Record<string, string>; body: unknown }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => { sent.push({ url, headers: init.headers as Record<string, string>, body: init.body }); return Response.json({ data: [{ b64_json: "UklGRabc" }] }); }) as unknown as typeof fetch;
  await drawOne(aiKey()!, "a frog", 0);
  expect(sent[0].headers).toEqual({ "Content-Type": "application/json", "Lovable-API-Key": "of-lovable", Authorization: "Bearer of-lovable" });
  through("openai", "OPENAI_API_KEY", "of-openai");
  await drawOne(aiKey()!, "a frog", 0);
  await drawBlackOf(aiKey()!, `data:image/webp;base64,${btoa("RIFF")}`);
  expect(sent.slice(1).map((s) => s.url)).toEqual(["https://api.openai.com/v1/images/generations", "https://api.openai.com/v1/images/edits"]);
  expect(sent[1].headers).toEqual({ "Content-Type": "application/json", Authorization: "Bearer of-openai" });
  const [was, now] = sent.map((s) => (typeof s.body === "string" ? JSON.parse(s.body) : null));
  expect(now).toEqual({ ...was, model: "gpt-image-2.5-flare" });
  expect((sent[2].body as FormData).get("model")).toBe("gpt-image-2.5-flare");
  expect((sent[2].body as FormData).get("quality")).toBe("low");
});

test("nothing in the game asks the AI any other way", () => {
  const files = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
  const by = (words: RegExp) => files.filter((f) => words.test(readFileSync(`src/${f}`, "utf8"))).sort();
  // The test copy's own door closes on January 12 and only knows Lovable.
  expect(by(/ai\.gateway\.lovable|api\.openai\.com|ai-gateway\.vercel/)).toEqual(["lib/ai-gateway.server.ts", "lib/ai-trial.ts"]);
  expect(by(/LOVABLE_API_KEY/)).toEqual(["lib/ai-gateway.server.ts", "lib/email.server.ts", "routes/api/public/hooks/ai-trial.ts"]);
});
