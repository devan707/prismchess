// Runs on its own, from npc-assign.test.ts.
import { beforeAll, expect, test } from "bun:test";
import { BUG_PASSED } from "../../src/lib/bug-sort";
import { npcOf } from "../../src/lib/npcs";

const blacksmith = npcOf("blacksmith");
const ticket = "00000000-0000-4000-8000-0000000000a1";
const player = "00000000-0000-4000-8000-0000000000b1";
const staff = "00000000-0000-4000-8000-0000000000c1";
const replyId = "00000000-0000-4000-8000-0000000000d1";

type Row = Record<string, any>;
const sent: { method: string; path: string; body: any }[] = [];
let replies: Row[] = [];
let ticketRow: Row = {
  id: ticket,
  user_id: player,
  topic: "bug",
  message: "The rook vanished after I moved it.",
  status: "open",
  support_answers: [],
};
let answers: Row[] = [];
let notices: Row[] = [];

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

const wantsOne = (init: any, input: any) => {
  const headers = new Headers(init.headers ?? input.headers ?? {});
  return (headers.get("accept") ?? "").includes("object");
};
const oneOrMany = (row: unknown, one: boolean) => json(one ? row : Array.isArray(row) ? row : [row]);

beforeAll(() => {
  Object.assign(process.env, {
    SUPABASE_URL: "http://db.test",
    SUPABASE_SERVICE_ROLE_KEY: "test",
  });
  delete process.env.LOVABLE_API_KEY;
  globalThis.fetch = (async (input: any, init: any = {}) => {
    const url = new URL(typeof input === "string" ? input : (input.url ?? input));
    const method = init.method ?? input.method ?? "GET";
    const body = init.body ? JSON.parse(init.body) : null;
    if (url.host !== "db.test") return json({ error: "blocked" }, 500);
    const path = url.pathname.replace("/rest/v1/", "");
    const one = wantsOne(init, input);
    if (method !== "GET") sent.push({ method, path, body });

    if (path === "rpc/take_rate_limit") return json(true);
    if (url.pathname.includes("/storage/")) return json({ message: "not found" }, 404);

    if (path === "support_messages") {
      if (method === "PATCH") {
        ticketRow = { ...ticketRow, ...body };
        return oneOrMany(ticketRow, one);
      }
      const select = url.searchParams.get("select") ?? "";
      const row = select.includes("support_answers") ? { ...ticketRow, support_answers: answers } : ticketRow;
      return oneOrMany(row, one);
    }
    if (path === "npc_replies") {
      if (method === "POST") {
        const row = {
          id: replyId,
          npc_id: blacksmith.id,
          kind: body.kind,
          target_id: body.target_id,
          player_id: body.player_id,
          draft: body.draft,
          body: body.body,
          liked: false,
          why: body.why,
          status: body.status,
          post_after: body.post_after ?? null,
          decided_by: null,
          decided_at: null,
          posted_at: null,
          asked_person_at: null,
          created_at: new Date().toISOString(),
          round: body.round ?? 0,
          options: body.options ?? null,
          picked: null,
        };
        replies = [row];
        return oneOrMany(row, one);
      }
      if (method === "PATCH") {
        replies = replies.map((r) => ({ ...r, ...body }));
        return oneOrMany(replies[0] ?? null, one);
      }
      return one ? json(replies[0] ?? null) : json(replies);
    }
    if (path === "support_answers") {
      if (method === "POST") {
        answers = [{ id: "ans", ...body }];
        ticketRow = { ...ticketRow, support_answers: answers };
        return oneOrMany(answers[0], one);
      }
      return json(answers);
    }
    if (path === "notifications") {
      if (method === "POST") {
        notices.push(body);
        return oneOrMany(body, one);
      }
      return json(notices);
    }
    if (path === "blocks") return json([]);
    if (path === "profiles") return json([{ id: player, answer_email_opt_in: false, message_email_opt_in: false, tos_version: "" }]);
    return json([]);
  }) as typeof fetch;
});

test("assign drafts a bug reply and does not send it", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  sent.length = 0;
  answers = [];
  notices = [];
  replies = [];
  ticketRow = { ...ticketRow, status: "open", support_answers: [] };
  const draft = await draftAssigned("support", ticket);
  expect(draft.reply).toBe(BUG_PASSED);
  expect(draft.reply.toLowerCase()).not.toContain("fixed");
  expect(draft.asked).toContain("rook vanished");
  expect(draft.status).toBe("waiting");
  expect(draft.posted).toBe(false);
  expect(ticketRow.status).toBe("open");
  expect(answers).toEqual([]);
  expect(notices).toEqual([]);
  expect(sent.some((s) => s.path === "support_answers" || s.path === "notifications")).toBe(false);
  expect(sent.some((s) => s.path === "support_messages" && s.method === "PATCH")).toBe(false);
  const wrote = sent.filter((s) => s.path === "npc_replies");
  expect(wrote.length).toBeGreaterThan(0);
  expect(wrote.every((s) => s.body.status !== "posted" && s.body.status !== "ready")).toBe(true);
});

test("a second assign shows the same draft instead of writing another", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  sent.length = 0;
  const again = await draftAssigned("support", ticket);
  expect(again.existing).toBe(true);
  expect(again.reply).toBe(BUG_PASSED);
  expect(sent.filter((s) => s.path === "npc_replies" && s.method === "POST")).toHaveLength(0);
});

test("send posts as the Blacksmith on the NPC answer path", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  sent.length = 0;
  answers = [];
  notices = [];
  ticketRow = { ...ticketRow, status: "open", support_answers: [] };
  const posted = await sendAssigned(replyId, BUG_PASSED, staff);
  expect(posted.posted).toBe(true);
  const answer = sent.find((s) => s.path === "support_answers" && s.method === "POST");
  expect(answer?.body.sent_by).toBe(blacksmith.id);
  expect(answer?.body.body).toBe(BUG_PASSED);
  expect(answer?.body.sent_by).not.toBe(staff);
  const notice = sent.find((s) => s.path === "notifications" && s.method === "POST");
  expect(notice?.body.link).toBe(`/answers/${replyId}`);
  expect(notice?.body.title).toContain("Blacksmith");
  expect(notice?.body.title).toContain("NPC");
  expect(ticketRow.status).toBe("closed");
});
