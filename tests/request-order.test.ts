import { expect, test } from "bun:test";
import { firstToAnswer } from "../src/lib/request-order";

const r = (id: string, level: number, day: number, kind: string | null = "wish") => ({ id, level, kind, created_at: `2026-12-${day}T10:00:00Z` });

test("bugs first whoever sent them, then ideas by level, then the oldest", () => {
  const all = [r("new idea, level 1", 1, 29), r("old idea, level 1", 1, 20, null), r("idea, level 9", 9, 28), r("new bug, level 10", 10, 28, "bug"), r("old bug, level 1", 1, 21, "bug"), r("idea, level 4", 4, 10)];
  expect(all.sort(firstToAnswer).map((x) => x.id)).toEqual(["old bug, level 1", "new bug, level 10", "idea, level 9", "idea, level 4", "old idea, level 1", "new idea, level 1"]);
});
