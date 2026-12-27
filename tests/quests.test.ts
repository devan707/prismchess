import { beforeEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { Dungeon } from "../src/quests/frame/engine.js";
import lit from "./fixtures/burst-raid.json";
import won from "./fixtures/won-raids.json";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as any).localStorage = new Proxy({
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  }, {
    ownKeys: () => [...kept.keys()],
    getOwnPropertyDescriptor: (_, k) => (kept.has(k as string) ? { enumerable: true, configurable: true, value: kept.get(k as string) } : undefined),
  });
});

const { BADGES } = await import("../src/lib/badges");
const { bringOldRaid, chestId, chestOf, LEVELS, levelsOf, levelsWon, QUESTS, savedAt, sharingOf, underway } = await import("../src/quests/quests");
const { dropWaitingWin, MOST_MOVES, setWaitingWin, waitingWins } = await import("../src/quests/wins");

const raid = DUNGEONS[0];
const raids = won as Record<(typeof LEVELS)[number], number[]>;

test("the server accepts a raid that was really won, on each level", () => {
  for (const level of LEVELS) expect(Dungeon.check(raid, raids[level], level)).toBe(true);
}, 30000);

test("it refuses one that stops short, goes on, or has a move changed", () => {
  const m = raids.normal;
  expect(Dungeon.check(raid, m.slice(0, -1), "normal")).toBe(false);
  expect(Dungeon.check(raid, [...m, m[0]], "normal")).toBe(false);
  expect(Dungeon.check(raid, m.with(2, m[2] + 1), "normal")).toBe(false);
  expect(Dungeon.check(raid, [m.at(-1)!], "normal")).toBe(false);
  expect(Dungeon.check(raid, [0, 2 ** 40, 7], "normal")).toBe(false);
}, 30000);

test("a win on one level isn't one on a harder level", () => {
  expect(Dungeon.check(raid, raids.easy, "hard")).toBe(false);
  expect(Dungeon.check(raid, raids.hard, "impossible")).toBe(false);
}, 30000);

test("every quest has a dungeon and a chest for each level, and the database knows them", () => {
  const sql = ["20261227020000_quest_chests", "20261228020000_crystal_chest"].map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8")).join();
  for (const q of QUESTS) {
    expect(DUNGEONS.some((d) => d.id === q.id)).toBe(true);
    for (const l of levelsOf(q.id)) {
      expect(BADGES.some((b) => b.id === chestId(q.id, l))).toBe(true);
      expect(chestOf(q.id, l).picture).toBeTruthy();
      expect(sql).toContain(`('${chestId(q.id, l)}'`);
    }
  }
  expect(levelsWon("dungeon-raid", ["dungeon-raid-hard", "founder"])).toEqual(["hard"]);
});

test("nothing gives the dragon away before it's met", () => {
  const page = readFileSync("src/quests/quests.ts", "utf8") + readFileSync("src/routes/quests.$id.tsx", "utf8") + readFileSync("src/components/play/Quests.tsx", "utf8");
  expect(page).not.toMatch(/dragon/i);
  expect(LEVELS.map((l) => Object.values(chestOf("dungeon-raid", l)).join(" ")).join(" ")).not.toMatch(/dragon/i);
  expect(raid.story.aim).not.toMatch(/dragon/i);
});

test("a win waits on the device, the newest for each level, until it's handed in", () => {
  setWaitingWin({ quest: "dungeon-raid", level: "easy", moves: [1] });
  setWaitingWin({ quest: "dungeon-raid", level: "hard", moves: [2] });
  setWaitingWin({ quest: "dungeon-raid", level: "easy", moves: [3] });
  expect(waitingWins().map((w) => [w.level, w.moves[0]])).toEqual([["hard", 2], ["easy", 3]]);
  dropWaitingWin({ quest: "dungeon-raid", level: "easy" });
  expect(waitingWins().map((w) => w.level)).toEqual(["hard"]);
  kept.set("pc:questWins", "nonsense");
  expect(waitingWins()).toEqual([]);
  for (const l of LEVELS) expect(raids[l].length).toBeLessThan(MOST_MOVES);
});

test("a raid in progress can be carried on, a finished one can't", () => {
  const save = (o: object) => kept.set(savedAt("dungeon-raid"), JSON.stringify(o));
  expect(underway("dungeon-raid")).toBeNull();
  save({ v: 2, past: [1, 2, 3, 4], level: "hard" });
  expect(underway("dungeon-raid")).toEqual({ level: "hard", turn: 3 });
  save({ past: [1, 2, 3, 4], level: "hard" }); // from before there was an easier Hard
  expect(underway("dungeon-raid")).toEqual({ level: "impossible", turn: 3 });
  save({ past: [1, 2, 3], level: "hard", over: true });
  expect(underway("dungeon-raid")).toBeNull();
  save({ past: [], level: "easy" });
  expect(underway("dungeon-raid")).toBeNull();
});

