import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { SHARDS } from "../src/lib/shards";

// The community chest in a real database that lives in this test. We fill it once a month, and a player's own chest every week.
const file = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
const sql = file("20270101030000_monthly_chest");
let db: PGlite;
const one = async (q: string) => Object.values((await db.query<Record<string, unknown>>(q)).rows[0]!)[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table public.community_chest (one boolean primary key default true, shards int not null default 0, filled_for date,
      low_at int default 2500, enough_at int default 4000, low boolean default false);
    insert into public.community_chest default values;
    create table public.chests (user_id uuid primary key default gen_random_uuid(), fills_at timestamptz, had_part boolean default false);
    create function public.next_monday() returns timestamptz language sql as 'select now()';
    ${sql}
    ${sql}
  `);
}, 60_000);

test("we fill it once a month, and not again in the same month, however empty it is", async () => {
  expect(await one("select public.community_shards()")).toBe(SHARDS.community);
  await db.exec("update public.community_chest set shards = 7 where one");
  expect(await one("select public.community_shards()")).toBe(7);
  await db.exec("update public.community_chest set filled_for = (filled_for - interval '1 month')::date where one");
  expect(await one("select public.community_shards()")).toBe(SHARDS.community);
});

test("what players gave on top stays when the month is over", async () => {
  await db.exec("update public.community_chest set shards = 14000, filled_for = (filled_for - interval '1 month')::date where one");
  expect(await one("select public.community_shards()")).toBe(14_000);
});

test("the next fill is the 1st, by California time", async () => {
  expect(await one("select to_char(public.next_fill() at time zone 'America/Los_Angeles', 'DD HH24:MI')")).toBe("01 00:00");
  expect(await one("select public.next_fill() > now() and public.next_fill() <= now() + interval '32 days'")).toBe(true);
});

test("a low one is shared evenly until the 1st, and says so", async () => {
  await db.exec("update public.community_chest set shards = 120, low = true where one; insert into public.chests (fills_at) select now() from generate_series(1, 4)");
  expect(await one("select public.part_when_low()")).toBe(30);
  expect(await one("select bool_and(public.full_by(user_id) = public.next_fill()) from public.chests")).toBe(true);
});
