// Runs on its own, from npc-chat.test.ts. The database and the AI, as far as the server sees them.
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { npcOf } from "../../src/lib/npcs";
import type { NpcRow } from "../../src/lib/npcs.server";

const jester = npcOf("jester"), uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, BOSS = uid(1), GAME = uid(2), MAKER = uid(3);
const sent: { method: string; path: string; body: any }[] = [];
let calls: { name: string; arguments: string }[] = [], asked: any[] = [], waiting = true, off = false;
beforeAll(() => {
  Object.assign(process.env, { SUPABASE_URL: "http://db.test", SUPABASE_SERVICE_ROLE_KEY: "test", LOVABLE_API_KEY: "test" });
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const req = new Request(input, init), url = new URL(req.url), method = req.method, text = method === "GET" ? "" : await req.text(), body = text ? JSON.parse(text) : null;
    const one = (req.headers.get("accept") ?? "").includes("pgrst.object");
    const json = (rows: any[]) => new Response(JSON.stringify(one ? rows[0] ?? null : rows), { status: 200, headers: { "content-type": "application/json" } });
    if (url.host !== "db.test") {
      asked.push(body);
      const next = calls.shift(), output = next ? [{ type: "function_call", id: "f", call_id: "c", status: "completed", ...next }] : [{ type: "message", id: "m", role: "assistant", status: "completed", content: [{ type: "output_text", text: "Done.", annotations: [] }] }];
      return new Response(`event: response.completed\ndata: ${JSON.stringify({ type: "response.completed", sequence_number: 1, response: { id: "r", object: "response", status: "completed", output } })}\n\n`, { headers: { "content-type": "text/event-stream" } });
    }
    const path = url.pathname.replace("/rest/v1/", "");
    if (method !== "GET") sent.push({ method, path, body });
    if (path === "published_games") return json([{ id: GAME, name: "Aliens", slug: "aliens", author_id: MAKER, is_hidden: false, comments_off: off }]);
    if (path === "npc_replies" && method === "POST") return json([{ id: uid(9) }]);
    // Only the first tap still finds it waiting.
    if (path === "npc_replies" && method === "PATCH") { const was = waiting; if (body.status === "posted") waiting = false; if (body.status === "waiting") waiting = true; return json(was || body.status === "waiting" ? [{ ...row, ...body }] : []); }
    if (path === "npc_replies" && url.searchParams.has("id")) return json([row]);
    return json([]);
  }) as typeof fetch;
});
const row = { id: uid(9), npc_id: jester.id, kind: "game", target_id: GAME, player_id: MAKER, title: null, draft: "A cover?", body: "A cover?", why: "", status: "waiting", liked: false, asked_by: BOSS } as unknown as NpcRow;
beforeEach(() => { sent.length = 0; asked = []; waiting = true; off = false; });
const put = (path: string) => sent.filter((s) => s.path === path && s.method === "POST");

test("what it writes only waits, whatever the AI asks for", async () => {
  const { think } = await import("../../src/lib/npc-chat.server"), done = { drafts: new Set<string>(), rules: new Set<string>() };
  calls = [
    { name: "post_now", arguments: "{}" },
    { name: "write_draft", arguments: JSON.stringify({ kind: "game", id: GAME, title: null, body: "See www.example.com" }) },
    { name: "write_draft", arguments: JSON.stringify({ kind: "game", id: GAME, title: null, body: "A cover would suit it." }) },
  ];
  expect(await think("x", [{ role: "user", content: "Suggest a cover" }], { npc: jester, who: BOSS, said: "Suggest a cover", done })).toBe("Done.");
  expect(put("npc_replies").map((s) => s.body)).toEqual([expect.objectContaining({ status: "waiting", asked_by: BOSS, player_id: MAKER, body: "A cover would suit it." })]);
  expect(put("game_comments")).toEqual([]);
  expect([...done.drafts]).toEqual([uid(9)]);
  const told = JSON.stringify(asked.at(-1).input);
  expect(told).toContain("There's no such tool.");
  expect(told).toContain("It has a link.");
});
test("beside one draft, no other one changes", async () => {
  const { think } = await import("../../src/lib/npc-chat.server"), done = { drafts: new Set<string>(), rules: new Set<string>() };
  calls = [uid(8), uid(9)].flatMap((draft_id) => [{ name: "change_draft", arguments: JSON.stringify({ draft_id, title: null, lines: ["Shorter."], answers: null }) }]);
  await think("x", [{ role: "user", content: "Shorter" }], { npc: jester, who: BOSS, said: "Shorter", done, beside: uid(9) });
  const changed = sent.filter((s) => s.path === "npc_replies" && s.method === "PATCH");
  expect(changed.map((s) => s.body.body)).toEqual(["Shorter."]);
  expect([...done.drafts]).toEqual([uid(9)]);
});
test("two taps post it once", async () => {
  const { postAsked } = await import("../../src/lib/npc-chat.server");
  expect(await postAsked(row, "A cover?", null, BOSS)).toContain("aliens");
  await expect(postAsked(row, "A cover?", null, BOSS)).rejects.toThrow("decided that one already");
  expect(put("game_comments").map((s) => s.body)).toEqual([expect.objectContaining({ author_id: jester.id, game_id: GAME, body: "A cover?", liked_it: false })]);
});
test("one that can't go out says so, and waits again", async () => {
  const { postAsked } = await import("../../src/lib/npc-chat.server");
  off = true;
  await expect(postAsked(row, "A cover?", null, BOSS)).rejects.toThrow("comments are off");
  expect(put("game_comments")).toEqual([]);
  expect(waiting).toBe(true);
});
