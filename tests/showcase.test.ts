import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { outsideKey, outsideLink } from "../src/lib/outside-link";
import { inFeed } from "../src/lib/showcase";

const ME = "00000000-0000-0000-0000-000000000001", MAKER = "00000000-0000-0000-0000-000000000002", GAME = "00000000-0000-0000-0000-0000000000aa";
const db = new PGlite();
const post = (title: string, bits: Record<string, string>, section = "showcase") => {
  const cols = { title, author_id: ME, category: section, ...bits };
  return db.query<Record<string, unknown>>(`insert into public.forum_topics (${Object.keys(cols)}) values (${Object.keys(cols).map((_, i) => `$${i + 1}`)}) returning *`, Object.values(cols)).then((r) => r.rows[0]);
};
/** A new day, with nothing posted yet. */
const fresh = () => db.exec(`reset role; set test.me = '${ME}'; delete from public.forum_topics; delete from public.rate_limits; set role authenticated;`);
/** Runs as the game's own server. */
const server = (sql: string) => db.exec(`reset role; alter table public.forum_topics disable trigger all; ${sql}; alter table public.forum_topics enable trigger all; set role authenticated;`);
const as = (who: string) => db.exec(`set test.me = '${who}'`);

beforeAll(async () => {
  await db.exec(`
    create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth, public to authenticated;
    create type public.app_role as enum ('admin', 'moderator', 'user');
    create function auth.uid() returns uuid language sql as $$ select current_setting('test.me')::uuid $$;
    set test.me = '${ME}';
    create function public.has_role(uuid, public.app_role) returns boolean language sql as 'select false';
    create function public.current_user_is_staff() returns boolean language sql as 'select false';
    create function public.has_slur(text) returns boolean language sql as 'select false';
    create function public.no_slurs() returns trigger language plpgsql as 'begin return new; end';
    create table public.use_limits (what text, most int, seconds int);
    create table public.rate_limits (key text primary key, hits int not null default 1, window_start timestamptz not null default now());
    create function public.take_rate_limit(_key text, _max int, _seconds int) returns boolean language sql security definer as $$
      insert into public.rate_limits as r (key) values (_key) on conflict (key) do update set hits = r.hits + 1 returning hits <= _max $$;
    create table public.published_games (id uuid primary key default gen_random_uuid(), name text);
    create table public.forum_topics (id uuid primary key default gen_random_uuid(), author_id uuid, title text, body text, edited_at timestamptz, created_at timestamptz, last_activity_at timestamptz,
      is_pinned boolean, is_hidden boolean not null default false, is_featured boolean, is_announcement boolean, category text, update_kind text, pictures jsonb, like_count int, reply_count int,
      shared_game_id uuid, shared_piece_id uuid, shared_builtin_id text, shared_design jsonb);
    grant all on public.forum_topics, public.published_games to authenticated;
    set check_function_bodies = off;
    create trigger check_forum_post before insert or update on public.forum_topics for each row execute function public.no_slurs();
    ${readFileSync("supabase/migrations/20270101080000_showcase.sql", "utf8")}
    drop trigger check_forum_post on public.forum_topics;
    create trigger check_forum_post before insert or update on public.forum_topics for each row execute function public.check_forum_post();
    insert into public.use_limits values ('forum_topics', 30, 86400);
    create table public.profiles (id uuid primary key); insert into public.profiles values ('${ME}'), ('${MAKER}');
    create table public.builtin_games (id text primary key, rating_count int, rating_sum int);
    create table public.game_ratings (id uuid primary key default gen_random_uuid(), user_id uuid, game_id uuid, builtin_id text, prisms smallint, why text, note text not null default '', created_at timestamptz, updated_at timestamptz,
      constraint game_ratings_about_one_game check (num_nonnulls(game_id, builtin_id) = 1));
    create table public.forum_replies (id uuid primary key default gen_random_uuid(), topic_id uuid, author_id uuid);
    grant all on public.game_ratings, public.forum_replies to authenticated;
    create function public.is_blocked_either(uuid, uuid) returns boolean language sql as 'select false';
    create function public.keep_rating_counts() returns trigger language plpgsql as $$ begin
      if current_user = 'authenticated' then if tg_op = 'INSERT' then new.rating_count := 0; new.rating_sum := 0; else new.rating_count := old.rating_count; new.rating_sum := old.rating_sum; end if; end if; return new; end $$;
    ${readFileSync("drizzle/migrations/0016_outside_games_and_feed_learning.sql", "utf8")}
    create trigger played_first before insert on public.game_ratings for each row execute function public.played_first();
    create trigger check_game_rating before insert or update on public.game_ratings for each row execute function public.check_game_rating();
    create trigger game_ratings_bump after insert or update or delete on public.game_ratings for each row execute function public.bump_game_rating();
    create trigger replies_bump_topic after insert or delete on public.forum_replies for each row execute function public.bump_topic_on_reply();
  `);
}, 30_000);