test("a raid begun in the private game carries on, and never over a newer one", () => {
  const old = JSON.stringify({ past: [1, 2], level: "normal" });
  kept.set("pc:own:abc", JSON.stringify({ "dungeon-raid-1": old }));
  bringOldRaid("dungeon-raid");
  expect(underway("dungeon-raid")).toEqual({ level: "normal", turn: 2 });
  kept.set(savedAt("dungeon-raid"), "{}");
  bringOldRaid("dungeon-raid");
  expect(kept.get(savedAt("dungeon-raid"))).toBe("{}");
});

test("a shared quest carries its own page and picture, and a win says which chest", () => {
  for (const q of QUESTS) {
    const it = sharingOf(q);
    expect(it.path).toBe(`/quests/${q.id}`);
    expect(existsSync(`public${it.image}`)).toBe(true);
    // Without a post the box leaves the forum out.
    expect(it.post).toBeUndefined();
    for (const l of levelsOf(q.id)) expect(sharingOf(q, l).text).toContain(chestOf(q.id, l).called);
  }
});

test("the intro's steps point at things on the board, in one short line each, and keep the surprise", () => {
  for (const q of DUNGEONS) for (const s of (q as any).intro ?? []) {
    expect(["hero", "enemy", "chest", "door"]).toContain(s.on);
    for (const line of [s.say, s.then ?? ""]) { expect(line.length).toBeLessThan(44); expect(line).not.toMatch(/dragon/i); }
  }
  const game = readFileSync("src/quests/frame/game.js", "utf8");
  for (const on of ["hero", "enemy", "chest", "door"]) expect(game).toContain(`${on}: s =>`);
});

// ---- Powers: the Wizard's burst of light ----
const at = (row: number, col: number) => row * 11 + col;
/** A small open room with a Wizard at the bottom, for a power on its own. */
const room = (map: string[], power: object = {}) => ({ id: `room-${Math.random()}`, name: "", map, powers: { Z: { name: "", call: "", range: 4, turns: 2, recharge: 3, first: 0, ...power } } });

test("the burst stuns every enemy in view and in range, stone blocks it, pieces don't", () => {
  const g = Dungeon.start(room(["..s....", ".......", "..n....", ".s#....", "..Z...s", "C.....D"]));
  const z = at(4, 2);
  expect(Dungeon.lights(g, z).sort((a, b) => a - b)).toEqual([at(3, 1), at(4, 6)]); // the two behind the stone stay in the dark
  const open = Dungeon.start(room(["..s....", ".......", "..n....", "..s....", "..Z....", "C.....D"]));
  expect(Dungeon.lights(open, z)).toHaveLength(3); // one behind the other
  expect(Dungeon.lights(Dungeon.start(room(["..s....", ".......", ".......", ".......", ".......", "C.Z...D"])), at(5, 2))).toEqual([]); // five away
});

test("a stunned enemy misses as many turns as the quest says, guards nothing and can be taken", () => {
  const g = Dungeon.start(room(["..s....", ".......", ".......", ".......", "..Z....", "C..W..D"]));
  const m = Dungeon.burst(g, at(4, 2));
  expect(Dungeon.moves(g)).toContain(m);
  Dungeon.play(g, m);
  expect(g.stun[at(0, 2)]).toBe(2);
  for (const still of [1, 0]) {
    expect(Dungeon.moves(g)).toHaveLength(1); // nothing but letting the turn go by
    Dungeon.play(g, Dungeon.moves(g)[0]);
    expect(g.stun[at(0, 2)]).toBe(still);
    expect(Dungeon.burst(g, at(4, 2))).toBe(0); // recharging
    g.turn = 1;
  }
  expect(Dungeon.moves(g).length).toBeGreaterThan(1);
});

test("the burst comes back after its recharge, not with the chest in hand, and never at nobody", () => {
  const g = Dungeon.start(room(["..s....", ".......", ".......", ".......", "..Z....", "C..W..D"]));
  Dungeon.play(g, Dungeon.burst(g, at(4, 2)));
  const waits: number[] = [];
  for (let i = 0; i < 4; i++) { Dungeon.play(g, Dungeon.moves(g)[0]); waits.push(g.rest[3]); g.turn = 1; }
  expect(waits).toEqual([3, 2, 1, 0]);
  const full = Dungeon.start(room(["..s....", ".......", ".......", ".......", "..Z....", "C..W..D"]));
  full.chest = at(4, 2);
  expect(Dungeon.burst(full, at(4, 2))).toBe(0);
  expect(Dungeon.burst(Dungeon.start(room(["Z......", "C.....D"])), 0)).toBe(0);
});

test("a raid from before the burst still counts, and a burst can't be made up", () => {
  expect((raid as any).powers.Z).toBeTruthy();
  for (const level of LEVELS) expect(Dungeon.check(raid, raids[level], level)).toBe(true);
  expect(lit.moves.filter((m) => (m & 127) === (m >> 7 & 127) && (m >> 21 & 3) === 2).length).toBeGreaterThan(1); // won with the burst
  expect(Dungeon.check(raid, lit.moves, lit.level)).toBe(true);
  const burst = at(9, 6) | at(9, 6) << 7 | 127 << 14 | 2 << 21;
  expect(Dungeon.check(raid, [burst, ...raids.easy.slice(1)], "easy")).toBe(false);
});
