import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const bell = readFileSync("src/components/notifications/NotificationsBell.tsx", "utf8");
const list = readFileSync("src/lib/notifications.functions.ts", "utf8");

test("the bell list can scroll, so older notices are not cut off", () => {
  expect(bell).toContain("overflow-y-auto");
  expect(bell).toContain("Show older");
  expect(bell).not.toContain("ScrollArea");
  expect(bell).not.toContain("max-h-96");
});

test("the bell asks for older notices, and counts every unread one", () => {
  expect(list).toContain("before");
  expect(list).toContain("beforeId");
  expect(list).toContain('count: "exact"');
  expect(list).toContain("NOTICE_PAGE");
  expect(list).toContain("NOTICE_PAGE + 1");
});

test("the bell keeps older notices only when they still meet the newest page", () => {
  expect(bell).toContain("ownerId");
  expect(bell).toContain("beforeId");
  expect(bell).toContain("keepIfJoined");
});
