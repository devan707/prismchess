// Runs on its own, from npc-assign.test.ts.
import { beforeAll, expect, test } from "bun:test";
import { BUG_PASSED } from "../../src/lib/bug-sort";
import { packAssignOutcome } from "../../src/lib/npc-assign";
import { npcOf } from "../../src/lib/npcs";

const blacksmith = npcOf("blacksmith");
const ticket = "00000000-0000-4000-8000-0000000000a1";
const player = "00000000-0000-4000-8000-0000000000b1";
const staff = "00000000-0000-4000-8000-0000000000c1";
const replyId = "00000000-0000-4000-8000-0000000000d1";
const requestId = "00000000-0000-4000-8000-0000000000e1";
const otherAsk = "00000000-0000-4000-8000-0000000000e2";

type Row = Record<string, any>;
const sent: { method: string; path: string; body: any; query: string }[] = [];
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
let requestRow: Row = {
  id: requestId,
  author_id: player,
  request_text: "The rook vanished after I moved it.",
  piece_id: null,
  kind: "bug",
  details: null,
  talk: [],
  status: "pending",
  admin_note: null,
  list_state: null,
  list_told_at: null,
  list_unclear: false,
  list_same_as: null,
  list_note: null,
  reviewed_by: null,
};
let failNotice = false;
let racePosted = false;
let blockedNpc = false;

const json = (x: unknown, status = 200) =>
  new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

const wantsOne = (init: any, input: any) => {
  const headers = new Headers(init.headers ?? input.headers ?? {});
  return (headers.get("accept") ?? "").includes("object");
};
const oneOrMany = (row: unknown, one: boolean) =>
  json(one ? row : Array.isArray(row) ? row : [row]);

const param = (url: URL, key: string) => url.searchParams.get(key);
const eq = (url: URL, key: string) => {
  const v = param(url, key);
  return v?.startsWith("eq.") ? v.slice(3) : null;
};
const inList = (url: URL, key: string) => {
  const v = param(url, key);
  if (!v?.startsWith("in.(") || !v.endsWith(")")) return null;
  return v.slice(4, -1).split(",");
};

function matchReply(url: URL, row: Row): boolean {
  const id = eq(url, "id");
  if (id && row.id !== id) return false;
  const kind = eq(url, "kind");
  if (kind && row.kind !== kind) return false;
  const target = eq(url, "target_id");
  if (target && row.target_id !== target) return false;
  const statuses = inList(url, "status");
  if (statuses && !statuses.includes(row.status)) return false;
  const status = eq(url, "status");
  if (status && row.status !== status) return false;
  return true;
}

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
    if (method !== "GET") sent.push({ method, path, body, query: url.search });

    if (path === "rpc/take_rate_limit") return json(true);
    if (url.pathname.includes("/storage/")) return json({ message: "not found" }, 404);
    if (url.pathname.includes("/auth/")) return json({ user: null });

    if (path === "support_messages") {
      if (method === "PATCH") {
        ticketRow = { ...ticketRow, ...body };
        return oneOrMany(ticketRow, one);
      }
      const select = url.searchParams.get("select") ?? "";
      const row = select.includes("support_answers")
        ? { ...ticketRow, support_answers: answers }
        : ticketRow;
      return oneOrMany(row, one);
    }
    if (path === "custom_pieces") {
      return oneOrMany({ name: "Rook", def: { name: "Rook" } }, one);
    }
    if (path === "piece_ability_requests") {
      if (method === "PATCH") {
        const id = eq(url, "id");
        if (!id || id === requestRow.id) requestRow = { ...requestRow, ...body };
        return oneOrMany(requestRow, one);
      }
      const id = eq(url, "id");
      if (id && id !== requestRow.id) return one ? json(null) : json([]);
      if (param(url, "kind") === "eq.bug")
        return json(requestRow.status === "pending" ? [requestRow] : []);
      return oneOrMany(requestRow, one);
    }
    if (path === "npc_replies") {
      if (method === "POST") {
        const row = {
          id: replies.length ? crypto.randomUUID() : replyId,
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
          facts: body.facts ?? null,
        };
        replies = [...replies, row];
        return oneOrMany(row, one);
      }
      if (method === "PATCH") {
        if (racePosted) {
          replies = replies.map((r) => ({
            ...r,
            status: "posted",
            posted_at: new Date().toISOString(),
          }));
          racePosted = false;
        }
        const matched = replies.filter((r) => matchReply(url, r));
        replies = replies.map((r) => (matched.some((m) => m.id === r.id) ? { ...r, ...body } : r));
        if (one && !matched.length) return json(null);
        const row = matched.length ? (replies.find((r) => r.id === matched[0].id) ?? null) : null;
        return oneOrMany(
          one ? row : replies.filter((r) => matched.some((m) => m.id === r.id)),
          one,
        );
      }
      const rows = replies.filter((r) => matchReply(url, r));
      const ordered = [...rows].sort((a, b) =>
        String(b.created_at).localeCompare(String(a.created_at)),
      );
      return one ? json(ordered[0] ?? null) : json(ordered);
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
        if (failNotice) return json({ message: "notice failed" }, 500);
        notices.push(body);
        return oneOrMany(body, one);
      }
      const link = eq(url, "link");
      const user = eq(url, "user_id");
      return json(
        notices.filter((n) => (!link || n.link === link) && (!user || n.user_id === user)),
      );
    }
    if (path === "blocks") return json(blockedNpc ? [{ blocker_id: player, blocked_id: blacksmith.id }] : []);
    if (path === "user_roles") return json([{ user_id: staff, role: "admin" }]);
    if (path === "profiles")
      return json([
        { id: player, answer_email_opt_in: false, message_email_opt_in: false, tos_version: "" },
      ]);
    return json([]);
  }) as typeof fetch;
});

