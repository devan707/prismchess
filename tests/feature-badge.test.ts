import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { nameBadges, shownBadge } from "../src/lib/badges";

// ── Which badge shows ───────────────────────────────────────────────────────
// Oldest first, as they come from the database.
const mine = ["first-game", "the-escape-easy", "the-road-easy", "the-gate-easy", "ten-wins", "dungeon-raid-easy"];
const ids = (list: { id: string }[]) => list.map((b) => b.id);

test("the featured badge shows, rare or not", () => {
  expect(shownBadge(mine, "first-game")?.id).toBe("first-game");
  expect(shownBadge(mine, "the-escape-easy")?.id).toBe("the-escape-easy");
});

test("without one it's the newest rare one, and without a rare one it's none", () => {
  expect(shownBadge(mine, null)?.id).toBe("dungeon-raid-easy");
  expect(shownBadge(["the-escape-easy", "ten-wins"], undefined)?.id).toBe("the-escape-easy");
  expect(shownBadge(["first-game", "ten-wins"], null)).toBeNull();
  expect(shownBadge(undefined, null)).toBeNull();
});

test("a pick they don't have, or that this version doesn't know, is ignored", () => {
  expect(shownBadge(mine, "found-a-bug")?.id).toBe("dungeon-raid-easy");
  expect(shownBadge([...mine, "from-the-future"], "from-the-future")?.id).toBe("dungeon-raid-easy");
});

test("beside a name: the featured one, then the newest rare ones, three at most and none twice", () => {
  expect(ids(nameBadges(mine, null))).toEqual(["dungeon-raid-easy", "the-gate-easy", "the-road-easy"]);
  expect(ids(nameBadges(mine, "first-game"))).toEqual(["first-game", "dungeon-raid-easy", "the-gate-easy"]);
  expect(ids(nameBadges(mine, "the-gate-easy"))).toEqual(["the-gate-easy", "dungeon-raid-easy", "the-road-easy"]);
});

// ── Picking it, in a real database that lives in this test ──────────────────
const ANN = "00000000-0000-0000-0000-00000000000a", BEN = "00000000-0000-0000-0000-00000000000b";
let db: PGlite;

/** Runs one query as this player, the way the app's connection does. */
async function as(who: string | null, sql: string, guest = false) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.claims', $1, true)", [JSON.stringify({ sub: who, is_anonymous: guest })]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return tx.query(sql);
  });
}
const feature = (who: string | null, badge: string | null, guest = false) => as(who, `select public.feature_badge(${badge ? `'${badge}'` : "null"})`, guest);
const featured = async (who: string) =>
  (await db.query<{ badge: string }>("select badge from public.player_badges where user_id = $1 and featured", [who])).rows.map((r) => r.badge);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('test.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create function public.is_guest() returns boolean language sql stable as $$ select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) $$;
    create table public.player_badges (user_id uuid not null, badge text not null, gift text, earned_at timestamptz not null default now(), primary key (user_id, badge));
    alter table public.player_badges enable row level security;
    revoke all on public.player_badges from anon, authenticated;
    grant select on public.player_badges to authenticated;
    create policy "Players see badges" on public.player_badges for select to authenticated using (true);
    insert into public.player_badges (user_id, badge) values ('${ANN}', 'first-game'), ('${ANN}', 'ten-wins'), ('${BEN}', 'first-game'), ('${BEN}', 'first-win');
  `);
  await db.exec(readFileSync("supabase/migrations/20261231070000_feature_badge.sql", "utf8"));
}, 60_000);
beforeEach(() => db.exec("update public.player_badges set featured = false").then(() => {}));

test("a player features their own badge, and nobody else's changes", async () => {
  await feature(BEN, "first-game");
  await feature(ANN, "ten-wins");
  expect(await featured(ANN)).toEqual(["ten-wins"]);
  expect(await featured(BEN)).toEqual(["first-game"]);
});

test("a new pick takes the place of the old one, picking it again changes nothing, and null takes it away", async () => {
  await feature(ANN, "ten-wins");
  await feature(ANN, "first-game");
  expect(await featured(ANN)).toEqual(["first-game"]);
  await feature(ANN, "first-game");
  expect(await featured(ANN)).toEqual(["first-game"]);
  await feature(ANN, null);
  expect(await featured(ANN)).toEqual([]);
});

test("a badge they don't have is refused, and the old pick stays", async () => {
  await feature(ANN, "ten-wins");
  await expect(feature(ANN, "first-win")).rejects.toThrow("You don't have that badge yet.");
  expect(await featured(ANN)).toEqual(["ten-wins"]);
});

test("a guest and a visitor are refused", async () => {
  await expect(feature(ANN, "ten-wins", true)).rejects.toThrow("Sign in first.");
  await expect(feature(null, "ten-wins")).rejects.toThrow("permission denied");
  expect(await featured(ANN)).toEqual([]);
});

test("players can't change the table themselves, and it never holds two picks", async () => {
  await expect(as(ANN, `update public.player_badges set featured = true where user_id = '${ANN}'`)).rejects.toThrow("permission denied");
  await expect(db.query("update public.player_badges set featured = true where user_id = $1", [ANN])).rejects.toThrow("player_badges_one_featured");
});

test("when a badge is taken away, the pick goes with it", async () => {
  await feature(BEN, "first-win");
  await db.query("delete from public.player_badges where user_id = $1 and badge = 'first-win'", [BEN]);
  expect(await featured(BEN)).toEqual([]);
});
