import { beforeEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { MAKER_LIMITS, MAKER_MONTH, MAKER_PLAYER } from "../src/lib/maker-ai.server";
import { badgeOf, BADGES } from "../src/lib/badges";
import { KEEP_DRAWN, withDrawn } from "../src/lib/drawn-pictures";
import { drawingNow, rememberThen, setDrawingNow, setWizardTried, takeThen, wizardTried } from "../src/lib/piece-draft";
import { keepRedraw, redrawFor } from "../src/lib/free-redraw";
import { MAX_NEW } from "../src/game/limits";
import { fillsIn, helpNotNow, gameAskLine, roomForNew, askLine, BADGE_SHARDS, EARLY, fillLine, FIRST_SHARE, FIXES, FRIEND, LEVEL_STEP, levelShards, notNow, overflow, PRICES, RAID_SHARDS, REDRAWS, SHARD_REWARDS, runsLow, SHARDS, shardNews, shardsFor } from "../src/lib/shards";

const sql = readFileSync("supabase/migrations/20261228220000_shards.sql", "utf8");
/** Two gifts and the free fixes. It replaces open_chest. */
const gifts = readFileSync("supabase/migrations/20261229200000_gifts_and_fixes.sql", "utf8");
/** Every badge and every level. It replaces open_chest again. */
const free = readFileSync("supabase/migrations/20261229230000_free_shards.sql", "utf8");
/** Everybody's part when the community chest is low. It replaces open_chest once more. */
const share = readFileSync("supabase/migrations/20261230030000_share_when_low.sql", "utf8");
/** Today's prices, and the free chest of 50. It replaces open_chest, part_when_low and take_free_fix. */
const prices = readFileSync("supabase/migrations/20261231140000_shard_prices.sql", "utf8");
/** The chest that fills up every week, on its own day. It replaces open_chest, part_when_low, spend_shards, chest_told and chest_size. */
const weekly = readFileSync("supabase/migrations/20261231200000_weekly_chest.sql", "utf8");
const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as any).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
});

test("the game and the database agree on what a chest holds and what comes into it", () => {
  expect(weekly).toContain(`ALTER COLUMN size SET DEFAULT ${SHARDS.chest}, ALTER COLUMN daily SET DEFAULT ${SHARDS.chest};`);
  expect(weekly).toContain(`CHECK (size >= ${SHARDS.chest})`);
  expect(weekly).toContain(`SET size = GREATEST(size, ${SHARDS.chest}), daily = GREATEST(daily, size, ${SHARDS.chest})`);
  // The week, in the one place that has it.
  expect([...weekly.replace(/--.*$/gm, "").matchAll(/COALESCE\(NEW\.fills_at, now\(\) \+ interval '(\d+) days'\)/g)].map((m) => +m[1])).toEqual([SHARDS.days]);
  expect(sql).toContain(`GREATEST(shards, ${SHARDS.community})`);
  // A free drawing from before is worth what a drawing took then. Nobody loses by the lower price.
  expect(sql).toContain("a.credits * 80");
  expect(SHARDS.drawing).toBeLessThanOrEqual(80);
  for (const file of [sql, gifts, free]) expect([...file.matchAll(/\('(dungeon-raid-\w+)', (\d+)\)/g)].map((m) => [m[1], +m[2]])).toEqual(RAID_SHARDS.map((r) => [r.badge, r.shards]));
  expect(gifts).toContain(`('${EARLY.badge}', ${EARLY.shards})`);
  expect(gifts).toContain(`'${FIRST_SHARE.what}', ${FIRST_SHARE.shards} WHERE`);
  expect(gifts).toContain(`'friend-joined', ${FRIEND.shards} FROM`);
  expect(gifts).toContain(`'friend:' || f.friend, ${FRIEND.shards} FROM`);
  expect(gifts).toContain(`count(*) < ${FRIEND.month} FROM`);
  for (const line of gifts.matchAll(/^ +UNION ALL SELECT _user.*$/gm)) expect(free).toContain(line[0]);
  expect(free).toContain(`('${EARLY.badge}', ${EARLY.shards})`);
  // Nothing about what brings shards changed when the daily part did.
  const packs = (file: string) => { const from = file.lastIndexOf("  WITH packs AS ("); return file.slice(from, file.indexOf("  IF won > 0 THEN", from)); };
  expect(packs(share)).toBe(packs(free));
  expect(share).toContain(`GREATEST(shards, ${SHARDS.community})`);
  expect(share).toContain(`enough_at <= ${SHARDS.community}`);
  // The weekly one has them too, with what 20261231130000_small_holes.sql changed: only who used shards gets the one for sharing.
  const shared = packs(share).replace("'wizard-share', 100 WHERE\n", "'wizard-share', 100 WHERE c.used > 0 AND (\n").replace("(g.made_with) AND NOT g.is_hidden)", "(g.made_with) AND NOT g.is_hidden))");
  expect(packs(weekly)).toBe(shared);
  expect(weekly).toContain(`LEAST(${SHARDS.chest}, GREATEST(shards /`);
  expect(weekly).toContain(`GREATEST(${SHARDS.chest} - c.daily, 0)`);
  expect(free).toContain(`COALESCE(r.shards, ${BADGE_SHARDS})`);
  expect(free).toContain(`'level:' || n, ${LEVEL_STEP} * (n - 1)`);
  expect(gifts).toContain(`fixes BETWEEN 0 AND ${FIXES.each}`);
  expect(gifts).toContain(`fixes < ${FIXES.each}`);
  expect(gifts).toContain(`fixes = ${FIXES.each}`);
});

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

