import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { plainSearch } from "@/lib/npc-chat";
import { inOrder } from "@/lib/popular";

const SQL = readFileSync("supabase/migrations/20270101060000_popular_and_npc_chat.sql", "utf8");
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

test("popular takes real plays by real people, and an admin writes to an NPC as often as he likes", async () => {
  const db = new PGlite();
  const limit = readFileSync("drizzle/migrations/0011_popular_and_npc_chat.sql", "utf8");
  expect(limit).toBe(SQL);
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create table public.published_games (id uuid, is_hidden boolean, play_count int, like_count int, comment_count int, rating_count int);
    create table public.game_people (game_id uuid, who text);
    create table public.custom_pieces (id uuid, visibility text, is_hidden boolean, play_count int, like_count int, comment_count int);
    create table public.user_roles (user_id uuid, role text);
    create table public.dm_messages (id uuid primary key default gen_random_uuid(), sender_id uuid);
    create table public.npc_rules (id uuid primary key);
    create table public.npc_replies (id uuid primary key, kind text);
    create function public.is_npc(uuid) returns boolean language sql as $$ select false $$;
    create function public.npc_message_limit() returns trigger language plpgsql as $$ begin
  IF public.is_npc(NEW.sender_id) OR NOT EXISTS (
      SELECT 1) THEN return new; end if;
      raise exception 'That is your 5 messages'; end $$;
    create trigger l before insert on public.dm_messages for each row execute function public.npc_message_limit();
  `);
  await db.exec(SQL);
  await db.exec(SQL); // safe to run twice
  const game = (n: number, hidden: boolean, plays: number, likes: number, comments: number, ratings: number, people: number) => db.exec(
    `insert into public.published_games values ('${id(n)}', ${hidden}, ${plays}, ${likes}, ${comments}, ${ratings}); insert into public.game_people select '${id(n)}', 'p' || g from generate_series(1, ${people}) g;`);
  await game(1, false, 1, 9, 9, 0, 1); // Liked, and hardly played.
  await game(2, false, 30, 0, 0, 0, 4); // Played over and over by a few.
  await game(3, false, 12, 1, 1, 3, 5); // 29
  await game(4, false, 28, 0, 0, 0, 9); // 28
  await game(5, true, 90, 9, 9, 9, 50);
  const popular = async (of: string) => (await db.query<{ id: string; points: number }>(`select * from public.popular_${of}()`)).rows.map((r) => [r.id, r.points]);
  expect(await popular("games")).toEqual([[id(3), 29], [id(4), 28]]);
  await db.exec(`insert into public.custom_pieces values ('${id(1)}', 'public', false, 0, 9, 9), ('${id(2)}', 'public', false, 40, 0, 0), ('${id(3)}', 'private', false, 90, 0, 0), ('${id(4)}', 'public', false, 36, 1, 0)`);
  expect(await popular("pieces")).toEqual([[id(4), 41], [id(2), 40]]);

  await db.exec(`insert into public.user_roles values ('${id(1)}', 'admin'), ('${id(2)}', 'moderator'); insert into public.dm_messages (sender_id) values ('${id(1)}')`);
  await expect(db.exec(`insert into public.dm_messages (sender_id) values ('${id(2)}')`)).rejects.toThrow("5 messages");
}, 60_000);

test("popular keeps the database's order, and leaves out what's gone", () => {
  expect(inOrder([{ id: "a" }, { id: "b" }], ["b", "gone", "a"])).toEqual([{ id: "b" }, { id: "a" }]);
});

test("a search never turns into another question", () => {
  expect(plainSearch('50%_(a),"b"')).toBe("%50\\%\\_ a   b%");
});

test("only admins reach the chat, and what it writes waits for a tap", () => {
  const fns = readFileSync("src/lib/npc-chat.functions.ts", "utf8");
  expect(fns.match(/createServerFn\(/g)?.length).toBe(fns.match(/\.middleware\(\[adminOnly\]\)/g)?.length);
  const ran = Bun.spawnSync(["bun", "test", "./tests/fixtures/npc-chat-server.ts"]);
  expect(ran.stderr.toString()).toContain(" 0 fail");
}, 60_000);
