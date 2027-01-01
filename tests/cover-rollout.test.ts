import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { firstCoverFree } from "../src/lib/cover-offer";

const ME = "00000000-0000-0000-0000-000000000001", OTHER = "00000000-0000-0000-0000-000000000002";
const OLD = "00000000-0000-0000-0000-000000000003";
const db = new PGlite();
const migration = readFileSync("drizzle/migrations/0014_first_covers_and_private_preparation.sql", "utf8");
const row = async (id: string) => (await db.query<{ is_hidden: boolean; cover_draft: boolean; cover_required: boolean; first_cover_at: string | null }>("select * from published_games where id=$1", [id])).rows[0]!;
const create = async () => (await db.query<{ id: string }>("insert into published_games(author_id,name,slug) values($1,'Test','test') returning id", [ME])).rows[0]!.id;

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table public.profiles(id uuid primary key,suspended_until timestamptz);
    create table public.published_games(id uuid primary key default gen_random_uuid(),author_id uuid,name text,slug text,is_hidden boolean default false,cover_url text,created_at timestamptz default now());
    create table public.art_uploads(id uuid default gen_random_uuid(),kind text,target_id uuid,status text);
    insert into published_games(id,author_id,name,slug) values('${OLD}','${ME}','Existing','existing');
    ${migration.replaceAll("now()", "'2027-01-02T00:00:00Z'::timestamptz")}
    grant usage on schema public to authenticated,anon;
    grant all on published_games to authenticated;
    alter table published_games enable row level security;
    create policy visible on published_games for select to anon using (not is_hidden);
    create policy own on published_games for select to authenticated using(author_id='${ME}');
    create policy edit on published_games for update to authenticated using(author_id='${ME}') with check(author_id='${ME}');
    grant select on published_games to anon;
  `);
}, 30_000);

test("first cover is free only during January 1–14, not an existing or replacement cover", () => {
  expect(firstCoverFree(null, Date.parse("2027-01-01T00:00:00Z"))).toBe(true);
  expect(firstCoverFree(null, Date.parse("2027-01-14T23:59:59Z"))).toBe(true);
  expect(firstCoverFree(null, Date.parse("2026-12-31T23:59:59Z"))).toBe(false);
  expect(firstCoverFree(null, Date.parse("2027-01-15T00:00:00Z"))).toBe(false);
  expect(firstCoverFree("2027-01-01T00:01:00Z", Date.parse("2027-01-02"))).toBe(false);
});

test("new games are private and require a cover; existing games stay public", async () => {
  const id = await create();
  expect(await row(id)).toMatchObject({ is_hidden: true, cover_draft: true, cover_required: true });
  expect(await row(OLD)).toMatchObject({ is_hidden: false, cover_draft: false, cover_required: false });
  await db.exec("set role anon");
  expect((await db.query("select id from published_games where id=$1", [id])).rows).toEqual([]);
  await db.exec("reset role; set role authenticated");
  expect((await db.query("select id from published_games where id=$1", [id])).rows).toHaveLength(1);
  await db.query("update published_games set cover_draft=false,is_hidden=false,cover_required=false where id=$1", [id]);
  await db.exec("reset role");
  expect(await row(id)).toMatchObject({ is_hidden: true, cover_draft: true, cover_required: true });
});

test("only the maker can publish, and only after approval, never just a pending upload", async () => {
  const id = await create();
  await expect(db.query("select publish_covered_game($1,$2)", [OTHER,id])).rejects.toThrow("own game");
  await expect(db.query("select publish_covered_game($1,$2)", [ME,id])).rejects.toThrow("approved cover");
  await db.query("update published_games set cover_url='https://example.com/cover.jpg' where id=$1", [id]);
  await db.query("insert into art_uploads(kind,target_id,status) values('cover',$1,'pending')", [id]);
  await expect(db.query("select publish_covered_game($1,$2)", [ME,id])).rejects.toThrow("approved cover");
  await db.query("update art_uploads set status='approved' where target_id=$1", [id]);
  await db.query("select publish_covered_game($1,$2)", [ME,id]);
  expect(await row(id)).toMatchObject({ is_hidden: false, cover_draft: false });
  await expect(db.query("update published_games set cover_url=null where id=$1", [id])).rejects.toThrow("replacement cover");
  await db.query("update published_games set cover_url=null,is_hidden=true where id=$1", [id]);
  expect((await row(id)).first_cover_at).not.toBeNull();
});

test("one free drawing per game, ownership checked, failed attempts can be released", async () => {
  const id = await create();
  const claim = async (user: string) => (await db.query<{ claimed: boolean }>("select claim_first_cover($1,$2,gen_random_uuid()) claimed", [user,id])).rows[0]!.claimed;
  expect(await claim(OTHER)).toBe(false);
  expect(await claim(ME)).toBe(true);
  expect(await claim(ME)).toBe(false);
  await db.query("delete from first_cover_drawings where game_id=$1", [id]);
  expect(await claim(ME)).toBe(true);
  await db.query("update published_games set cover_url='https://example.com/cover.jpg' where id=$1", [id]);
  await db.query("delete from first_cover_drawings where game_id=$1", [id]);
  expect(await claim(ME)).toBe(false);
});

test("private free-drawing records and publishing actions are not accessible to visitors", async () => {
  await db.exec("set role anon");
  await expect(db.query("select * from first_cover_drawings")).rejects.toThrow("permission denied");
  await expect(db.query("select publish_covered_game($1,$2)", [ME,OLD])).rejects.toThrow("permission denied");
  await db.exec("reset role");
});