function resetSupport() {
  sent.length = 0;
  answers = [];
  notices = [];
  replies = [];
  failNotice = false;
  racePosted = false;
  blockedNpc = false;
  ticketRow = {
    ...ticketRow,
    status: "open",
    support_answers: [],
    topic: "bug",
    message: "The rook vanished after I moved it.",
  };
}

function resetRequest(partial: Row = {}) {
  sent.length = 0;
  notices = [];
  replies = [];
  failNotice = false;
  racePosted = false;
  blockedNpc = false;
  requestRow = {
    id: requestId,
    author_id: player,
    request_text: "The rook vanished after I moved it.",
    piece_id: null,
    kind: "bug",
    details: null,
    talk: [],
    status: "pending",
    admin_note: null,
    list_state: null,
    list_told_at: null,
    list_unclear: false,
    list_same_as: null,
    list_note: null,
    reviewed_by: null,
    ...partial,
  };
}

test("assign drafts a bug reply and does not send it", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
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

test("assign does not reopen a reply that Send posted in between", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "support",
      target_id: ticket,
      player_id: player,
      draft: "",
      body: "",
      why: "Still thinking.",
      status: "waiting",
      round: 0,
      created_at: new Date().toISOString(),
      options: null,
    },
  ];
  racePosted = true;
  await expect(draftAssigned("support", ticket)).rejects.toThrow("couldn't write a draft");
  expect(replies[0]?.status).toBe("posted");
  expect(replies[0]?.posted_at).toBeTruthy();
});

