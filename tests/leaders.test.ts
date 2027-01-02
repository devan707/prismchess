import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { beaten, clockOf, countsHere, placesLine, possible, SHOWS_AT, shown, toBeat, turnsIn } from "@/lib/leaders";

// Who is on the leaderboards and in what order, in a real database that lives in this test.
const sql = readFileSync("supabase/migrations/20270101070000_leaderboards.sql", "utf8");
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [ANN, BEN, CAT, STAFF, NPC, GUEST, HIDES, BANNED, NEW] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(id) as string[];
const FORMER = "f0f0f0f0-0000-4000-8000-000000000001";
let db: PGlite;
const rows = async (q: string) => (await db.query<Record<string, unknown>>(q)).rows.map((r) => Object.values(r));

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key, is_anonymous boolean);
    create table public.profiles (id uuid primary key, onboarded boolean default true, show_stats boolean not null default true, suspended_until timestamptz);
    create table public.npcs (id uuid); create table public.user_roles (user_id uuid, role text);
    create table public.player_levels (user_id uuid, points int);
    create table public.published_games (author_id uuid, is_hidden boolean default false, play_count int, like_count int);
    create table public.player_badges (user_id uuid, badge text, earned_at timestamptz);
    create table public.quest_records (user_id uuid, quest text, level text, tries int not null default 0, wins int not null default 0, turns int, ms int, primary key (user_id, quest, level));
    create function public.is_former(_id uuid) returns boolean language sql immutable as $$ select _id = '${FORMER}'::uuid $$;
  `);
  await db.exec(sql);
  await db.exec(sql); // safe to run twice
  for (const who of [ANN, BEN, CAT, STAFF, NPC, GUEST, HIDES, BANNED, NEW, FORMER]) await db.exec(`insert into auth.users values ('${who}', ${who === GUEST}); insert into public.profiles (id) values ('${who}');
    insert into public.player_levels values ('${who}', ${who === ANN ? 30 : who === BEN || who === CAT ? 20 : 99})`);
  await db.exec(`
    insert into public.npcs values ('${NPC}'); insert into public.user_roles values ('${STAFF}', 'moderator'), ('${ANN}', 'user');
    update public.profiles set show_stats = false where id = '${HIDES}'; update public.profiles set suspended_until = now() + interval '1 day' where id = '${BANNED}';
    update public.profiles set onboarded = false where id = '${NEW}'; update public.profiles set suspended_until = now() - interval '1 day' where id = '${BEN}';`);
}, 60_000);

test("only players who can be there are ranked, equals share a place, and you always see yours", async () => {
  expect(await rows(`select place, user_id, score, total from public.leaders('points')`)).toEqual([[1, ANN, 30, 3], [2, BEN, 20, 3], [2, CAT, 20, 3]]);
  expect(await rows(`select place, user_id from public.leaders('points', _me => '${CAT}', _most => 1)`)).toEqual([[1, ANN], [2, CAT]]);
  expect((await rows(`select user_id from public.leaders('points', _staff => true)`))[0]).toEqual([STAFF]);
});

test("makers need 10 plays, more plays go first, then likes", async () => {
  await db.exec(`insert into public.published_games values ('${ANN}', false, 9, 50), ('${BEN}', false, 6, 0), ('${BEN}', false, 6, 1), ('${CAT}', false, 12, 3), ('${ANN}', true, 90, 9)`);
  expect(await rows(`select place, user_id, score, more from public.leaders('makers')`)).toEqual([[1, CAT, 12, 3], [2, BEN, 12, 1]]);
});

test("Dark Prism goes by levels won, then prizes, then who was first", async () => {
  const won = (who: string, badge: string, day: number) => `('${who}', '${badge}', '2027-01-0${day}')`;
  await db.exec(`insert into public.player_badges values ${[won(ANN, "the-road-easy", 1), won(ANN, "the-road-hard", 1), won(ANN, "early-adopter", 1), won(BEN, "the-road-easy", 3), won(BEN, "the-gate-easy", 3), won(CAT, "the-road-hard", 2), won(CAT, "the-gate-hard", 2)].join()}`);
  expect(await rows(`select place, user_id, score, more from public.leaders('quests', '{the-road-easy,the-road-hard,the-gate-easy,the-gate-hard}')`))
    .toEqual([[1, CAT, 2, 2], [2, BEN, 2, 2], [3, ANN, 1, 2]]);
});

test("only turns and times the server checked are compared, and only better ones replace them", async () => {
  await db.exec(`insert into public.quest_records (user_id, quest, level, turns, ms) values ('${CAT}', 'the-road', 'easy', 1, 1), ('${ANN}', 'the-road', 'easy', 2, 2)`);
  await db.exec(`select public.keep_best('${ANN}', 'the-road', 'easy', 40, 90000); select public.keep_best('${ANN}', 'the-road', 'easy', 50, 80000); select public.keep_best('${BEN}', 'the-road', 'easy', 30, null)`);
  expect(await rows(`select place, user_id, score, more from public.quest_best('the-road', 'easy', 'turns')`)).toEqual([[1, BEN, 30, null], [2, ANN, 40, 80000]]);
  expect(await rows(`select place, user_id, score from public.quest_best('the-road', 'easy', 'time')`)).toEqual([[1, ANN, 80000]]);
  expect(await rows(`select tries, turns from public.quest_records where user_id = '${ANN}'`)).toEqual([[0, 2]]); // their own stay as they were
});

test("somebody is online for 6 minutes, and forgotten after an hour", async () => {
  await db.exec(`select public.im_here('a'); select public.im_here('a'); insert into public.here_now values ('b', now() - interval '7 minutes'), ('c', now() - interval '2 hours')`);
  expect((await rows(`select online, players from public.player_counts()`))[0]).toEqual([1, 6]);
  await db.exec(`select public.im_here('d')`);
  expect(await rows(`select who from public.here_now order by who`)).toEqual([["a"], ["b"], ["d"]]);
});

test("players can't reach any of it by themselves", async () => {
  for (const call of ["leaders('points')", "player_counts()", "on_boards()", `keep_best('${ANN}', 'the-road', 'easy', 1, 1)`, "im_here('x')", "quest_best('the-road', 'easy', 'turns')"])
    await expect(db.transaction(async (tx) => { await tx.exec("set local role authenticated"); await tx.query(`select * from public.${call}`); })).rejects.toThrow("permission denied");
});

test("a board or a number shows itself once it's big enough, and not before", () => {
  expect(SHOWS_AT).toEqual({ points: 10, makers: 5, quests: 5, players: 250, online: 5 });
  expect(shown("online", 4)).toBeUndefined();
  expect(shown("online", 5)).toBe(5);
});

test("turns are counted from the moves, and a time nobody can play is left out", () => {
  expect(turnsIn("the-road", 41)).toBe(21); // every other move is the enemies'
  expect(turnsIn("the-courtyard", 28)).toBe(28); // there only the heroes' moves are kept
  expect(turnsIn("the-roof", 28)).toBe(14);
  expect(possible(20, 9_000)).toBeNull();
  expect(possible(20, 61_000)).toBe(61_000);
  expect(possible(20, undefined)).toBeNull();
  expect(clockOf(61_000)).toBe("1:01");
  expect(clockOf(3_723_000)).toBe("1:02:03");
});

test("only the real site counts who's online", () => {
  expect(["www.prismchess.app", "prismchess.app", "prismchess.lovable.app"].every(countsHere)).toBe(true);
  expect(["localhost", "id-preview--0.lovable.app", "notprismchess.app"].some(countsHere)).toBe(false);
});

test("a best only comes from a win the server played over", () => {
  const ran = Bun.spawnSync(["bun", "test", "./tests/fixtures/give-chest-server.ts"]);
  expect(ran.stderr.toString()).toContain(" 0 fail");
}, 60_000);

test("the two records of a level can belong to two players, and staff hold none", async () => {
  await db.exec(readFileSync("drizzle/migrations/0021_quest_tops.sql", "utf8"));
  await db.exec(`select public.keep_best('${STAFF}', 'the-gate', 'hard', 1, 500); select public.keep_best('${ANN}', 'the-gate', 'hard', 20, 90000); select public.keep_best('${CAT}', 'the-gate', 'hard', 25, 60000); select public.keep_best('${CAT}', 'the-gate', 'easy', 9, null)`);
  expect(await rows(`select level, way, user_id, score from public.quest_tops('the-gate')`)).toEqual([["easy", "turns", CAT, 9], ["hard", "time", CAT, 60000], ["hard", "turns", ANN, 20]]);
  await expect(db.transaction(async (tx) => { await tx.exec("set local role authenticated"); await tx.query("select * from public.quest_tops()"); })).rejects.toThrow("permission denied");
});

test("a win is measured against your own fewest turns and your own best time, each by itself", () => {
  expect(beaten(undefined, { turns: 22, ms: 255_000 })).toContain("first record");
  expect(beaten({ turns: 24, ms: 272_000 }, { turns: 22, ms: 255_000 })).toBe("New personal best: 2 fewer turns and 0:17 faster!");
  expect(beaten({ turns: 24, ms: 200_000 }, { turns: 23, ms: 255_000 })).toBe("New personal best: 1 fewer turn!");
  expect(beaten({ turns: 20, ms: 200_000 }, { turns: 20, ms: 200_000 })).toBe("Your best: 20 turns · 3:20.");
  expect(placesLine({ turns: 3, time: 11 })).toBe("On the leaderboard you're 3rd for fewest turns and 11th for best time.");
  expect(placesLine({ turns: null, time: null })).toBeNull();
});

test("the feed asks for a record on a level you can play, when there is one", () => {
  const all = [{ quest: "the-escape" }, { quest: "the-roof" }, { quest: "the-road" }];
  expect([0, 1, 2].map((d) => toBeat(all, (q) => q !== "the-roof", d)?.quest)).toEqual(["the-escape", "the-road", "the-escape"]);
  expect(toBeat(all, () => false, 1)?.quest).toBe("the-roof");
  expect(toBeat([], () => true, 5)).toBeUndefined();
});
