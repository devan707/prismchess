import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cleanTraining, forAccount, freshTraining, mergeTraining } from "../src/game/ai/training";
import { officialFrom } from "../src/game/ai/official";
import { learnFrom } from "../src/game/ai/practice";
import { PLACE_MOST, normalizeLearned, TUNABLE } from "../src/game/ai/learned";
import { cleanFace, cleanName, NAME_MOST, readStyle, styleCalled, withStyle } from "../src/game/ai/style";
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

test("a name is one short line, follows the newest device and goes along with the game", () => {
  expect(cleanName("  Grim\u202eble\n the  Bold ")).toBe("Grim ble the Bold");
  expect(cleanName("x".repeat(99))).toHaveLength(NAME_MOST);
  expect([cleanName("  "), cleanName(7)]).toEqual([undefined, undefined]);
  expect(mergeTraining(at(3, 10, { name: "Old" }), at(0, 20, { name: "New" })).name).toBe("New");
  expect(cleanTraining({ ...at(0, 1), name: "Grimble" })?.name).toBe("Grimble");
  // A name is enough to put in a game, and a maker who trains on keeps the one it has.
  const sent = officialFrom({ ...freshTraining("b"), name: "Grimble" })!;
  expect(sent.name).toBe("Grimble");
  expect(officialFrom(freshTraining("b"), { ...sent, style: styleCalled("attack") })).toMatchObject({ name: "Grimble", style: { id: "attack" } });
});

test("where a piece likes to stand stays within limits, and adds to what practice taught", () => {
  const s = readStyle({ place: { Q: { mid: 900, ahead: -5 }, hack: { mid: 3 } }, says: "It keeps its Queen central." }, "Queen in the middle", ["Q"]);
  expect((s as { learned: { place: object } }).learned.place).toEqual({ Q: { mid: PLACE_MOST, ahead: -5 } });
  const both = withStyle({ worth: {}, judgement: {}, place: { Q: { mid: -10, ahead: 10 } } }, s as never);
  expect(both?.place).toEqual({ Q: { mid: 30, ahead: 5 } });
  expect(normalizeLearned({ worth: {}, judgement: {} })).not.toHaveProperty("place");
});

test("the next level starts from what the last one proved", () => {
  const from = { worth: {}, judgement: { mobility: 1.5 }, place: { N: { mid: 20, ahead: -10 } } };
  const even = Array.from({ length: 40 }, (_, i) => ({ r: i % 2, plies: 9, snaps: [[i % 4 < 2 ? 1 : -1, ...TUNABLE.map(() => 0), 0, 0, 0]] }));
  const next = learnFrom(even, ["N"], [300], from);
  expect(next.judgement.mobility).toBeGreaterThan(1.1);
  expect(next.place?.N?.mid).toBeGreaterThan(5);
  expect(learnFrom(even, ["N"], [300]).judgement.mobility).toBeCloseTo(1, 1);
});

test("a picture is one of our pieces or a small drawing, and goes along with the game", () => {
  const drawn = `data:image/jpeg;base64,${"A".repeat(400)}`;
  expect([cleanFace("piece:w:animals/lion"), cleanFace(drawn)]).toEqual(["piece:w:animals/lion", drawn]);
  for (const bad of ["https://x.example/a.jpg", "data:image/svg+xml;base64,AAAA", `data:image/jpeg;base64,${"A".repeat(40_000)}`, 7]) expect(cleanFace(bad)).toBeUndefined();
  expect(officialFrom({ ...freshTraining("b"), face: drawn })?.face).toBe(drawn);
  expect(mergeTraining(at(3, 10, { face: "piece:w:K" }), at(0, 20, { face: drawn })).face).toBe(drawn);
});

test("a drawn picture only reaches other players through the server, which looks at it first", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create table public.game_opponents(game_id integer, training jsonb);
    grant all on public.game_opponents to authenticated, service_role; ${readFileSync("drizzle/migrations/0020_opponent_pictures.sql", "utf8")}`);
  const put = async (role: string, face: string) => {
    await db.exec(`set role ${role}; delete from public.game_opponents;`);
    await db.query("insert into public.game_opponents values (1, $1)", [JSON.stringify({ name: "Grimble", face })]);
    const { rows } = await db.query<{ training: { name: string; face?: string } }>("select training from public.game_opponents");
    await db.exec("reset role");
    return rows[0]!.training;
  };
  expect(await put("authenticated", "data:image/jpeg;base64,AAAA")).toEqual({ name: "Grimble" });
  expect((await put("authenticated", "piece:w:K")).face).toBe("piece:w:K");
  expect((await put("service_role", "data:image/jpeg;base64,AAAA")).face).toBe("data:image/jpeg;base64,AAAA");
}, 30_000);