test("when a chest is full again is said without a clock, and only when there's a day for it", () => {
  const at = Date.parse("2027-01-07T16:00:00+00:00"), said = (hours: number) => fillsIn("2027-01-07T16:00:00+00:00", at - hours * 3_600_000);
  expect([168, 167.9, 60, 36, 35, 20, 2, 1, 0, -5].map(said)).toEqual(["in 7 days", "in 7 days", "in 3 days", "in 2 days", "in 35 hours", "in 20 hours", "in 2 hours", "within the hour", "within the hour", "within the hour"]);
  expect(notNow("empty", false, { fills_at: inDays(4) }, 12)).toBe("The Wizard takes 12 shards, and your chest fills up in 4 days");
  expect(notNow("empty", false, undefined, 12)).toBe("The Wizard takes 12 shards, and you don't have enough");
  expect(notNow("empty", true, null, 12)).toBe("The community chest is empty until players fill it, or we do on the 1st");
});

test("nothing the game says still goes by the day", () => {
  const files = [...readdirSync("src", { recursive: true }).map((f) => `src/${f}`), ...readdirSync("docs").map((f) => `docs/${f}`), ...readdirSync(".")].filter((f) => /\.(tsx?|js|md)$/.test(f) && !/supabase\/types|routeTree/.test(f));
  expect(files.length).toBeGreaterThan(300);
  for (const f of files) {
    const text = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    for (const line of text.split("\n").filter((l) => /shard|chest/i.test(l))) expect(`${f}: ${line}`).not.toMatch(/daily shards|(shards?|chests?|fills?)\b[^.\n]{0,40}\b(a|every|each) day\b(?!s)|chest[^.\n]{0,30}tomorrow/i);
  }
});

test("a chest is filled by the server's round, and its player hears about it once", () => {
  const hook = readFileSync("src/routes/api/public/hooks/cleanup-stale-challenges.ts", "utf8"), round = readFileSync("src/lib/chest-round.server.ts", "utf8");
  expect(hook).toContain("m.chestRound()");
  const [title, body] = [/title: "([^"]+)"/.exec(round)![1], /holds\)\} ([^`]+)`/.exec(round)![1]];
  // The bell's line is written with the shards. The phone says the same.
  expect(weekly).toContain(`'chest_full', '${title}', holds || ' ${body}', '/create'`);
  expect(weekly).toContain("FOR UPDATE SKIP LOCKED");
  for (const [, name] of weekly.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(weekly).toContain(`'${name}(`);
});

test("each raid pack goes with the badge of its level", () => {
  for (const r of RAID_SHARDS) expect(badgeOf(r.badge)?.line).toBe(`Dungeon Raid, ${r.level}`);
});

test("a free week is two pieces with their drawings, or more, and a big game takes many of them", () => {
  expect(2 * (SHARDS.newPiece + SHARDS.drawing) + SHARDS.ask).toBeLessThanOrEqual(SHARDS.chest);
  const big = SHARDS.game + MAX_NEW * (SHARDS.newPiece + SHARDS.drawing) + SHARDS.drawing;
  expect(big / SHARDS.chest).toBeGreaterThan(2);
});

