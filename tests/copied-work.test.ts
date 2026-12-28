import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { SUPPORT_TOPICS } from "../src/lib/support.functions";
import { canGoPublic } from "../src/lib/support-words";

const read = (file: string) => readFileSync(file, "utf8");
const terms = read("src/routes/terms.tsx").replace(/\s+/g, " ");

test("the terms name a law, and nothing in them waits to be filled in", () => {
  expect(terms).toContain("California law applies");
  expect(terms).not.toMatch(/will be specified|filled them in/);
});

test("the contents list and the sections of the terms have the same order and numbers", () => {
  const listed = [...terms.matchAll(/<a href="#([\w-]+)"/g)].map((m) => m[1]);
  const heads = [...terms.matchAll(/<h2 id="([\w-]+)">(\d+)\./g)];
  expect(heads.map((m) => m[1])).toEqual(listed);
  expect(heads.map((m) => Number(m[2]))).toEqual(listed.map((_, i) => i + 1));
});

test("the outside links rule isn't in the terms before outside links are in the game", () => {
  expect(terms).not.toContain("Only link to a game you made yourself");
});

test("a message about copied work is a topic of its own, stays private, and the database takes it", () => {
  expect(SUPPORT_TOPICS.map((t) => t.value)).toContain("copyright");
  expect(canGoPublic("copyright")).toBe(false);
  const sql = read("supabase/migrations/20261229010000_copied_work.sql");
  for (const t of SUPPORT_TOPICS) expect(sql).toContain(`'${t.value}'`);
});
