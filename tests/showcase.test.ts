import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { outsideLink } from "../src/lib/outside-link";
import { inFeed } from "../src/lib/showcase";

const ME = "00000000-0000-0000-0000-000000000001", GAME = "00000000-0000-0000-0000-0000000000aa";
const db = new PGlite();
const post = (title: string, bits: Record<string, string>, section = "showcase") => {
  const cols = { title, author_id: ME, category: section, ...bits };
  return db.query<Record<string, unknown>>(`insert into public.forum_topics (${Object.keys(cols)}) values (${Object.keys(cols).map((_, i) => `$${i + 1}`)}) returning *`, Object.values(cols)).then((r) => r.rows[0]);
};
/** A new day, with nothing posted yet. */
const fresh = () => db.exec("reset role; delete from public.forum_topics; delete from public.rate_limits; set role authenticated;");

beforeAll(async () => {
  await db.exec(`
    create role authenticated; create role anon; create role service_role; create schema auth; grant usage on schema auth, public to authenticated;
    create type public.app_role as enum ('admin', 'moderator', 'user');
    create function auth.uid() returns uuid language sql as $$ select '${ME}'::uuid $$;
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
      is_pinned boolean, is_featured boolean, is_announcement boolean, category text, update_kind text, pictures jsonb, like_count int, reply_count int,
      shared_game_id uuid, shared_piece_id uuid, shared_builtin_id text, shared_design jsonb);
    grant all on public.forum_topics, public.published_games to authenticated;
    set check_function_bodies = off;
    create trigger check_forum_post before insert or update on public.forum_topics for each row execute function public.no_slurs();
    ${readFileSync("supabase/migrations/20270101080000_showcase.sql", "utf8")}
    drop trigger check_forum_post on public.forum_topics;
    create trigger check_forum_post before insert or update on public.forum_topics for each row execute function public.check_forum_post();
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

  test("the same game is posted once in 7 days, whatever the end of its link", async () => {
    await fresh();
    await post("Hex", { stage: "elsewhere", outside_url: "https://github.com/me/hex" });
    await expect(post("Hex again", { stage: "elsewhere", outside_url: "https://www.github.com/Me/hex/?ref=2#top" })).rejects.toThrow("last 7 days");
    await db.exec("reset role; alter table public.forum_topics disable trigger all; update public.forum_topics set created_at = now() - interval '8 days'; alter table public.forum_topics enable trigger all; set role authenticated;");
    expect(await post("Hex again", { stage: "elsewhere", outside_url: "https://github.com/me/hex" })).toMatchObject({ title: "Hex again" });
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

test("a game from elsewhere reaches the Community feed once there's something to play here", () => {
  expect(inFeed({ stage: "elsewhere" })).toBe(false);
  expect(inFeed({ stage: "idea" })).toBe(false);
  expect(inFeed({ stage: "elsewhere", shared_piece_id: "p" })).toBe(true);
  expect(inFeed({ stage: "idea", shared_game_id: "g" })).toBe(true);
  expect(inFeed({ stage: "elsewhere", is_featured: true })).toBe(true);
  expect(inFeed({ stage: null })).toBe(true);
  expect(inFeed({ stage: "here", shared_game_id: "g" })).toBe(true);
});
