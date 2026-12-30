import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// What a guest, a player and a visitor reach, in a real database that lives in this test.
const ANN = "00000000-0000-0000-0000-00000000000a", BEN = "00000000-0000-0000-0000-00000000000b";
const CAT = "00000000-0000-0000-0000-00000000000c", GUEST = "00000000-0000-0000-0000-00000000000d";
const everyone = [ANN, BEN, CAT, GUEST];
const sql = readFileSync("supabase/migrations/20261231090000_guests_and_own_rows.sql", "utf8");
const own = ["forum_likes", "game_likes", "piece_likes", "variant_plays", "ratings"];
const shared = ["player_levels", "player_badges"];
const lists = [...sql.matchAll(/ARRAY\[([^\]]+)\] LOOP/g)].map((m) => [...m[1]!.matchAll(/'([a-z_]+)'/g)].map((x) => x[1]!));
const [accountsOnly = [], readOnly = [], , ownGames = []] = lists;
let db: PGlite;

async function as(who: string | null, query: string, guest = false) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.claims', $1, true)", [JSON.stringify({ sub: who, ...(who && { is_anonymous: guest }) })]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return tx.query<Record<string, string>>(query);
  });
}
const people = async (who: string, table: string, guest = false) =>
  (await as(who, `select ${table === "profiles" ? "id" : "user_id"} as who from public.${table} order by 1`, guest)).rows.map((r) => r.who!);

beforeAll(async () => {
  db = new PGlite();
  const tables = [...new Set([...lists.flat().filter((t) => t === t.toLowerCase()), ...own, ...shared])];
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('test.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    create table public.profiles (id uuid);
    create table public.matches (host_id uuid, guest_id uuid);
    insert into public.matches values ('${ANN}', '${GUEST}'), ('${BEN}', null);
    ${tables.map((t) => `create table public.${t} (user_id uuid, created_at timestamptz default now());`).join("\n")}
    ${everyone.map((p) => `insert into public.profiles values ('${p}'); ${tables.map((t) => `insert into public.${t} (user_id) values ('${p}');`).join(" ")}`).join("\n")}
    grant all on all tables in schema public to anon, authenticated;
    ${[...tables, "profiles", "matches"].map((t) => `alter table public.${t} enable row level security;`).join("\n")}
    create policy "Game likes public read" on public.game_likes for select to anon, authenticated using (true);
    ${[...tables.filter((t) => !own.includes(t) && !shared.includes(t) && !t.startsWith("forum_")), "matches"].map((t) => `create policy "open" on public.${t} to authenticated using (true) with check (true);`).join("\n")}
  `);
  await db.exec(sql);
}, 60_000);

test("likes, plays and ratings are seen by their owner only", async () => {
  for (const t of own) expect(await people(ANN, t)).toEqual([ANN]);
  expect((await as(null, "select * from public.game_likes")).rows).toEqual([]);
});

test("a player sees every name, level and badge; a guest sees their own and their opponent's", async () => {
  for (const t of ["profiles", ...shared]) {
    expect(await people(BEN, t)).toEqual(everyone);
    expect(await people(GUEST, t, true)).toEqual([ANN, GUEST]);
  }
});

test("a guest reaches nothing that is for accounts, and an account still does", async () => {
  expect(accountsOnly).toContain("dm_messages");
  for (const t of accountsOnly) expect(await people(GUEST, t, true)).toEqual([]);
  for (const t of ["forum_topics", "forum_replies", "friendships"]) expect(await people(ANN, t)).toEqual(everyone);
  await expect(as(GUEST, `insert into public.reports (user_id) values ('${GUEST}')`, true)).rejects.toThrow("row-level security");
});

test("a guest reads public games and changes nothing in them", async () => {
  expect(readOnly).toContain("published_games");
  for (const t of readOnly) {
    expect(await people(GUEST, t, true)).toEqual(everyone);
    expect((await as(GUEST, `delete from public.${t} returning 1`, true)).rows).toEqual([]);
    await expect(as(GUEST, `insert into public.${t} (user_id) values ('${GUEST}')`, true)).rejects.toThrow("row-level security");
  }
});

test("a guest keeps their own games and sees no lobby", async () => {
  expect(ownGames).toContain("solo_games");
  for (const t of ownGames) expect(await people(GUEST, t, true)).toEqual([GUEST]);
  expect((await as(GUEST, "select host_id from public.matches", true)).rows).toEqual([{ host_id: ANN }]);
  expect((await as(ANN, "select host_id from public.matches")).rows).toHaveLength(2);
});