test("a later notice failure keeps the answer posted and retries without writing it twice", async () => {
  const { draftAssigned, sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  await draftAssigned("support", ticket);
  failNotice = true;
  await expect(sendAssigned(replies[0].id, BUG_PASSED, staff)).rejects.toThrow();
  expect(answers).toHaveLength(1);
  expect(ticketRow.status).toBe("closed");
  expect(replies[0]?.status).toBe("posted");
  failNotice = false;
  sent.length = 0;
  const again = await sendAssigned(replies[0].id, BUG_PASSED, staff);
  expect(again.posted).toBe(true);
  expect(sent.filter((s) => s.path === "support_answers" && s.method === "POST")).toHaveLength(0);
  expect(answers).toHaveLength(1);
  expect(notices.length).toBeGreaterThan(0);
});

test("send rejects a plain fixed claim and allows uncertainty", async () => {
  const { draftAssigned, sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  await draftAssigned("support", ticket);
  await expect(sendAssigned(replies[0].id, "The bug is now fixed.", staff)).rejects.toThrow(
    "bug is fixed",
  );
  expect(answers).toEqual([]);
  const posted = await sendAssigned(replies[0].id, "I cannot confirm this is fixed.", staff);
  expect(posted.posted).toBe(true);
  expect(answers[0]?.body).toBe("I cannot confirm this is fixed.");
});

test("assign refuses a closed or already answered ticket", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  ticketRow = { ...ticketRow, status: "closed" };
  await expect(draftAssigned("support", ticket)).rejects.toThrow("closed");
  ticketRow = { ...ticketRow, status: "open" };
  answers = [{ id: "ans", body: "Already said.", sent_by: staff }];
  await expect(draftAssigned("support", ticket)).rejects.toThrow("already has an answer");
});

test("a person bug reply stays pending and tells the admins", async () => {
  const { draftAssigned, sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest();
  const draft = await draftAssigned("request", requestId);
  expect(draft.reply).toBe(BUG_PASSED);
  const posted = await sendAssigned(draft.id, draft.reply, staff);
  expect(posted.posted).toBe(true);
  expect(requestRow.list_unclear).toBe(true);
  expect(requestRow.status).toBe("pending");
  expect(requestRow.admin_note).toBe(BUG_PASSED);
  expect(sent.some((s) => s.path === "notifications" && s.method === "POST")).toBe(true);
});

test("known, same, list, and no-fit requests close the way a normal reply does", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  const cases: { outcome: Row; status: string; extra?: Row }[] = [
    { outcome: { known: "The game already has this." }, status: "answered" },
    { outcome: { explain: "The board was flipped." }, status: "answered" },
    {
      outcome: { same: "Someone already sent this.", of: otherAsk },
      status: "answered",
      extra: { list_same_as: otherAsk },
    },
    { outcome: { noFit: "This doesn't fit how pieces work." }, status: "declined" },
    {
      outcome: { list: "The piece hides underground.", say: "It's being looked at." },
      status: "answered",
      extra: { list_state: "asked" },
    },
  ];
  for (const one of cases) {
    resetRequest();
    replies = [
      {
        id: replyId,
        npc_id: blacksmith.id,
        kind: "request",
        target_id: requestId,
        player_id: player,
        draft: String(Object.values(one.outcome)[0]),
        body: String(Object.values(one.outcome)[0]),
        why: "Sorted.",
        status: "waiting",
        round: 0,
        created_at: new Date().toISOString(),
        options: null,
        facts: packAssignOutcome(null, one.outcome),
      },
    ];
    await sendAssigned(replyId, replies[0].body, staff);
    expect(requestRow.status).toBe(one.status);
    if (one.extra?.list_same_as) expect(requestRow.list_same_as).toBe(one.extra.list_same_as);
    if (one.extra?.list_state) expect(requestRow.list_state).toBe(one.extra.list_state);
  }
});

test("a retry keeps the recorded answer and rejects different words", async () => {
  const { draftAssigned, sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  await draftAssigned("support", ticket);
  failNotice = true;
  await expect(sendAssigned(replies[0].id, BUG_PASSED, staff)).rejects.toThrow();
  expect(replies[0]?.status).toBe("posted");
  expect(replies[0]?.body).toBe(BUG_PASSED);
  failNotice = false;
  await expect(sendAssigned(replies[0].id, "A different reply the staff typed.", staff)).rejects.toThrow(
    "already recorded",
  );
  expect(answers).toHaveLength(1);
  expect(answers[0]?.body).toBe(BUG_PASSED);
  const again = await sendAssigned(replies[0].id, BUG_PASSED, staff);
  expect(again.posted).toBe(true);
  expect(answers).toHaveLength(1);
});

test("a new spoken draft with no outcome does not ask the sorter again", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest({
    kind: "wish",
    piece_id: "00000000-0000-4000-8000-0000000000f1",
    request_text: "Please make the rook jump over one square.",
  });
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "A person needs to look at this.",
      body: "A person needs to look at this.",
      why: "Spoken.",
      status: "waiting",
      round: 0,
      created_at: new Date().toISOString(),
      options: null,
      facts: packAssignOutcome("The rook can jump.", null),
    },
  ];
  const posted = await sendAssigned(replyId, replies[0].body, staff);
  expect(posted.posted).toBe(true);
  expect(requestRow.admin_note).toBe("A person needs to look at this.");
});

test("a legacy draft without outcome metadata still recomputes, and a failed recompute restores the draft", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest({
    kind: "wish",
    piece_id: "00000000-0000-4000-8000-0000000000f1",
    request_text: "Please make the rook jump over one square.",
  });
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "A person needs to look at this.",
      body: "A person needs to look at this.",
      why: "Spoken.",
      status: "waiting",
      round: 0,
      created_at: new Date().toISOString(),
      options: null,
      facts: "The rook can jump.",
    },
  ];
  await expect(sendAssigned(replyId, replies[0].body, staff)).rejects.toThrow("AI isn't set up");
  expect(replies[0]?.status).toBe("waiting");
  expect(replies[0]?.posted_at).toBeFalsy();
  expect(requestRow.admin_note).toBeNull();
});