describe("Showcase", () => {
  test("any player can show a game from elsewhere, one from here, or an idea", async () => {
    await fresh();
    expect(await post("Hex chess", { stage: "elsewhere", outside_url: "https://someone.itch.io/hex" })).toMatchObject({ category: "showcase", stage: "elsewhere" });
    expect(await post("Mine", { stage: "here", shared_game_id: GAME })).toMatchObject({ stage: "here", outside_url: null });
    expect(await post("Just rules", { stage: "idea", test_question: "Too hard?" })).toMatchObject({ stage: "idea", test_question: "Too hard?" });
    await expect(post("No link", { stage: "elsewhere" })).rejects.toThrow("Add the link");
    await expect(post("No game", { stage: "here" })).rejects.toThrow("Pick the game");
  });

  test("an outside game has one lasting post, whatever the end of its link", async () => {
    await fresh();
    await post("Hex", { stage: "elsewhere", outside_url: "https://github.com/me/hex" });
    await server("update public.forum_topics set created_at = now() - interval '90 days'");
    await expect(post("Hex again", { stage: "elsewhere", outside_url: "https://www.github.com/Me/hex/?ref=2#top" })).rejects.toThrow("already have a post");
    for (const url of ["https://www.github.com/Me/hex/?ref=2#top", "https://itch.io", "https://a.com/x//"]) {
      expect((await db.query<{ k: string }>("select public.outside_key_of($1) k", [url])).rows[0]!.k).toBe(outsideKey(url));
    }
  });

  test("a game from here can come back after 7 days", async () => {
    await fresh();
    await post("Mine", { stage: "here", shared_game_id: GAME });
    await expect(post("Mine", { stage: "here", shared_game_id: GAME })).rejects.toThrow("last 7 days");
    await server("update public.forum_topics set created_at = now() - interval '8 days'");
    expect(await post("Mine", { stage: "here", shared_game_id: GAME })).toMatchObject({ stage: "here" });
  });

  test("five posts a day", async () => {
    await db.exec("reset role");
    expect((await db.query<{ most: number }>("select most from public.use_limits where what = 'forum_topics'")).rows).toEqual([{ most: 5 }]);
  });

  test("a maker's own answers move the post up once in 7 days, others always do", async () => {
    await fresh();
    const { id } = (await post("Hex", { stage: "elsewhere", outside_url: "https://a.example.com/up" }))!;
    const old = () => server("update public.forum_topics set created_at = now() - interval '9 days', last_activity_at = now() - interval '3 days'");
    const answer = async (who: string) => {
      await db.query("insert into public.forum_replies (topic_id, author_id) values ($1, $2)", [id, who]);
      return (await db.query<{ up: boolean }>("select last_activity_at > now() - interval '1 day' as up from public.forum_topics where id = $1", [id])).rows[0]!.up;
    };
    await old(); expect(await answer(ME)).toBe(true);
    await old(); expect(await answer(ME)).toBe(false);
    expect(await answer(MAKER)).toBe(true);
  });

  test("only somebody who opened it or tried it can rate it, and never its maker", async () => {
    await fresh();
    await as(MAKER);
    const { id } = (await db.query<{ id: string }>("insert into public.forum_topics (title, author_id, category, stage, outside_url) values ('Hex', $1, 'showcase', 'elsewhere', 'https://a.example.com/rate') returning id", [MAKER])).rows[0]!;
    const rate = (who: string, n: number) => db.query("insert into public.game_ratings (user_id, topic_id, prisms) values ($1, $2, $3)", [who, id, n]);
    const opened = (who: string) => server(`insert into public.outside_opens (topic_id, who, user_id, opened) values ('${id}', '${who}', '${who}', true)`);
    await as(ME);
    await expect(rate(ME, 5)).rejects.toThrow("Open the game");
    await opened(ME);
    await rate(ME, 4);
    await db.query("update public.game_ratings set prisms = 2 where topic_id = $1", [id]);
    const score = async () => (await db.query("select rating_count, rating_sum from public.forum_topics where id = $1", [id])).rows[0];
    expect(await score()).toEqual({ rating_count: 1, rating_sum: 2 });
    // Nobody writes their own score.
    await db.query("update public.forum_topics set rating_sum = 500 where id = $1", [id]);
    expect(await score()).toEqual({ rating_count: 1, rating_sum: 2 });
    await opened(MAKER); await as(MAKER);
    await expect(rate(MAKER, 5)).rejects.toThrow("your own game");
  });

  test("the feed's totals count a card once per report, and keep nobody's name", async () => {
    await db.exec("reset role");
    await db.query("select public.note_feed($1)", [JSON.stringify([{ item: "builtin:x", seconds: 900, act: true }, { item: "builtin:x", seconds: 5, act: false }, { item: "no spaces", seconds: 1, act: false }])]);
    await db.query("select public.note_feed($1)", [JSON.stringify([{ item: "builtin:x", seconds: 2, act: false }])]);
    expect((await db.query<{ t: unknown }>("select public.feed_totals(1, 0, 1) t")).rows[0]!.t).toEqual({ "builtin:x": [2, 62, 1] });
  });

  test("at most 2 games from elsewhere a day", async () => {
    await fresh();
    await post("One", { stage: "elsewhere", outside_url: "https://a.example.com/1" });
    await post("Two", { stage: "idea" });
    await expect(post("Three", { stage: "idea" })).rejects.toThrow("2 games from elsewhere");
  });

  test("an idea gets a link later, and a piece to play makes it news again", async () => {
    await fresh();
    const { id } = (await post("Idea", { stage: "idea" }))!;
    await db.exec("reset role; alter table public.forum_topics disable trigger all; update public.forum_topics set last_activity_at = now() - interval '3 days'; alter table public.forum_topics enable trigger all; set role authenticated;");
    const change = async (set: string) => (await db.query<{ stage: string; fresh: boolean }>(`update public.forum_topics set ${set} where id = $1 returning stage, last_activity_at > now() - interval '1 day' as fresh`, [id])).rows[0];
    expect(await change("outside_url = 'https://a.example.com/idea'")).toEqual({ stage: "elsewhere", fresh: false });
    expect(await change(`shared_game_id = '${GAME}'`)).toEqual({ stage: "elsewhere", fresh: true });
  });

  test("other sections don't take a link along", async () => {
    await fresh();
    expect(await post("Hi", { stage: "elsewhere", outside_url: "https://a.example.com" }, "help")).toMatchObject({ category: "help", stage: null, outside_url: null });
  });

  test("the page and the database turn down the same links", async () => {
    const good = ["https://itch.io/x", "https://my-site.co.uk", "https://github.com/a/b?x=1#y"];
    const bad = ["http://itch.io", "javascript:alert(1)", "https://itch.io@evil.com/", "https://xn--80ak6aa92e.com", "https://localhost/x", "https://1.2.3.4/", "https://www.prismchess.app/g/x", "https://itch.io:8080/x", "https://a.com/\"x", "https://a.com/é"];
    for (const url of good) {
      expect(outsideLink(url)?.url).toBe(url);
      expect((await db.query<{ u: string }>("select public.outside_link($1) u", [url])).rows[0]!.u).toBe(url);
    }
    for (const url of bad) {
      expect([url, outsideLink(url)]).toEqual([url, null]);
      await expect(db.query("select public.outside_link($1)", [url])).rejects.toThrow();
    }
  });
});

