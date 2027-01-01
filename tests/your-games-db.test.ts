import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Who keeps and reads the games taken off Home, in a real database that lives in this test.
const ANN = "00000000-0000-0000-0000-00000000000a", BEN = "00000000-0000-0000-0000-00000000000b";
let db: PGlite;
const as = (who: string, query: string, guest = false) => db.transaction(async (tx) => {
  await tx.query("select set_config('test.claims', $1, true)", [JSON.stringify({ sub: who, is_anonymous: guest })]);
  await tx.exec("set local role authenticated");
  return (await tx.query<Record<string, unknown>>(query)).rows;
});
const keep = (who: string, games: string) => `insert into public.your_games_off (user_id, games) values ('${who}', '${games}') on conflict (user_id) do update set games = excluded.games`;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role; create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('test.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create type public.app_role as enum ('admin', 'moderator', 'user'); create function public.has_role(uuid, public.app_role) returns boolean language sql as 'select false';
    create table public.profiles (id uuid primary key); insert into public.profiles values ('${ANN}'), ('${BEN}');
    ${readFileSync("supabase/migrations/20270101040000_help_forum_and_your_games.sql", "utf8")}
  `);
}, 60_000);

test("a player's list is kept, changed by them, and seen by nobody else", async () => {
  await as(ANN, keep(ANN, "{builtin:a}"));
  await as(ANN, keep(ANN, "{builtin:a,game:b}"));
  expect(await as(ANN, "select games from public.your_games_off")).toEqual([{ games: ["builtin:a", "game:b"] }]);
  expect(await as(BEN, "select games from public.your_games_off")).toEqual([]);
  await expect(as(BEN, keep(ANN, "{}"))).rejects.toThrow("row-level security");
  await expect(as(BEN, keep(BEN, "{x}"), true)).rejects.toThrow("row-level security");
});