test("a recorded list answer retry does not put a live request back to asked", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest();
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "It's being looked at.",
      body: "It's being looked at.",
      why: "Sorted.",
      status: "waiting",
      round: 0,
      created_at: new Date().toISOString(),
      options: null,
      facts: packAssignOutcome(null, { list: "The piece hides underground.", say: "It's being looked at." }),
    },
  ];
  failNotice = true;
  await expect(sendAssigned(replyId, replies[0].body, staff)).rejects.toThrow();
  expect(requestRow.admin_note).toBe("It's being looked at.");
  expect(requestRow.list_state).toBe("asked");
  expect(replies[0]?.status).toBe("posted");
  requestRow = { ...requestRow, list_state: "live" };
  failNotice = false;
  const again = await sendAssigned(replyId, replies[0].body, staff);
  expect(again.posted).toBe(true);
  expect(requestRow.list_state).toBe("live");
});

test("send rejects a request staff already answered and leaves that answer", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest({
    status: "answered",
    admin_note: "Staff already answered this.",
    reviewed_by: staff,
    list_state: "live",
  });
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "It's being looked at.",
      body: "It's being looked at.",
      why: "Sorted.",
      status: "waiting",
      round: 0,
      created_at: new Date().toISOString(),
      options: null,
      facts: packAssignOutcome(null, { list: "The piece hides underground.", say: "It's being looked at." }),
    },
  ];
  await expect(sendAssigned(replyId, replies[0].body, staff)).rejects.toThrow("Somebody answered it already.");
  expect(requestRow.admin_note).toBe("Staff already answered this.");
  expect(requestRow.list_state).toBe("live");
  expect(replies[0]?.status).toBe("waiting");
});

test("send rejects mixed fixed claims on an unfixed bug", async () => {
  const { draftAssigned, sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetSupport();
  await draftAssigned("support", ticket);
  await expect(
    sendAssigned(replies[0].id, "I cannot confirm this is fixed. It is fixed now.", staff),
  ).rejects.toThrow("bug is fixed");
  await expect(
    sendAssigned(replies[0].id, "This is fixed. We couldn't reproduce it before, so it's fixed.", staff),
  ).rejects.toThrow("bug is fixed");
  expect(answers).toEqual([]);
  const posted = await sendAssigned(replies[0].id, "I cannot confirm this is fixed.", staff);
  expect(posted.posted).toBe(true);
});

test("a failed new-round send restores the draft after the player answered", async () => {
  const { sendAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest({
    talk: [{ q: "What should the piece do, in one sentence?", a: "It should hide." }],
    admin_note: null,
    status: "pending",
  });
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "A person needs to look at this.",
      body: "A person needs to look at this.",
      why: "New round.",
      status: "waiting",
      round: 1,
      created_at: new Date().toISOString(),
      options: null,
      facts: packAssignOutcome(null, null),
    },
  ];
  blockedNpc = true;
  await expect(sendAssigned(replyId, replies[0].body, staff)).rejects.toThrow("blocked");
  expect(requestRow.admin_note).toBeNull();
  expect(replies[0]?.status).toBe("waiting");
});

test("after a player answers, assign drafts the new round", async () => {
  const { draftAssigned } = await import("../../src/lib/npc-assign.server");
  resetRequest({
    talk: [{ q: "What should the piece do, in one sentence?", a: "It should hide." }],
    request_text: "The rook vanished after I moved it.",
  });
  replies = [
    {
      id: replyId,
      npc_id: blacksmith.id,
      kind: "request",
      target_id: requestId,
      player_id: player,
      draft: "What should the piece do, in one sentence?",
      body: "What should the piece do, in one sentence?",
      why: "Asked.",
      status: "posted",
      round: 0,
      created_at: new Date().toISOString(),
      options: ["Hide", "Jump"],
      facts: null,
    },
  ];
  const draft = await draftAssigned("request", requestId);
  expect(draft.existing).toBe(false);
  expect(replies.some((r) => r.round === 1)).toBe(true);
  expect(draft.id).not.toBe(replyId);
});
