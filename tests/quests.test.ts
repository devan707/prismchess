import { beforeEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { Dungeon } from "../src/quests/frame/engine.js";
import escaped from "./fixtures/won-escapes.json";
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
const { bringOldRaid, chestId, chestOf, LEVELS, levelsWon, QUESTS, savedAt, sharingOf, underway } = await import("../src/quests/quests");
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

test("an Easy win isn't a Hard one", () => {
  expect(Dungeon.check(raid, raids.easy, "hard")).toBe(false);
}, 30000);

test("every quest has a dungeon and a chest for each level, and the database knows them", () => {
  const sql = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");
  for (const q of QUESTS) {
    expect(DUNGEONS.some((d) => d.id === q.id)).toBe(true);
    for (const l of LEVELS) {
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
  save({ past: [1, 2, 3, 4], level: "hard" });
  expect(underway("dungeon-raid")).toEqual({ level: "hard", turn: 3 });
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
    for (const l of LEVELS) expect(sharingOf(q, l).text).toContain(chestOf(q.id, l).called);
  }
});

test("the intro's steps point at things on the board, in one short line each, and keep the surprise", () => {
  for (const q of DUNGEONS) for (const s of (q as any).intro ?? []) {
    expect(["hero", "enemy", "chest", "door", "sword", "key", "cell"]).toContain(s.on);
    for (const line of [s.say, s.then ?? ""]) { expect(line.length).toBeLessThan(44); expect(line).not.toMatch(/dragon/i); }
  }
  const game = readFileSync("src/quests/frame/game.js", "utf8");
  for (const on of ["hero", "enemy", "chest", "door", "sword", "key", "cell"]) expect(game).toContain(`${on}: s =>`);
});

// ── The Escape: everybody has to get out ────────────────────────────────────
const escape = DUNGEONS.find((d) => d.id === "the-escape")! as (typeof DUNGEONS)[number] & { story: { aim: string }; onAlarm: { after: number } };
const escapes = escaped as Record<(typeof LEVELS)[number], number[]>;
const D = Dungeon as any;
const at = (r: number, c: number) => r * 11 + c;
/** The hero's moves from the start that end on these squares, one a turn, with the enemies' own answers. */
function go(steps: [number, number][]) {
  const g = D.start(escape);
  for (const [r, c] of steps) {
    const m = D.moves(g).find((n: number) => D.dec(n).to === at(r, c));
    if (m === undefined) throw new Error(`can't go to ${r}, ${c}`);
    D.play(g, m);
    D.play(g, D.moves(g)[0]);
  }
  return g;
}

test("the server accepts an escape that was really won, and no other", () => {
  for (const level of LEVELS) expect(Dungeon.check(escape, escapes[level], level)).toBe(true);
  expect(Dungeon.check(escape, escapes.normal.slice(0, -1), "normal")).toBe(false);
  expect(Dungeon.check(raid, escapes.easy, "easy")).toBe(false);
  expect(Dungeon.check(escape, raids.easy, "easy")).toBe(false);
}, 60000);

test("the loose bar comes first: until then the Warrior can't leave his cell", () => {
  const g = D.start(escape);
  const out = D.moves(g).map((m: number) => D.dec(m).to);
  expect(new Set(out)).toEqual(new Set([at(9, 1), at(9, 2), at(10, 1)]));
  const h = go([[9, 1]]);
  expect(D.moves(h).some((m: number) => D.dec(m).to === at(10, 3))).toBe(true);
});

test("without his sword the Warrior takes nobody, with it he does", () => {
  const g = go([[9, 1]]);
  g.b[at(9, 1)] = 0; g.b[at(5, 4)] = D.WAR; g.b[at(5, 5)] = D.SKE;
  const takes = () => D.moves(g).some((m: number) => D.dec(m).to === at(5, 5));
  expect(takes()).toBe(false);
  g.got |= 1 << D.THINGS.findIndex((t: any) => t.arms);
  expect(takes()).toBe(true);
});

test("nobody leaves alone: the gate opens once the Warrior has his sword and the Archer is free, and one hero lost is the end", () => {
  const g = go([[9, 1]]);
  g.b.fill(0); g.b[at(1, 4)] = D.WAR;
  const out = () => D.moves(g).find((m: number) => D.dec(m).to === D.DOOR);
  expect(out()).toBeUndefined();
  g.b[at(1, 4)] = 0; g.b[at(6, 6)] = D.WAR;
  g.got |= 1 << D.THINGS.findIndex((t: any) => t.is === "key");
  D.play(g, D.moves(g).find((m: number) => D.dec(m).to === at(6, 7))!);
  expect(g.b[at(6, 8)]).toBe(D.ARC);
  g.turn = 0; g.b[at(6, 7)] = 0; g.b[at(1, 4)] = D.WAR;
  expect(out()).toBeUndefined();
  g.got |= 1 << D.THINGS.findIndex((t: any) => t.arms);
  D.play(g, out()!);
  expect(D.over(g)).toBe(0);
  const lost = D.clone(g); lost.b[at(6, 8)] = 0;
  expect(D.over(lost)).toBe(-1);
  g.turn = 0; g.b[at(6, 8)] = 0; g.b[at(1, 4)] = D.ARC;
  D.play(g, out()!);
  expect(D.over(g)).toBe(1);
});

test("bars and walls: a cell's only way in is straight across its door", () => {
  D.start(escape);
  const next = (r: number, c: number) => [...D.near[at(r, c)]].filter((s: number) => s >= 0);
  expect(next(8, 2)).toContain(at(8, 3));
  expect(next(8, 2)).not.toContain(at(7, 3));
  expect(next(7, 2)).not.toContain(at(7, 3));
  expect(next(7, 1)).not.toContain(at(6, 1));
});

test("the Archer's cell stays locked until a hero has the key", () => {
  const g = go([[9, 1]]);
  g.b.fill(0); g.b[at(6, 6)] = D.WAR;
  const free = () => D.moves(g).find((m: number) => D.dec(m).to === at(6, 7));
  expect(free()).toBeUndefined();
  g.b[at(6, 6)] = 0; g.b[at(9, 7)] = D.WAR;
  D.play(g, D.moves(g).find((m: number) => D.dec(m).to === at(9, 8))!);
  g.turn = 0; g.b[at(9, 8)] = 0; g.b[at(6, 6)] = D.WAR;
  D.play(g, free()!);
  expect(g.b[at(6, 8)]).toBe(D.ARC);
});

test("the guards come from the first turn, and the first who falls rings the alarm", () => {
  const start = D.start(escape), g = go([[9, 1]]);
  const guards = (x: any) => D.cells.filter((s: number) => x.b[s] > 3);
  expect(guards(start).length).toBe(3);
  expect(guards(g)).not.toEqual(guards(start));
  expect(g.lifted).toBe(0);
  g.b[guards(g)[0]] = 0; g.turn = 0;
  D.play(g, D.moves(g)[0]);
  expect(g.lifted).toBe(1);
  let turns = 0;
  while (!D.cells.some((s: number) => g.b[s] === D.ASS) && turns < 20) { g.turn = 1; D.play(g, D.enc(0, 0, 127, D.WAIT, 0)); turns++; }
  expect(turns).toBe(escape.onAlarm.after);
});

test("the Crossbowman steps diagonally and shoots straight, two or three squares, and never through bars", () => {
  const g = D.start(escape);
  g.b.fill(0); g.turn = 1; g.lifted = 1; g.b[at(6, 4)] = D.BOW;
  const steps = D.moves(g).map((m: number) => D.dec(m).to);
  expect(new Set(steps)).toEqual(new Set([at(5, 3), at(5, 5), at(7, 3), at(7, 5)]));
  const hits = (r: number, c: number) => { const h = D.clone(g); h.b[at(r, c)] = D.WAR; return D.moves(h, true).length === 1; };
  expect([5, 4, 3, 2].map((r) => hits(r, 4))).toEqual([false, true, true, false]);
  expect(hits(6, 2)).toBe(true);
  g.b[at(6, 4)] = 0; g.b[at(7, 4)] = D.BOW;
  expect(hits(7, 2)).toBe(false);
  expect(hits(5, 2)).toBe(false);
});

test("the story keeps the Assassin for later, and every thing on the map has its words", () => {
  const all = escape as any;
  expect(`${all.story.aim} ${all.story.mission.join(" ")} ${all.guide.join(" ")} ${QUESTS.find((q) => q.id === "the-escape")!.line}`).not.toMatch(/assassin/i);
  for (const t of all.things) expect(all.words[t.is].lines.length).toBeGreaterThan(0);
});
