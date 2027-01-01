// Runs on its own, from npcs.test.ts.
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { ideasOf, triedOf, withNote } from "../../src/lib/npc-voice";
import { npcOf } from "../../src/lib/npcs";

const jester = npcOf("jester");
const id = "00000000-0000-4000-8000-0000000000aa";
const target = "00000000-0000-4000-8000-0000000000bb";
const old = "First.";
const one = "The Rook hid until the map was gone.";
const two = "Nobody told the King about the empty corner.";
const three = "Black counted the Pawns and then stopped.";

type Row = Record<string, any>;
const sent: { method: string; path: string; body: any }[] = [];
let row: Row;
let writes = 0, looks = 0;
let checkOk = true, triesOpen = true;
let plan: {
  writes: (unknown | "fail")[];
  looks: (unknown | "fail")[];
};

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });
const wantsOne = (init: any, input: any) => {
  const headers = new Headers(init.headers ?? input.headers ?? {});
  return (headers.get("accept") ?? "").includes("object");
};
const passAll = (lines: string[]) => ({ lines: lines.map((_, i) => ({ n: i + 1, true: true, new: true, kind: true })) });
const reply = (content: unknown) => json({
  id: "x", object: "chat.completion", created: 1, model: "m",
  choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(content) } }],
  usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
});

beforeAll(() => {
  Object.assign(process.env, { SUPABASE_URL: "http://db.test", SUPABASE_SERVICE_ROLE_KEY: "test", LOVABLE_API_KEY: "test" });
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const url = new URL(typeof input === "string" ? input : (input.url ?? input));
    const method = init.method ?? input.method ?? "GET";
    const body = init.body ? JSON.parse(init.body) : null;
    if (url.host !== "db.test") {
      if (body?.messages?.[0]?.content === (await import("../../src/lib/npc-voice")).CHECKER) return reply({ ok: checkOk, wrong: checkOk ? "" : "It would fit any post." });
      const model = String(body?.model ?? "");
      if (model.includes("gpt") || model.includes("luna")) {
        const next = plan.looks[looks++] ?? "fail";
        if (next === "fail") return json({ error: "checker down" }, 500);
        return reply(next);
      }
      const next = plan.writes[writes++] ?? "fail";
      if (next === "fail") return json({ error: "writer down" }, 500);
      return reply(next);
    }
    const path = url.pathname.replace("/rest/v1/", "");
    const oneRow = wantsOne(init, input);
    if (method !== "GET") sent.push({ method, path, body });
    if (path === "rpc/take_rate_limit") return json(triesOpen);
    if (path === "npc_replies") {
      if (method === "PATCH") {
        row = { ...row, ...body };
        return oneRow ? json(row) : json([row]);
      }
      return oneRow ? json(row) : json([row]);
    }
    if (path === "published_games") return oneRow ? json({ name: "Snow", description: "", design: {} }) : json([{ name: "Snow", description: "", design: {} }]);
    if (path === "npc_voices" || path === "npc_rules" || path === "game_comments") return json([]);
    return json([]);
  }) as typeof fetch;
});

beforeEach(() => {
  sent.length = 0;
  writes = 0;
  looks = 0;
  checkOk = true; triesOpen = true;
  row = {
    id, npc_id: jester.id, kind: "game", target_id: target, draft: old, body: old, liked: false,
    why: withNote("", "Shorter", ["Old A", "Old B", "Old C"]), note: null, options: null, status: "waiting",
    facts: "Black won.", title: null, player_id: null, round: 0, picked: null,
  };
  plan = { writes: [], looks: [] };
});

test("three checked ideas are saved for the staff to pick from", async () => {
  const { sayAgain } = await import("../../src/lib/npcs.server");
  plan = {
    writes: [{ small: false, lines: [one, two, three] }],
    looks: [passAll([one, two, three])],
  };
  expect(await sayAgain(id, "Another angle")).toEqual([one, two, three]);
  expect(row.body).toBe(one);
  expect(ideasOf(row.why)).toEqual([one, two, three]);
  expect(triedOf(row.why).flat()).toContain("Old A");
  expect(sent.filter((s) => s.path === "rpc/take_rate_limit").map((s) => [s.body._key, s.body._max])).toEqual([["npc:owner-try", 60]]);
  // Every choice still needs the original checker; no failure replaces the waiting body.
  checkOk = false;
  plan = { writes: [{ small: false, lines: ["The Bishop waited by the far door."] }, { small: false, lines: ["The Bishop waited by the far door."] }], looks: [passAll([one]), passAll([one])] };
  writes = 0; looks = 0;
  await expect(sayAgain(id, "Something useful")).rejects.toThrow();
  expect(row.body).toBe(one);
  triesOpen = false;
  const before = writes;
  await expect(sayAgain(id, "Try once more")).rejects.toThrow("all 60 tries for today");
  expect(writes).toBe(before);
});

test("a later generation failure still saves the ideas that already passed", async () => {
  const { sayAgain } = await import("../../src/lib/npcs.server");
  plan = {
    writes: [{ small: false, lines: [one] }, "fail"],
    looks: [passAll([one])],
  };
  expect(await sayAgain(id, "Another angle")).toEqual([one]);
  expect(row.body).toBe(one);
  expect(ideasOf(row.why)).toEqual([one]);
  expect(sent.some((s) => s.path === "npc_replies" && s.method === "PATCH")).toBe(true);
});

test("a generation failure with no accepted idea still throws", async () => {
  const { sayAgain } = await import("../../src/lib/npcs.server");
  plan = { writes: ["fail"], looks: [] };
  await expect(sayAgain(id, "Another angle")).rejects.toThrow();
  expect(row.body).toBe(old);
  expect(sent.some((s) => s.path === "npc_replies" && s.method === "PATCH")).toBe(false);
});

test("a checker failure with no accepted idea is reported as a checker failure", async () => {
  const { sayAgain } = await import("../../src/lib/npcs.server");
  plan = {
    writes: [{ small: false, lines: [one, two, three] }, { small: false, lines: [one, two, three] }],
    looks: ["fail", "fail"],
  };
  try {
    await sayAgain(id, "Another angle");
    throw new Error("expected a checker failure");
  } catch (e) {
    expect(String(e)).toContain("Couldn't check those lines");
    expect(String(e)).not.toContain("nothing better");
  }
  expect(row.body).toBe(old);
  expect(ideasOf(row.why)).toEqual(["Old A", "Old B", "Old C"]);
});

test("a later checker failure keeps the ideas that already passed", async () => {
  const { sayAgain } = await import("../../src/lib/npcs.server");
  plan = {
    writes: [{ small: false, lines: [one] }, { small: false, lines: [two, three] }],
    looks: [passAll([one]), "fail"],
  };
  expect(await sayAgain(id, "Another angle")).toEqual([one]);
  expect(row.body).toBe(one);
  expect(ideasOf(row.why)).toEqual([one]);
});