const NOW = Date.parse("2027-02-01T00:00:00Z");
const SPECIAL = { starts_at: "2027-01-10T00:00:00Z", ends_at: "2027-03-11T00:00:00Z" };
const PICTURE = { body: "https://youtu.be/abcdefghijk" };

test("a game from elsewhere reaches All with something to play, 5 likes or our pick", () => {
  expect(inFeed({ stage: "elsewhere", ...PICTURE })).toBe(false);
  expect(inFeed({ stage: "idea" })).toBe(false);
  expect(inFeed({ stage: "elsewhere", like_count: 4 })).toBe(false);
  expect(inFeed({ stage: "elsewhere", like_count: 5 })).toBe(true);
  expect(inFeed({ stage: "elsewhere", shared_piece_id: "p" })).toBe(true);
  expect(inFeed({ stage: "idea", shared_game_id: "g" })).toBe(true);
  expect(inFeed({ stage: "elsewhere", is_featured: true })).toBe(true);
  expect(inFeed({ stage: null })).toBe(true);
  expect(inFeed({ stage: "here", shared_game_id: "g" })).toBe(true);
});

test("during the 60 days a picture or video is enough, and those posts keep their place", () => {
  const during = { stage: "elsewhere", created_at: "2027-01-20T00:00:00Z" }, after = { stage: "elsewhere", created_at: "2027-04-01T00:00:00Z" };
  expect(inFeed({ ...during, ...PICTURE }, SPECIAL, NOW)).toBe(true);
  expect(inFeed({ ...during, body: "Only a link" }, SPECIAL, NOW)).toBe(false);
  const later = Date.parse("2027-04-02T00:00:00Z");
  expect(inFeed({ ...during, ...PICTURE }, SPECIAL, later)).toBe(true);
  expect(inFeed({ ...after, ...PICTURE }, SPECIAL, later)).toBe(false);
  // Not before it starts.
  expect(inFeed({ ...during, ...PICTURE }, SPECIAL, Date.parse("2027-01-09T00:00:00Z"))).toBe(false);
});
