import { expect, test } from "bun:test";
import { closeMark, finishClosing, retryFacts, shouldReopenClose, type CloseRow, type CloseStore } from "@/lib/ability-close";

function memory(failOn?: string) {
  const notices: string[] = [];
  const told = new Set<string>();
  let fail = failOn;
  const store: CloseStore = {
    blocked: async () => false,
    noticeWritten: async (_player, requestId) => notices.includes(requestId),
    writeNotice: async (_player, requestId) => {
      if (fail === requestId) { fail = undefined; throw new Error("notice failed"); }
      notices.push(requestId);
    },
    markTold: async (requestId) => { told.add(requestId); },
  };
  return { store, notices, told };
}

const parent: CloseRow = { id: "parent", author_id: "ann", told: false };
const duplicate: CloseRow = { id: "dup", author_id: "bea", told: false };

test("a failed closing notice can be finished later", async () => {
  const first = memory("dup");
  await expect(finishClosing(first.store, parent, [duplicate])).rejects.toThrow("notice failed");
  expect(first.notices).toEqual([]);
  expect(first.told.has("dup")).toBe(false);
  expect(first.told.has("parent")).toBe(false);
  expect(shouldReopenClose({ status: "left", why: "It didn't go out: notice failed", closeStarted: true, unfinished: true })).toBe(true);

  const later = memory();
  later.notices.push(...first.notices);
  await finishClosing(later.store, parent, [duplicate]);
  expect(later.notices).toEqual(["dup", "parent"]);
  expect(later.told.has("dup")).toBe(true);
  expect(later.told.has("parent")).toBe(true);
  expect(shouldReopenClose({ status: "waiting", why: null, closeStarted: true, unfinished: false })).toBe(false);
});

test("a notice already written is not sent again", async () => {
  const again = memory();
  again.notices.push("parent");
  await finishClosing(again.store, parent, [{ ...duplicate, told: true }]);
  expect(again.notices).toEqual(["parent"]);
  expect(again.told.has("parent")).toBe(true);
  expect(shouldReopenClose({ status: "left", why: "It didn't go out: notice failed", closeStarted: true, unfinished: false })).toBe(false);
});

test("a posted first reply is not reopened when the request is marked built", () => {
  expect(shouldReopenClose({
    status: "posted", why: "The game can't do this yet.", closeStarted: false, unfinished: true,
  })).toBe(false);
  expect(shouldReopenClose({
    status: "posted", why: "The game can't do this yet.", closeStarted: true, unfinished: true,
  })).toBe(true);
});

test("a posted first reply stays posted after a staff reply", () => {
  expect(shouldReopenClose({
    status: "posted", why: "The game can't do this yet.", closeStarted: false, unfinished: true,
  })).toBe(false);
});

test("a retry still sees the saved facts after a closing reply is marked", () => {
  const saved = "Their piece is called \"Scout\". Now: it moves 2 squares.";
  const marked = { facts: saved, ...closeMark() };
  expect(retryFacts(marked)).toBe(saved);
  expect(marked.close_started).toBe(true);
  expect(marked.facts).not.toBe("close");
  expect(shouldReopenClose({ status: "posted", why: "The game can't do this yet.", closeStarted: marked.close_started, unfinished: true })).toBe(true);
  expect(shouldReopenClose({ status: "posted", why: "The game can't do this yet.", closeStarted: false, unfinished: true })).toBe(false);
});

test("an earlier posted reply is not reopened just because the request has a closing notice", () => {
  expect(shouldReopenClose({
    status: "posted", why: "The game can't do this yet.", closeStarted: false, unfinished: true,
  })).toBe(false);
  expect(shouldReopenClose({
    status: "left", why: "It didn't go out: mark told failed", closeStarted: true, unfinished: true,
  })).toBe(true);
});
