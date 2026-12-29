import { beforeEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { MAKER_LIMITS, MAKER_MONTH, MAKER_PLAYER } from "../src/lib/maker-ai.server";
import { badgeOf } from "../src/lib/badges";
import { KEEP_DRAWN, withDrawn } from "../src/lib/drawn-pictures";
import { drawingNow, rememberThen, setDrawingNow, setWizardTried, takeThen, wizardTried } from "../src/lib/piece-draft";
import { askLine, bringsShards, EARLY, fillLine, FIRST_SHARE, FIXES, FRIEND, notNow, PRICES, RAID_SHARDS, SHARD_REWARDS, SHARDS, shardNews } from "../src/lib/shards";

const sql = readFileSync("supabase/migrations/20261228220000_shards.sql", "utf8");
/** Two gifts and the free fixes. It replaces open_chest. */
const gifts = readFileSync("supabase/migrations/20261229200000_gifts_and_fixes.sql", "utf8");
const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as any).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
});

test("the game and the database agree on what a chest holds and what comes into it", () => {
  expect(sql).toContain(`size integer NOT NULL DEFAULT ${SHARDS.chest}`);
  expect(sql).toContain(`daily integer NOT NULL DEFAULT ${SHARDS.chest}`);
  expect(sql).toContain(`take_community_shards(${SHARDS.chest})`);
  expect(sql).toContain(`GREATEST(shards, ${SHARDS.monday})`);
  // A free drawing from before is worth what a drawing took then. Nobody loses by the lower price.
  expect(sql).toContain("a.credits * 80");
  expect(SHARDS.drawing).toBeLessThanOrEqual(80);
  for (const file of [sql, gifts]) expect([...file.matchAll(/\('(dungeon-raid-\w+)', (\d+)\)/g)].map((m) => [m[1], +m[2]])).toEqual(RAID_SHARDS.map((r) => [r.badge, r.shards]));
  expect(gifts).toContain(`('${EARLY.badge}', ${EARLY.shards})`);
  expect(gifts).toContain(`'${FIRST_SHARE.what}', ${FIRST_SHARE.shards} WHERE`);
  expect(gifts).toContain(`'friend-joined', ${FRIEND.shards} FROM`);
  expect(gifts).toContain(`'friend:' || f.friend, ${FRIEND.shards} FROM`);
  expect(gifts).toContain(`count(*) < ${FRIEND.month} FROM`);
  expect(gifts).toContain(`fixes BETWEEN 0 AND ${FIXES.each}`);
  expect(gifts).toContain(`fixes < ${FIXES.each}`);
  expect(gifts).toContain(`fixes = ${FIXES.each}`);
});

test("each raid pack goes with the badge of its level", () => {
  for (const r of RAID_SHARDS) expect(badgeOf(r.badge)?.line).toBe(`Dungeon Raid, ${r.level}`);
});

test("a full chest is six drawings and two asks", () => {
  expect(Math.floor(SHARDS.chest / SHARDS.drawing)).toBe(6);
  expect(Math.floor((SHARDS.chest - 6 * SHARDS.drawing) / SHARDS.ask)).toBe(2);
});

test("on the busiest day the AI costs about what the community chest gets in a week", () => {
  // Real prices in cents: half a cent an ask at most, 1.7 a drawing. 800 shards are a dollar.
  expect(SHARDS.drawing / 8).toBeGreaterThan(1.7);
  const day = MAKER_LIMITS.wizard * 0.5 + MAKER_LIMITS.drawing * 1.7;
  expect(day).toBeLessThanOrEqual((SHARDS.monday / 800) * 100);
});

test("in a month the AI can't cost more than about $90, whatever new accounts and raid packs bring", () => {
  expect((MAKER_MONTH.wizard * 0.5 + MAKER_MONTH.drawing * 1.7) / 100).toBeLessThan(90);
  expect(MAKER_MONTH.wizard).toBeGreaterThan(MAKER_LIMITS.wizard);
});

test("the pictures that are paid for stay, the new ones first", () => {
  expect(withDrawn(["c", "d"], ["a", "b"])).toEqual(["c", "d", "a", "b"]);
  expect(withDrawn(["c", "d"], ["1", "2", "3", "4", "5", "6"])).toHaveLength(KEEP_DRAWN);
});

test("the thank you ends when the badge for being early does", () => {
  const badges = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).filter((s) => s.includes("'early-adopter'")).join("");
  expect(badges).toContain("2027-01-01");
  expect(bringsShards(EARLY.badge)).toBe(true);
  expect(bringsShards("some-other-badge")).toBe(false);
});

