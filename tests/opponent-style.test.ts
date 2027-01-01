import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cleanTraining, forAccount, freshTraining, mergeTraining } from "../src/game/ai/training";
import { officialFrom } from "../src/game/ai/official";
import { readStyle, styleCalled, withStyle } from "../src/game/ai/style";
import { PRICES, SHARDS } from "../src/lib/shards";

const at = (level: number, when: number, more = {}) => ({ ...freshTraining("b"), level, at: when, ...more });

test("a style goes on top of what practice taught, and balanced changes nothing", () => {
  const learned = { worth: { Q: 1.2 }, judgement: { kingRing: 0.8 } };
  expect(withStyle(learned, styleCalled("attack"))?.judgement.kingRing).toBe(2);
  expect(withStyle(learned, styleCalled("attack"))?.worth.Q).toBe(1.2);
  expect(withStyle(learned, styleCalled("even"))).toEqual(learned);
});

test("a style in the player's words stays within limits, only names pieces of the game, and says why it can't", () => {
  const s = readStyle({ worth: { Q: 9, hack: 2 }, judgement: { shield: -4, magic: 2 }, says: "It guards its Queen." }, "guard your Queen", ["Q"]);
  expect(s).toMatchObject({ id: "own", words: "guard your Queen", learned: { worth: { Q: 1.6 }, judgement: { shield: 0.3 } } });
  expect((s as { learned: { worth: object } }).learned.worth).not.toHaveProperty("hack");
  expect(readStyle({ no: "Tell me how it should play." }, "pizza", ["Q"])).toBe("Tell me how it should play.");
  expect(typeof readStyle({ worth: {}, judgement: {} }, "x", ["Q"])).toBe("string");
});

test("two devices agree: the higher level stays, unless it was forgotten after that", () => {
  expect(mergeTraining(at(3, 10), at(0, 99)).level).toBe(3);
  expect(mergeTraining(at(0, 99, { forgot: 99 }), at(3, 10)).level).toBe(0);
  const both = mergeTraining(at(2, 10, { replies: { a: "1" }, losses: 4 }), at(1, 20, { replies: { b: "2" }, style: styleCalled("defend") }));
  expect(both).toMatchObject({ level: 2, losses: 4, replies: { a: "1", b: "2" }, style: { id: "defend" } });
});

test("what goes to the account comes back the same, without the practice games", () => {
  const t = at(2, 5, { learned: { worth: { Q: 1.1 }, judgement: {} }, proof: { score: 60, games: 80 }, style: styleCalled("march"), samples: [{ r: 1, plies: 3, snaps: [] }] });
  expect(cleanTraining(JSON.parse(JSON.stringify(forAccount(t))))).toEqual({ ...t, samples: [] });
});

test("the maker's opponent takes its style along, and never the words they used", () => {
  const style = { id: "own" as const, words: "private words", says: "It attacks.", learned: { worth: {}, judgement: { mobility: 1.5 } } };
  const sent = officialFrom({ ...freshTraining("b"), style })!;
  expect(sent.style?.learned.judgement.mobility).toBe(1.5);
  expect(JSON.stringify(sent)).not.toContain("private words");
});

test("training has a price on the list, and only the server can take or return it", () => {
  expect(PRICES.filter((p) => p.n === SHARDS.training && /opponent|how to play/.test(p.what))).toHaveLength(2);
  const sql = readFileSync("drizzle/migrations/0019_my_opponents.sql", "utf8");
  for (const f of ["pay_training(uuid, integer)", "end_training(uuid, boolean)"]) expect(sql).toContain(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated`);
});

test("a training is paid once, goes on for free, and comes back when nothing got better", async () => {
  const db = new PGlite(), me = "00000000-0000-0000-0000-000000000001";
  await db.exec(`
    create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    insert into auth.users values('${me}'); create table public.purse(n integer); insert into purse values(20);
    create function public.open_chest(_user uuid) returns jsonb language sql as 'select jsonb_build_object(''n'', n) from public.purse';
    create function public.spend_shards(_user uuid, _n integer) returns jsonb language plpgsql as $$ begin
      if (select n from public.purse) < _n then return jsonb_build_object('paid', null); end if;
      update public.purse set n = n - _n; return jsonb_build_object('paid', jsonb_build_object('daily', _n - 3, 'extra', 3)); end $$;
    create function public.return_shards(_user uuid, _d integer, _e integer) returns jsonb language plpgsql as $$ begin
      update public.purse set n = n + _d + _e; return public.open_chest(_user); end $$;
    ${readFileSync("drizzle/migrations/0019_my_opponents.sql", "utf8")}`);
  const call = async (what: string) => (await db.query<{ x: Record<string, unknown> }>(`select public.${what} x`)).rows[0]!.x;
  const left = async () => (await db.query<{ n: number }>("select n from purse")).rows[0]!.n;
  const pay = () => call(`pay_training('${me}', 8)`), end = (back: boolean) => call(`end_training('${me}', ${back})`);
  expect((await pay()).may).toBe(true);
  expect((await pay()).may).toBe(true);
  expect(await left()).toBe(12);
  expect((await end(true)).back).toBe(8);
  expect((await end(true)).back).toBe(0);
  expect(await left()).toBe(20);
  await pay(); await end(false); await pay(); await end(false);
  expect((await pay()).may).toBe(false);
  expect(await left()).toBe(4);
}, 30_000);
