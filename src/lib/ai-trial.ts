/** Lets the test copy of the next version use the real AI before that version is live. Only the test
 *  copy has the key: here is just its one-way mark. It shuts by itself on the last day. */
const KEY_MARK = "294d319f70f80be48e45e38dd4e897c231b1274b803a1c1f79b69d77b5bdd2ad";
export const TRIAL_UNTIL = Date.UTC(2027, 0, 12);
/** What it may use, how often a day for everybody together, and the longest answer. */
const MODELS = {
  "google/gemini-3-flash-preview": { what: "ask", most: 300, words: 3000 },
  "google/gemini-2.5-flash-image": { what: "drawing", most: 10, words: 0 },
} as const;
const LONGEST = 200_000;

interface Tools {
  now: number;
  key?: string;
  within: (name: string, most: number) => Promise<boolean>;
  send: typeof fetch;
  /** Another key's mark, for the tests. */
  opens?: string;
}

const mark = async (key: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))), (b) => b.toString(16).padStart(2, "0")).join("");

export async function trialAsk(request: Request, { now, key, within, send, opens = KEY_MARK }: Tools): Promise<Response> {
  // Anyone else finds nothing here.
  const nothing = () => new Response("Not found", { status: 404 });
  const theirs = request.headers.get("x-trial-key");
  if (!key || !theirs || now >= TRIAL_UNTIL || (await mark(theirs)) !== opens) return nothing();
  const text = await request.text();
  if (text.length > LONGEST) return new Response("Too long", { status: 413 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(text) as Record<string, unknown>; } catch { return new Response("Not readable", { status: 400 }); }
  const model = Object.hasOwn(MODELS, String(body?.model)) ? MODELS[body.model as keyof typeof MODELS] : null;
  if (!model || body.stream || Number(body.max_tokens ?? 0) > (model.words || 1e6) || Number(body.n ?? 1) !== 1) return new Response("Not for this", { status: 400 });
  if (!(await within(`ai-trial:${model.what}`, model.most))) return new Response("That's all for today", { status: 429 });
  const res = await send("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST", headers: { "Lovable-API-Key": key, "content-type": "application/json" }, body: text, signal: AbortSignal.timeout(90_000),
  });
  return new Response(res.body, { status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/json", "cache-control": "no-store" } });
}
