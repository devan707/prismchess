// Runs on its own, from npc-teach.test.ts.
import { beforeAll, expect, test } from "bun:test";
import { standardDesign } from "../../src/game/standard";
import { taughtTo } from "../../src/lib/npc-book.server";
import { VOICES } from "../../src/lib/npc-voices";
import { npcOf } from "../../src/lib/npcs";

const jester = npcOf("jester"), mine = { how: "Like a pirate.", likes: "ships", cold: "land", lines: "Arr.\nAhoy." };
// The database and the AI, as far as the server sees them.
const sent: { method: string; path: string; body: any }[] = [];
let missing = false, line = "Snow won. Cold.", open = true;
const row = { id: "00000000-0000-4000-8000-0000000000aa", npc_id: jester.id, kind: "game", target_id: "00000000-0000-4000-8000-0000000000bb", draft: "First.", body: "First.", why: "", note: null as string | null, options: null, status: "waiting", facts: "Black won." };
beforeAll(() => {
  Object.assign(process.env, { SUPABASE_URL: "http://db.test", SUPABASE_SERVICE_ROLE_KEY: "test", LOVABLE_API_KEY: "test" });
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const url = new URL(typeof input === "string" ? input : (input.url ?? input)), method = init.method ?? input.method ?? "GET", body = init.body ? JSON.parse(init.body) : null;
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
    if (url.host !== "db.test") return json({ id: "x", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(/second|strict/i.test(JSON.stringify(body.messages[0])) && !JSON.stringify(body.messages[0]).includes("You are the") ? { ok: true } : { say: line, sort: "praise" }) } }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } });
    const path = url.pathname.replace("/rest/v1/", "");
    if (method !== "GET") sent.push({ method, path, body });
    if (path === "rpc/take_rate_limit") return json(open);
    if (/^npc_(voices|rules)$/.test(path)) return missing ? json({ message: `relation "public.${path}" does not exist`, code: "42P01" }, 404) : json(path === "npc_rules" ? [{ body: "Kept." }] : [mine]);
    if (path === "npc_replies") return json(method === "PATCH" ? [{ id: row.id }] : [row]);
    if (path === "published_games") return json(url.searchParams.get("select") === "id" ? [{ id: "g1" }] : [{ name: "Snow", description: "", design: standardDesign() }]);
    return json([]);
  }) as typeof fetch;
});
test("without the tables they go by the built-in text and keep working", async () => {
  expect(await taughtTo("jester")).toEqual({ voice: mine, rules: ["Kept."] });
  missing = true;
  expect(await taughtTo("jester")).toEqual({ voice: VOICES.jester, rules: [] });
  missing = false;
  row.note = "The second sentence isn't true.";
  const { memoryOf } = await import("../../src/lib/npcs.server");
  expect((await memoryOf(jester)).lessons[0]?.note).toBe(row.note);
  row.note = null;
});
test("a try-out writes nothing but its own count", async () => {
  const { tryOut } = await import("../../src/lib/npc-teach.server");
  for (const key of ["jester", "blacksmith", "gatekeeper"] as const) {
    sent.length = 0;
    const got = await tryOut(key, mine);
    expect(got).toHaveLength(key === "jester" ? 1 : 3);
    expect(got[0]).toMatchObject({ say: line, sort: "praise" });
    expect(sent.map((s) => [s.path, s.body._key, s.body._max])).toEqual([["rpc/take_rate_limit", "npc:owner-try", 60]]);
  }
}, 60_000);
test("another try changes the waiting line and never posts it", async () => {
  const { tryAgain } = await import("../../src/lib/npc-teach.server");
  sent.length = 0;
  expect(await tryAgain(row.id, "First.", "Too long.")).toEqual({ body: line });
  const saved = sent.filter((s) => s.path !== "rpc/take_rate_limit");
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ method: "PATCH", path: "npc_replies", body: { body: line, why: 'Staff: ["Too long."]' } });
  expect(JSON.stringify(saved[0]!.body)).not.toContain("praise");
  for (const k of ["status", "draft", "decided_by", "post_after"]) expect(saved[0]!.body).not.toHaveProperty(k);
  // Nothing passes: the old one stays.
  sent.length = 0; line = "See www.example.com now.";
  expect(await tryAgain(row.id, "First.", "Too long.")).toEqual({ left: "It has a link." });
  expect(sent.every((s) => s.path === "rpc/take_rate_limit")).toBe(true);
  // All used up.
  open = false;
  await expect(tryAgain(row.id, "First.", "Too long.")).rejects.toThrow("all 60 tries for today");
  open = true; line = "Snow won. Cold.";
});
