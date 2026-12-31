import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { badgePage, BADGES, closestBadge, progressOf } from "../src/lib/badges";
import { LEVEL_POINTS, lookOf, newLook, POINTS, toNext, TOP_LEVEL } from "../src/lib/levels";
import { tabFor } from "../src/components/shell/BottomTabs";

const sql = readFileSync("supabase/migrations/20261227060000_levels_and_badges.sql", "utf8");
/** The newest version of what the badges go by. */
const newest = readFileSync("supabase/migrations/20261228220000_shards.sql", "utf8");

test("the game and the database agree on the points for each level", () => {
  const inSql = /unnest\(ARRAY\[([\d, ]+)\]\)/.exec(readFileSync("supabase/migrations/20261230020000_harder_top_levels.sql", "utf8"))![1].split(",").map(Number);
  expect(inSql).toEqual([...LEVEL_POINTS]);
});

test("the points page says what the database counts", () => {
  expect(sql).toContain(`'big' THEN ${POINTS.bigDay} ELSE ${POINTS.smallDay} END`);
  expect(sql).toContain(`'plays', ${POINTS.play} *`);
  expect(sql).toContain(`'likes', ${POINTS.like} *`);
  expect(sql).toContain(`THEN ${POINTS.person} ELSE ${POINTS.computer} END`);
  expect([...sql.matchAll(/'big'(?: AS size)?, (\d+)/g)].map((m) => +m[1])).toEqual([POINTS.share, POINTS.share]);
  expect([...sql.matchAll(/SELECT 'small', (\d+)/g)].map((m) => +m[1])).toEqual([POINTS.talk, POINTS.talk, POINTS.talk]);
});

test("the game and the database give the same badges for the same things", () => {
  const rules = [...newest.matchAll(/\('([\w-]+)', '(\w+)', (\d+)\)/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`).sort();
  const here = BADGES.filter((b) => b.count && b.count !== "sets").map((b) => `${b.id} ${b.count} ${b.goal}`).sort();
  expect(rules).toEqual(here);
  for (const b of BADGES) if (b.count) expect(newest).toContain(`'${b.count}', `);
});

test("every badge is known to the database, once, with a picture that exists", () => {
  const all = sql + newest + readFileSync("supabase/migrations/20270101000000_the_castle.sql", "utf8") + readFileSync("supabase/migrations/20261225190000_badges.sql", "utf8") + readFileSync("supabase/migrations/20261227020000_quest_chests.sql", "utf8") + readFileSync("supabase/migrations/20261228010000_the_escape.sql", "utf8") + readFileSync("supabase/migrations/20261228020000_crystal_chest.sql", "utf8") + readFileSync("supabase/migrations/20261228060000_the_road.sql", "utf8") + readFileSync("supabase/migrations/20261228080000_the_gate.sql", "utf8") + readFileSync("supabase/migrations/20261230010000_giving.sql", "utf8");
  for (const b of BADGES) expect(all).toContain(`('${b.id}'`);
  expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  expect(existsSync("src/assets/badges/secret.webp")).toBe(true);
});

test("how far to the next level", () => {
  expect(toNext(210, 4)).toEqual({ next: 5, left: 140, part: 0.3 });
  expect(toNext(0, 1)).toEqual({ next: 2, left: 10, part: 0 });
  expect(toNext(9000, TOP_LEVEL)).toBeNull();
});

test("a new frame comes at levels 4, 7 and 10, also when a level is skipped", () => {
  expect(newLook(3, 4)?.frameName).toBe("a steel frame");
  expect(newLook(4, 5)).toBeNull();
  expect(newLook(2, 8)?.frameName).toBe("a marble frame");
  expect(newLook(1, 2)).toBeNull();
  expect(lookOf(10).from).toBe(10);
});

const names = (mine: string[], day: string) => badgePage(mine, new Date(`${day}T12:00:00`)).map((x) => x.badge.id);

test("limited badges someone missed are left off their page", () => {
  expect(names([], "2027-03-01").filter((id) => /christmas|early/.test(id))).toEqual([]);
  expect(names(["christmas-2026-bell", "early-adopter"], "2027-03-01")).toEqual(expect.arrayContaining(["christmas-2026-bell", "early-adopter"]));
});

test("Christmas counts as one badge, whichever was picked", () => {
  expect(names([], "2026-12-27").filter((id) => id.startsWith("christmas"))).toEqual(["christmas-2026-santa"]);
  expect(names(["christmas-2026-krampus"], "2026-12-27").filter((id) => id.startsWith("christmas"))).toEqual(["christmas-2026-krampus"]);
  expect(names(["christmas-2026-krampus", "early-adopter"], "2026-12-27").length).toBe(56);
});

test("the closest badge is the furthest along, and never gives a secret away", () => {
  const page = badgePage(["first-game", "first-win"]);
  expect(closestBadge(page, { wins: 8, answers: 2 }, 6)?.id).toBe("ten-wins");
  expect(closestBadge(page, { long_games: 0 }, 6)?.group).not.toBe("Secret");
  expect(closestBadge(badgePage([]), {}, 6)?.id).toBe("first-game");
  expect(progressOf(BADGES.find((b) => b.id === "tried-every-set")!, { sets: 9 }, 6)).toEqual({ done: 6, goal: 6 });
});

test("both pages sit in the More tab", () => {
  expect(tabFor("/badges")).toBe("/more");
  expect(tabFor("/points")).toBe("/more");
});
