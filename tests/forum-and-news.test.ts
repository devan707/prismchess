import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const SQL = existsSync("forum_news.sql") ? "forum_news.sql" : `drizzle/migrations/${readdirSync("drizzle/migrations").find((f) => f.endsWith("_forum_topics_and_planned_news.sql"))}`;
const ADMIN = "00000000-0000-0000-0000-000000000001";
const db = new PGlite();
const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;
const threads = async (args = "") => (await rows<{ t: { title: string; section: string; reply_count: number }[] }>(`select public.public_forum_threads(${args}) t`))[0]!.t;

beforeAll(async () => {
  await db.exec(`
    create role authenticated; create role anon; create role service_role; create schema auth; create schema cron;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create table cron.job (jobname text primary key, schedule text, command text);
    create function cron.schedule(text, text, text) returns void language sql as 'insert into cron.job values ($1, $2, $3)';
    create function cron.unschedule(text) returns void language sql as 'delete from cron.job where jobname = $1';
    create table public.user_roles (user_id uuid, role text, created_at timestamptz default now());
    insert into public.user_roles values ('${ADMIN}', 'admin');
    create table public.forum_topics (id uuid primary key default gen_random_uuid(), author_id uuid not null, title text, body text default '', category text, update_kind text, pictures jsonb default '[]',
      is_pinned boolean not null default false, is_featured boolean default false, is_hidden boolean not null default false, is_announcement boolean default false,
      created_at timestamptz default now(), last_activity_at timestamptz default now(), reply_count int default 0, like_count int default 0, test_question text,
      shared_position jsonb, shared_design jsonb, shared_game_id uuid, shared_piece_id uuid, shared_builtin_id text);
    create table public.forum_replies (id uuid primary key default gen_random_uuid(), topic_id uuid, author_id uuid, created_at timestamptz default now(), is_hidden boolean default false);
    create table public.announcements (id uuid primary key default gen_random_uuid(), title text, body text default '', kind text default 'update', pinned boolean default false, active boolean default true,
      forum_topic_id uuid, published_at timestamptz default now(), created_by uuid, pictures jsonb default '[]', to_forum boolean default false);
    create function public.blank_emails(text) returns text language sql as $$ select regexp_replace($1, '\\S+@\\S+', '…', 'g') $$;
    create function public.forum_author_name(uuid) returns text language sql as $$ select 'Someone'::text $$;
    create function public.forum_post_reported(_type text, _id uuid) returns boolean language sql as $$
      select (_type = 'forum_topic' and exists (select 1 from public.forum_topics where id = _id and is_hidden)) or (_type = 'forum_reply' and exists (select 1 from public.forum_replies where id = _id and is_hidden)) $$;
    ${readFileSync(SQL, "utf8")}
  `);
}, 30_000);
beforeEach(async () => { await db.exec("delete from public.announcements; delete from public.forum_replies; delete from public.forum_topics;"); });

const news = async (cols: Record<string, string | boolean>) => (await db.query<{ id: string; forum_topic_id: string | null }>(
  `insert into public.announcements (${Object.keys(cols)}) values (${Object.keys(cols).map((_, i) => `$${i + 1}`)}) returning *`, Object.values(cols))).rows[0]!;
const thread = (id: string | null) => rows<{ is_hidden: boolean; is_pinned: boolean; title: string; category: string }>(`select is_hidden, is_pinned, title, category from public.forum_topics where id = '${id}'`).then((r) => r[0]);

test("planned news stays out of Home and the forum until its time, then goes out by itself once", async () => {
  const { id } = await news({ title: "Soon", active: false, to_forum: true, publish_at: "2099-03-04T17:30:20Z" });
  expect(await rows("select jobname, schedule from cron.job")).toEqual([{ jobname: `announce-${id}`, schedule: "30 17 4 3 *" }]);
  expect(await rows("select public.publish_due_announcements() n")).toEqual([{ n: 0 }]);
  expect(await threads("'updates'")).toEqual([]);

  await db.exec(`update public.announcements set publish_at = now() - interval '2 minutes' where id = '${id}'`);
  expect(await rows("select public.publish_due_announcements() n")).toEqual([{ n: 1 }]);
  expect(await rows("select active, publish_at from public.announcements")).toEqual([{ active: true, publish_at: null }]);
  expect((await threads("'updates'")).map((t) => t.title)).toEqual(["Soon"]);
  expect(await rows("select * from cron.job")).toEqual([]);
  expect(await rows("select public.publish_due_announcements() n")).toEqual([{ n: 0 }]);
});

