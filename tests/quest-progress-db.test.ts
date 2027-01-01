import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Who keeps and reads a quest in progress and its records, in a real database that lives in this test.
const ANN = "00000000-0000-0000-0000-00000000000a", BEN = "00000000-0000-0000-0000-00000000000b";
const sql = readFileSync("supabase/migrations/20270101020000_quest_progress.sql", "utf8");
let db: PGlite;

async function as(who: string | null, query: string, guest = false) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.claims', $1, true)", [JSON.stringify({ sub: who, ...(who && { is_anonymous: guest }) })]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return (await tx.query<Record<string, unknown>>(query)).rows;
  });
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('test.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create table public.profiles (id uuid primary key); insert into public.profiles values ('${ANN}'), ('${BEN}');
    create table public.badges (id text primary key); insert into public.badges values ('the-road-easy'), ('the-road-hard');
  `);
  await db.exec(sql);
  await db.exec(sql); // safe to run twice
}, 60_000);

test("a level in progress is kept for its player, and nobody else sees it", async () => {
  await as(ANN, `select public.keep_quest_save('the-road', '{"past":[1]}')`);
  await as(ANN, `select public.keep_quest_save('the-road', '{"past":[1,2]}')`);
  expect(await as(ANN, "select quest, save from public.quest_saves")).toEqual([{ quest: "the-road", save: { past: [1, 2] } }]);
  expect(await as(BEN, "select * from public.quest_saves")).toEqual([]);
  await expect(as(BEN, `update public.quest_saves set save = '{}'`)).rejects.toThrow("permission denied");
});

test("records add up, and the best turns and time stay", async () => {
  await as(ANN, "select public.add_quest_record('the-road', 'hard', 3, 1, 50, 90000)");
  await as(ANN, "select public.add_quest_record('the-road', 'hard', 1, 0, null, null)");
  await as(ANN, "select public.add_quest_record('the-road', 'hard', 0, 1, 42, 120000)");
  expect(await as(ANN, "select tries, wins, turns, ms from public.quest_records")).toEqual([{ tries: 4, wins: 2, turns: 42, ms: 90000 }]);
  expect(await as(BEN, "select * from public.quest_records")).toEqual([]);
});

test("guests, visitors and made-up levels are turned away", async () => {
  await expect(as(ANN, `select public.keep_quest_save('the-road', '{}')`, true)).rejects.toThrow("Sign in first");
  await expect(as(null, `select public.keep_quest_save('the-road', '{}')`)).rejects.toThrow("permission denied");
  await expect(as(ANN, `select public.keep_quest_save('made-up', '{}')`)).rejects.toThrow("No such quest");
  await expect(as(ANN, "select public.add_quest_record('the-road', 'made-up', 1, 0, null, null)")).rejects.toThrow("No such level");
  await expect(as(ANN, "select public.add_quest_record('the-road', 'hard', -5, 0, null, null)")).rejects.toThrow("can't be right");
});

test("both go with the account", async () => {
  await db.exec(`delete from public.profiles where id = '${ANN}'`);
  expect((await db.query("select 1 from public.quest_saves union all select 1 from public.quest_records")).rows).toEqual([]);
});