test("on the busiest day the AI costs about what the community chest gets from us in a month", () => {
  // Real prices in cents: half a cent an ask at most, 1.7 a drawing. 800 shards are a dollar.
  expect(SHARDS.drawing / 8).toBeGreaterThan(1.7);
  const day = MAKER_LIMITS.wizard * 0.5 + MAKER_LIMITS.drawing * 1.7;
  expect(day).toBeLessThanOrEqual((SHARDS.community / 800) * 100);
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
});

test("every badge and level brings shards, and more for the hard ones", () => {
  expect(shardsFor(EARLY.badge)).toBe(100);
  expect(shardsFor("dungeon-raid-impossible")).toBe(500);
  expect(shardsFor("first-comment")).toBe(25);
  expect([2, 3, 4, 10].map(levelShards)).toEqual([50, 100, 150, 450]);
});

test("a badge that goes by the word of the player's device waits until the server has seen a real game", () => {
  const waits = [...free.match(/own_word text\[\] := ARRAY\[([^\]]+)\]/)![1].matchAll(/'([\w-]+)'/g)].map((m) => m[1]).sort();
  const solo = ["games", "wins", "streak", "pawn_mates", "hard_wins", "sets", "quick_mates", "long_games", "stalemates"];
  expect(waits).toEqual(BADGES.filter((b) => b.count && solo.includes(b.count)).map((b) => b.id).sort());
  // Nobody can say that about themselves.
  expect(free).not.toMatch(/GRANT .*authenticated/);
});