test("a new time replaces the old one, and no time or a deleted draft plans nothing", async () => {
  const { id } = await news({ title: "Soon", active: false, publish_at: "2099-03-04T17:30:00Z" });
  await db.exec(`update public.announcements set publish_at = '2099-12-31T00:05:00Z' where id = '${id}'`);
  expect(await rows("select schedule from cron.job")).toEqual([{ schedule: "5 0 31 12 *" }]);
  await db.exec(`update public.announcements set publish_at = null where id = '${id}'`);
  expect(await rows("select * from cron.job")).toEqual([]);
  const other = await news({ title: "Never", active: false, publish_at: "2099-03-04T17:30:00Z" });
  await db.exec(`delete from public.announcements where id = '${other.id}'`);
  expect(await rows("select * from cron.job")).toEqual([]);
});

test("the thread follows its announcement: words, pin, taken down and back with the same replies", async () => {
  const a = await news({ title: "Hello", to_forum: true, pinned: true });
  expect(await thread(a.forum_topic_id)).toEqual({ is_hidden: false, is_pinned: true, title: "Hello", category: "updates" });
  await db.exec(`update public.announcements set active = false where id = '${a.id}'`);
  expect(await thread(a.forum_topic_id)).toMatchObject({ is_hidden: true, is_pinned: false });
  await db.exec(`update public.announcements set active = true, title = 'Hello again' where id = '${a.id}'`);
  expect(await thread(a.forum_topic_id)).toMatchObject({ is_hidden: false, is_pinned: true, title: "Hello again" });
  await db.exec(`update public.announcements set pinned = false where id = '${a.id}'`);
  expect(await thread(a.forum_topic_id)).toMatchObject({ is_pinned: false });
  expect(await rows("select count(*)::int n from public.forum_topics")).toEqual([{ n: 1 }]);
});

test("a thread hidden by a report stays hidden when its news is edited, and a thread that's only linked is never touched", async () => {
  const a = await news({ title: "Hello", to_forum: true });
  await db.exec(`update public.forum_topics set is_hidden = true; update public.announcements set title = 'Edited'`);
  expect(await thread(a.forum_topic_id)).toMatchObject({ is_hidden: true });
  await db.exec("delete from public.announcements; delete from public.forum_topics");
  const [t] = await rows<{ id: string }>(`insert into public.forum_topics (author_id, title, category, is_pinned) values ('${ADMIN}', 'Talk about it', 'dark-prism', true) returning id`);
  await news({ title: "Dark Prism", to_forum: false, forum_topic_id: t!.id });
  await db.exec("update public.announcements set active = false; delete from public.announcements");
  expect(await thread(t!.id)).toEqual({ is_hidden: false, is_pinned: true, title: "Talk about it", category: "dark-prism" });
});

test("threads fall into their topics, and can be found and sorted", async () => {
  await db.exec(`
    insert into public.forum_topics (title, author_id, category, shared_position, is_pinned, is_hidden, created_at, last_activity_at, reply_count, body) values
      ('Talk', '${ADMIN}', null, null, false, false, now() - interval '9 days', now() - interval '1 day', 1, 'write to me@home.com'), ('Pinned', '${ADMIN}', null, null, true, false, now() - interval '20 days', now() - interval '20 days', 0, ''),
      ('My Pawn took a Queen', '${ADMIN}', null, '{}', false, false, now() - interval '2 days', now() - interval '2 days', 0, ''), ('How?', '${ADMIN}', 'help', null, false, false, now() - interval '3 days', now() - interval '3 days', 0, ''),
      ('News about Pawns', '${ADMIN}', 'updates', null, false, false, now(), now(), 0, ''), ('Hidden', '${ADMIN}', 'help', null, false, true, now(), now(), 0, '');
    insert into public.forum_replies (topic_id, author_id) select id, '${ADMIN}' from public.forum_topics where title = 'Talk';`);
  const titles = async (args = "") => (await threads(args)).map((t) => t.title);
  expect(await titles()).toEqual(["Pinned", "Talk", "My Pawn took a Queen", "How?"]);
  expect(await titles("'general'")).toEqual(["Pinned", "Talk"]);
  expect(await titles("'moments'")).toEqual(["My Pawn took a Queen"]);
  expect(await titles("'help'")).toEqual(["How?"]);
  expect(await titles("null, null, 'new'")).toEqual(["My Pawn took a Queen", "How?", "Talk", "Pinned"]);
  expect(await titles("null, null, 'replies'")).toEqual(["Talk", "My Pawn took a Queen", "How?", "Pinned"]);
  expect(await titles("null, null, 'open'")).toEqual(["My Pawn took a Queen", "How?", "Pinned"]);
  expect(await titles("null, 'PAWN'")).toEqual(["News about Pawns", "My Pawn took a Queen"]);
  // An address a visitor can't see can't be found either.
  expect(await titles("null, 'me@home.com'")).toEqual([]);
  expect((await rows<{ s: Record<string, { threads: number }> }>("select public.forum_sections() s"))[0]!.s).toMatchObject({ general: { threads: 2 }, moments: { threads: 1 }, help: { threads: 1 }, updates: { threads: 1 } });
});
