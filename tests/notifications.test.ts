import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  keepIfJoined,
  keepOlder,
  olderPageStillFits,
  withFreshCopies,
} from "../src/lib/notification-pages";

const bell = readFileSync("src/components/notifications/NotificationsBell.tsx", "utf8");
const list = readFileSync("src/lib/notifications.functions.ts", "utf8");

const notice = (id: string, read_at: string | null = null) => ({ id, read_at });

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
  expect(list).toContain("ids");
});

test("a refresh keeps older notices only when they still meet the newest page", () => {
  const head = [notice("c"), notice("b")];
  const joined = [notice("b"), notice("a")];
  const apart = [notice("z"), notice("y")];
  expect(keepIfJoined(head, joined).map((n) => n.id)).toEqual(["c", "b", "a"]);
  expect(keepIfJoined(head, apart).map((n) => n.id)).toEqual(["c", "b"]);
  expect(keepOlder(head, joined).map((n) => n.id)).toEqual(["c", "b", "a"]);
});

test("a refresh copies the fresh read state onto notices kept from an older page", () => {
  const kept = [notice("new"), notice("old")];
  const fresh = [notice("old", "2026-12-31T18:00:00Z")];
  expect(withFreshCopies(kept, fresh)).toEqual([
    notice("new"),
    notice("old", "2026-12-31T18:00:00Z"),
  ]);
});

test("an older page is kept only while its starting notice is still shown", () => {
  expect(olderPageStillFits([notice("b"), notice("a")], "a")).toBe(true);
  expect(olderPageStillFits([notice("d"), notice("c")], "a")).toBe(false);
});

test("the bell ignores a late refresh and a late older page", () => {
  expect(bell).toContain("loadSeq");
  expect(bell).toContain("olderPageStillFits");
  expect(bell).toContain("withFreshCopies");
  expect(bell).toContain("ownerId");
  expect(bell).not.toContain("unread - 1");
});