test("the free fixes are only for the server too, and a visitor's ask can be put right after signing up", () => {
  for (const [, name] of gifts.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(gifts).toContain(`'${name}(`);
  expect(gifts).toContain("REVOKE ALL ON public.wizard_answers FROM anon, authenticated");
  expect(gifts).toContain("user_id = _user OR user_id IS NULL");
  expect(notNow("fixes", false, null, 8)).toBe("That was the last free try for today");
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
  expect(shardNews([{ what: "dungeon-raid-normal", shards: 150 }, { what: "dungeon-raid-hard", shards: 250 }])).toEqual({ got: "+400 bonus shards", why: "You won them in Dungeon Raid. They stay until you use them." });
  expect(shardNews([{ what: "credits", shards: 720 }])!.why).toContain("free drawings");
  expect(shardNews([{ what: "credits", shards: 800 }, { what: "dungeon-raid-hard", shards: 250 }])!.got).toBe("+1,050 bonus shards");
  const old = ["the-escape-easy", "first-game", "level:2", "level:3"].map((what) => ({ what, shards: 50 }));
  expect(shardNews(old)!.why).toBe("For 2 badges and levels 2 to 3. They stay until you use them.");
  expect(shardNews([{ what: "first-comment", shards: 25 }])).toEqual({ got: "+25 bonus shards", why: "For the First comment badge. They stay until you use them." });
  expect(shardNews([{ what: "early-adopter", shards: 100 }, { what: "level:2", shards: 50 }])!.why).toBe("For level 2. Thank you for being here early. They stay until you use them.");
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
  const plain = (sql + gifts + free + prices + weekly).replace(/--.*$/gm, "");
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
  const { ask, game, newPiece, drawing, coach, training, guide, small, picture } = SHARDS;
  expect(PRICES.map((p) => p.n).sort()).toEqual([ask, game, newPiece, newPiece, drawing, coach, training, training, guide, small, picture].sort());
  expect(new Set(PRICES.map((p) => p.what)).size).toBe(PRICES.length);
  expect(SHARD_REWARDS.flatMap((r) => ("n" in r ? [r.n] : []))).toEqual([FIRST_SHARE.shards, FRIEND.shards, ...(Date.now() < EARLY.until ? [EARLY.shards] : []), BADGE_SHARDS, ...RAID_SHARDS.map((r) => r.shards)]);
  expect(runsLow({ daily: 10, extra: 4 })).toBe(true);
  expect(runsLow({ daily: 0, extra: SHARDS.drawing })).toBe(false);
  expect(SHARD_REWARDS[0]).toEqual({ what: "Your chest fills back up to the top every week", line: "7 days after you first use some" });
  expect(askLine({ daily: 50, extra: 46 }, false)).toBe(`A new piece takes ${newPiece} of your 96 shards.`);
  expect(askLine({ daily: 50, extra: 46 }, true)).toBe(`A change takes ${ask} of your 96 shards.`);
  expect(askLine({ daily: 0, extra: 0, fills_at: inDays(3) }, true)).toBe(`A change takes ${ask} shards, and you have none left. Your chest fills up in 3 days.`);
  expect(askLine({ daily: 3, extra: 0, fills_at: inDays(0.2) }, false)).toBe(`A new piece takes ${newPiece} shards, and you have 3 left. Your chest fills up in 5 hours.`);
  expect(helpNotNow(1, { fills_at: inDays(7) })).toBe("That takes 1 shard. Your chest fills up in 7 days.");
  expect(helpNotNow(8, {})).toBe("That takes 8 shards.");
  expect(fillLine({ filled: 0, daily: 40, size: 100 })).toBeNull();
  expect(fillLine({ filled: 60, daily: 100, size: 100 })).toEqual({ got: "+60 shards", why: "From the community chest. Yours is full again." });
  expect(fillLine({ filled: 57, daily: 57, size: 500, low: true })?.why).toBe("From the community chest. It's low, so everyone gets the same part for now.");
  expect([0, 10_000, 12_400].map(overflow)).toEqual([0, 0, 2400]);
});

test("a game's price is said before they ask: what it takes, each new piece, and how many they can pay for", () => {
  const { game, ask, newPiece } = SHARDS, has = (n: number) => ({ daily: 0, extra: n, fills_at: inDays(2) });
  expect(gameAskLine(has(game + newPiece * 9), false)).toBe(`A new game takes ${game} shards, and each new piece ${newPiece} more. You have ${game + newPiece * 9}.`);
  expect(gameAskLine(has(game + newPiece * 2 + 1), false)).toBe(`A new game takes ${game} shards, and each new piece ${newPiece} more. Your ${game + newPiece * 2 + 1} are enough for 2 new pieces.`);
  expect(gameAskLine(has(ask + newPiece), true)).toBe(`A change takes ${ask} shards, and each new piece ${newPiece} more. Your ${ask + newPiece} are enough for 1 new piece.`);
  expect(gameAskLine(has(ask), true)).toContain(`Your ${ask} aren't enough for a new piece.`);
  expect(gameAskLine(has(game - 1), false)).toBe(`A new game takes ${game} shards, and you have ${game - 1} left. Your chest fills up in 2 days.`);
  expect([0, game - 1, game, game + newPiece - 1, game + newPiece, 1e6].map((n) => roomForNew(n, false))).toEqual([0, 0, 0, 0, 1, MAX_NEW]);
});

/** One free redraw for each paid picture. It replaces three functions of the files before. */
const redraw = readFileSync("supabase/migrations/20261230040000_free_redraw.sql", "utf8");

test("the game and the database agree on the free redraws, and only the server can take one", () => {
  expect(REDRAWS.each).toBe(1);
  expect(redraw).toContain(`count(*) >= ${REDRAWS.day}`);
  expect(redraw).toContain(`fixes < ${FIXES.each}`);
  // An ask of the Wizard has a mark that a drawing hasn't. Those from before the mark took 4.
  expect(prices).toContain("AND NOT redraw AND (is_ask OR daily + extra <= 4)");
  for (const [, name] of prices.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)) expect(prices).toContain(`'${name}(`);
  const made = [...redraw.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)].map((m) => m[1]);
  const locked = [...redraw.match(/ARRAY\[(.*?)\]/)![1].matchAll(/'(\w+)\(/g)].map((m) => m[1]);
  expect(locked.sort()).toEqual(made.sort());
});

test("the last drawing can be drawn again for a day, also after leaving the page", () => {
  const it = { id: "a", at: Date.now(), job: { is: "change", text: "a cape", of: "ab" } as const };
  keepRedraw("p1", it);
  expect(redrawFor("p1")).toEqual(it);
  expect(redrawFor("p2")).toBeNull();
  expect(redrawFor(null)).toBeNull();
  keepRedraw("p1", { ...it, at: Date.now() - 86_400_001 });
  expect(redrawFor("p1")).toBeNull();
  keepRedraw("p1", it);
  keepRedraw("p1", null);
  expect(redrawFor("p1")).toBeNull();
  kept.set("wizard-redraw:p3", "{broken");
  expect(redrawFor("p3")).toBeNull();
});
