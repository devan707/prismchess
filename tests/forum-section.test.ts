import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("a player can start a topic in the Dark Prism and Help sections, in no other one, and can't pin it or move it", async () => {
  const db = new PGlite();
  await db.exec(`
    create role authenticated; create role anon; create schema auth; grant usage on schema auth, public to authenticated;
    create type public.app_role as enum ('admin', 'moderator', 'user');
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create function public.has_role(uuid, public.app_role) returns boolean language sql as 'select false';
    create function auth.jwt() returns jsonb language sql as 'select null::jsonb'; create role service_role; create table public.profiles (id uuid primary key);
    create table public.forum_topics (title text, body text, edited_at timestamptz, created_at timestamptz, last_activity_at timestamptz,
      is_pinned boolean, is_featured boolean, is_announcement boolean, category text, update_kind text, pictures jsonb, like_count int, reply_count int);
    grant all on public.forum_topics to authenticated;
    ${readFileSync("supabase/migrations/20270101040000_help_forum_and_your_games.sql", "utf8")}
    create trigger check_forum_post before insert or update on public.forum_topics for each row execute function public.check_forum_post();
    set role authenticated;
    insert into public.forum_topics (title, category, is_pinned) values ('a', 'dark-prism', true), ('b', 'updates', false), ('c', 'featured-showcase', false), ('d', null, false), ('e', 'help', false);
    update public.forum_topics set category = 'dark-prism' where title = 'd';
  `);
  const { rows } = await db.query("select title, category, is_pinned from public.forum_topics order by title");
  expect(rows).toEqual([["a", "dark-prism"], ["b", null], ["c", null], ["d", null], ["e", "help"]].map(([title, category]) => ({ title, category, is_pinned: false })));
}, 30_000);
