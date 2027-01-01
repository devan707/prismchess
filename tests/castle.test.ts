import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { castleWon } from "@/quests/castle/check";
import rooms from "@/quests/castle/rooms.js";
import { chestOf, levelsOf, QUESTS } from "@/quests/quests";
import { REALMS, waitsFor } from "@/quests/realms";
import type { Win } from "@/quests/wins";

// A won game of each stop, played on the pages themselves.
const wins = JSON.parse(readFileSync(new URL("./castle-wins.json", import.meta.url), "utf8")) as Win[];
const stops = ["the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"];

test("the server goes over a won game of the castle, and nothing less counts", () => {
  expect(wins.length).toBeGreaterThan(2);
  for (const w of wins) {
    expect([w.quest, castleWon(w)]).toEqual([w.quest, true]);
    expect(castleWon({ ...w, moves: w.moves.slice(0, -1) })).toBe(false);
    expect(castleWon({ ...w, moves: [...w.moves, 1] })).toBe(false);
  }
  expect(castleWon({ quest: "the-gate", level: "easy", moves: [1] })).toBeNull();
});

test("the courtyard can be won on every level, and a win from before it got easier still counts", () => {
  expect(wins.filter((w) => w.quest === "the-courtyard").map((w) => w.level).sort()).toEqual(["easy", "hard", "normal"]);
  const old = JSON.parse(readFileSync(new URL("./fixtures/won-courtyard-before.json", import.meta.url), "utf8")) as Win;
  expect(castleWon(old)).toBe(true);
  expect(castleWon({ ...old, moves: old.moves.slice(0, -1) })).toBe(false);
});

test("the Wizard's burst goes over barrels, but not through the keep's wall", () => {
  const C = rooms(), at = (r: number, c: number) => r * 11 + c;
  const hits = (wizard: number, hound: number) => {
    const g = C.start();
    g[2] = wizard;
    g.set([C.HOUND, hound, 0, 4, 0, 0], C.E + 3 * C.SIZE);
    return C.bursts(g).includes(3);
  };
  C.room(2, "medium");
  expect(hits(at(5, 2), at(5, 4))).toBe(true); // a barrel stands between them
  expect(hits(at(4, 2), at(2, 4))).toBe(false); // the wall of the keep does
  expect(hits(at(5, 2), at(5, 7))).toBe(false); // 5 squares is too far
});

test("the Warrior can take his two steps one at a time, and turn his shield where he stands", () => {
  const lib = { exports: {} as { oneByOne: (...a: unknown[]) => Map<number, Near> } };
  new Function("module", readFileSync("public/castle/both.js", "utf8"))(lib);
  type Move = { p: number; to: number; hit: number; k: number; d: number };
  type Near = { mid: number; stay: Move | null; next: Map<number, Move> };
  const C = rooms();
  let seed = 5, strikes = 0;
  const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (const no of [1, 2, 3]) for (let game = 0; game < 15; game++) {
    C.room(no, "easy");
    const g = C.start();
    for (let n = 0; n < 25 && !g[C.OVER]; n++) {
      const all: Move[] = C.moves(g), his = all.filter((m) => m.p === 0 && !m.k), s = g[0];
      const near = lib.exports.oneByOne(his, s, (a: number, d: number) => C.R.near[a][d], (m: Move) => (m.hit === C.KING ? g[3] : C.place(g, m.hit)));
      const taps = [...near.values()].flatMap((x) => [x.stay, ...x.next.values()]).filter((m) => m !== null);
      // Every way he may end up, shield and all, and nothing he may not do.
      const ends = (l: Move[]) => [...new Set(l.map((m) => [m.to, m.hit, m.d].join()))].sort();
      expect(ends(taps)).toEqual(ends(his));
      strikes += taps.filter((m) => m.hit >= 0).length;
      const turn = his.filter((m) => m.to === s && m.hit < 0);
      if (turn.length) expect([...near.values()].filter((x) => x.next.get(s)?.hit === -1).length).toBe(turn.length);
      C.play(g, all[pick(all.length)]);
    }
  }
  expect(strikes).toBeGreaterThan(10);
});

test("the rules the server has are the ones on the page", () => {
  for (const n of ["rooms", "throne"]) {
    const page = readFileSync(`public/castle/${n}/engine.js`, "utf8").replace(/\nif \(typeof module[\s\S]*/, "").trimEnd();
    expect(readFileSync(`src/quests/castle/${n}.js`, "utf8")).toContain(page);
  }
});

test("the castle opens after the raid, one stop after the other, with a prize on every level", () => {
  const realm = REALMS[0], before = ["the-escape", "the-road", "the-gate"];
  expect(waitsFor(realm, stops[0], before)?.id).toBe("dungeon-raid");
  expect(waitsFor(realm, stops[0], [...before, "dungeon-raid"])).toBeUndefined();
  for (let i = 1; i < 5; i++) expect(waitsFor(realm, stops[i], [])?.id).toBe(stops[i - 1]);
  const sql = readFileSync("supabase/migrations/" + readdirSync("supabase/migrations").find((f) => f.endsWith("the_castle.sql")), "utf8");
  for (const id of stops) {
    expect(QUESTS.some((q) => q.id === id)).toBe(true);
    for (const l of levelsOf(id)) expect(chestOf(id, l).picture).toBeTruthy();
    expect(sql).toContain(`'${id}'`);
  }
});