test("the free fixes are only for the server too, and a visitor's ask can be put right after signing up", () => {
  for (const [, name] of gifts.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(gifts).toContain(`'${name}(`);
  expect(gifts).toContain("REVOKE ALL ON public.wizard_answers FROM anon, authenticated");
  expect(gifts).toContain("user_id = _user OR user_id IS NULL");
  expect(notNow("fixes", false, 5000)).toBe("That was the last free try for today");
});

test("what a page can send about a piece or a message is what the database takes", () => {
  const input = readFileSync("src/lib/support.functions.ts", "utf8").match(/topic: z\.enum\(\[(.*?)\]\)/)![1].replace(/"/g, "'");
  expect(gifts).toContain(`CHECK (topic IN (${input}))`);
  expect(gifts).toContain("CHECK (kind IN ('wish', 'bug'))");
});

test("only the server can open a chest", () => {
  for (const [, name] of sql.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w*(?:shards|chest)\w*)\(/g)) expect(sql).toContain(`'${name}(`);
  for (const [, table] of sql.matchAll(/CREATE TABLE IF NOT EXISTS public\.(\w+)/g)) {
    expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    expect(sql).toContain(`REVOKE ALL ON public.${table} FROM anon, authenticated`);
  }
});

test("new shards are said once, with where they're from", () => {
  expect(shardNews([])).toBeNull();
  expect(shardNews([{ what: "dungeon-raid-normal", shards: 150 }, { what: "dungeon-raid-hard", shards: 250 }])).toEqual({ got: "+400 shards", why: "You won them in Dungeon Raid. They stay until you use them." });
  expect(shardNews([{ what: "credits", shards: 720 }])!.why).toContain("free drawings");
  expect(shardNews([{ what: "credits", shards: 800 }, { what: "dungeon-raid-hard", shards: 250 }])!.got).toBe("+1,050 shards");
});

test("what a visitor tapped waits a day, and happens once", () => {
  rememberThen("word:0:far", "new");
  // Opening another piece on the way doesn't use it up.
  expect(takeThen("copy:1")).toBeNull();
  expect(takeThen("new")).toBe("word:0:far");
  expect(takeThen("new")).toBeNull();
  rememberThen("wish:a frog: it jumps", "new");
  expect(takeThen("new", Date.now() + 2 * 86_400_000)).toBeNull();
  kept.set("piece-then", "not json");
  expect(takeThen("new")).toBeNull();
});

test("a visitor's one try is remembered, and a browser that stores nothing still works", () => {
  expect(wizardTried()).toBe(false);
  setWizardTried();
  expect(wizardTried()).toBe(true);
  (globalThis as any).localStorage = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); }, removeItem() { throw new Error("no"); } };
  setWizardTried(); rememberThen("try", "new");
  expect(wizardTried()).toBe(false);
  expect(takeThen("new")).toBeNull();
});

test("Supabase turns down an UPDATE or DELETE without a WHERE, so there is none", () => {
  const plain = (sql + gifts).replace(/--.*$/gm, "");
  const changes = [...plain.matchAll(/\b(?:UPDATE public\.\w+(?:\s+AS)?(?:\s+\w+)? SET|DELETE FROM)\b[^;$]*/g)].map((m) => m[0]);
  expect(changes.length).toBeGreaterThan(8);
  for (const c of changes) expect(c).toMatch(/\bWHERE\b/);
});

test("one player can use every shard they could have, and not everybody's day", () => {
  const most = SHARDS.chest + EARLY.shards + FIRST_SHARE.shards + RAID_SHARDS.reduce((n, r) => n + r.shards, 0);
  expect(MAKER_PLAYER.drawing * SHARDS.drawing).toBeGreaterThanOrEqual(most);
  expect(MAKER_PLAYER.wizard).toBeLessThan(MAKER_LIMITS.wizard / 4);
  expect(MAKER_PLAYER.drawing).toBeLessThan(MAKER_LIMITS.drawing / 4);
});

test("a drawing on its way is remembered until it's here", () => {
  setDrawingNow("a"); expect(drawingNow()).toBe("a");
  setDrawingNow(null); expect(drawingNow()).toBeNull();
});

test("the page with the prices names everything that takes shards", () => {
  const { ask, drawing, coach, guide, small, picture } = SHARDS;
  expect(PRICES.map((p) => p.n).sort()).toEqual([ask, drawing, coach, guide, small, picture].sort());
  expect(SHARD_REWARDS.flatMap((r) => ("n" in r ? [r.n] : []))).toEqual([FIRST_SHARE.shards, FRIEND.shards, ...(Date.now() < EARLY.until ? [EARLY.shards] : []), ...RAID_SHARDS.map((r) => r.shards)]);
  expect(SHARD_REWARDS[0].what).toContain("100");
  expect(askLine({ daily: 90, extra: 6, community: 9 })).toBe("An ask takes 4 of your 96 shards.");
  expect(askLine({ daily: 0, extra: 0, community: 9 })).toBe("An ask takes 4 shards, and you have none left. Your chest fills up tomorrow.");
  expect(askLine({ daily: 3, extra: 0, community: 0 })).toBe("An ask takes 4 shards, and you have 3 left. The community chest is empty until Monday.");
  expect(fillLine({ filled: 0, daily: 40, size: 100 })).toBeNull();
  expect(fillLine({ filled: 60, daily: 100, size: 100 })).toEqual({ got: "+60 shards", why: "From the community chest. Yours is full again." });
});

test("a day of ordinary use fits in a full chest", () => {
  // One piece from start to end: made, changed five times, drawn once. Or a day with the coach and no drawing.
  expect(SHARDS.ask * 5 + SHARDS.drawing).toBeLessThanOrEqual(SHARDS.chest);
  expect(SHARDS.ask * 8 + SHARDS.coach * 8 + SHARDS.guide + SHARDS.small * 4 + SHARDS.picture * 4).toBeLessThanOrEqual(SHARDS.chest);
});
