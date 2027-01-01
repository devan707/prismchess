import { beforeEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { Dungeon } from "../src/quests/frame/engine.js";
import escaped from "./fixtures/won-escapes.json";
import gated from "./fixtures/won-gates.json";
import roaded from "./fixtures/won-roads.json";
import short from "./fixtures/short-road.json";
import wonOnShort from "./fixtures/won-roads-before.json";
import { wonBefore } from "../src/quests/before/check.js";
import losses from "./fixtures/lost-roads.json";
import lit from "./fixtures/burst-raid.json";
import won from "./fixtures/won-raids.json";
import dead from "./fixtures/dead-ends.json";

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
const { badgesHere, bringOldRaid, chestId, chestOf, LEVELS, levelsOf, levelsWon, QUESTS, rememberWon, savedAt, sharingOf, taleTold, underway } = await import("../src/quests/quests");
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

const CASTLE = ["the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"];
test("every quest has a dungeon and a chest for each level, and the database knows them", () => {
  const sql = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");
  for (const q of QUESTS) {
    // The castle's stops have pages of their own, see castle.test.ts.
    expect(DUNGEONS.some((d) => d.id === q.id) || CASTLE.includes(q.id)).toBe(true);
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
  // A step has room for two lines, except in Dungeon Raid.
  for (const q of DUNGEONS) for (const s of (q as any).intro ?? []) {
    for (const on of [s.on].flat()) expect(["hero", "enemy", "chest", "door", "sword", "key", "cell", "light", "go", "rest", "torch", "lamp", "hound", "shield", "bridge", "bones", "free", "gate"]).toContain(on);
    for (const line of [s.say ?? "", s.then ?? ""]) { expect(line.length).toBeLessThan(q.id === "dungeon-raid" ? 44 : 72); expect(line).not.toMatch(/dragon/i); }
  }
  const game = readFileSync("src/quests/frame/game.js", "utf8");
  for (const on of ["hero", "enemy", "chest", "door", "sword", "key", "cell", "light", "torch", "lamp", "hound", "shield", "bridge", "bones", "free", "gate"]) expect(game).toContain(`${on}: s =>`);
});

test("practice is four or five steps, and almost all of them are something to do", () => {
  for (const [id, n] of [["the-escape", 5], ["the-road", 4], ["the-gate", 4], ["dungeon-raid", 4]] as const) {
    const own = (DUNGEONS as any[]).find((d) => d.id === id).intro.filter((s: any) => !s.more); expect(own.length).toBe(n);
    if (id !== "dungeon-raid") expect(own.slice(0, -1).filter((s: any) => s.on !== "go").length).toBeLessThan(2);
  }
});

test("practice starts the way a turn does: tap the hero, then the square", () => {
  for (const q of DUNGEONS as any[]) { const first = q.intro?.[0]; if (first?.on === "go") expect(first.say).toMatch(/Tap (him|the Warrior), then/); }
  expect(readFileSync("src/quests/frame/game.js", "utf8")).toContain("if (sel < 0) { sel = s; return draw(); } await lessonTurn();");
});

// ── The Escape: everybody has to get out ────────────────────────────────────
const escape = DUNGEONS.find((d) => d.id === "the-escape")! as any;
const escapes = escaped as Record<Level, number[]>;
/** Easy, Medium and Hard: only Dungeon Raid has Impossible. */
const THREE = levelsOf("the-escape");
const D = Dungeon as any;
const at = (r: number, c: number) => r * 11 + c;
const to = (g: any, r: number, c: number) => D.moves(g).find((m: number) => D.dec(m).to === at(r, c) && D.dec(m).kind !== D.WAIT);
const wait = (g: any) => D.play(g, D.moves(g).at(-1));
/** The hero's moves from the start that end on these squares, one a turn, and the guards' turn after each. */
function go(steps: [number, number][], level = "easy") {
  const g = D.start(escape, level);
  for (const [r, c] of steps) {
    const m = to(g, r, c);
    if (m === undefined) throw new Error(`can't go to ${r}, ${c}`);
    D.play(g, m);
    wait(g);
  }
  return g;
}
/** An empty floor with one guard on it, who walks between two squares, and the Warrior with his sword. */
function duel(is: "s" | "x", walk: [number, number][], warrior: [number, number], more = {}) {
  const map = [" ###D####  ", ...Array(6).fill(" ........  "), " .......w  "];
  map[warrior[0]] = map[warrior[0]].slice(0, warrior[1]) + "W" + map[warrior[0]].slice(warrior[1] + 1);
  const g = D.start({ id: "duel", name: "", goal: "everyone", shield: false, map, guards: [{ is, walk, ...(is === "x" ? { look: [4] } : {}) }], things: [{ on: "w", is: "sword", arms: "W" }], sight: 3, quits: 2, relief: 3, shields: ["s"], ...more });
  g.got = 1;
  return g;
}
const guard = (g: any, i = 0) => ({ on: g.men[i * 6], mood: g.men[i * 6 + 2], search: g.men[i * 6 + 3], faces: g.men[i * 6 + 4], last: g.men[i * 6 + 5] });

test("the server accepts an escape that was really won, and no other", () => {
  for (const level of THREE) {
    expect(Dungeon.check(escape, escapes[level], level)).toBe(true);
    expect(escapes[level].length).toBeLessThan(MOST_MOVES);
  }
  expect(Dungeon.check(escape, escapes.normal.slice(0, -1), "normal")).toBe(false);
  expect(Dungeon.check(escape, escapes.easy, "hard")).toBe(false);
  expect(Dungeon.check(raid, escapes.easy, "easy")).toBe(false);
  expect(Dungeon.check(escape, raids.easy, "easy")).toBe(false);
});

test("the bar, then the door: prying it open is what lets the Warrior out, and the nearest guard hears it", () => {
  for (const level of THREE) {
    const g = D.start(escape, level);
    expect(new Set(D.moves(g).filter((m: number) => D.dec(m).kind !== D.WAIT).map((m: number) => D.dec(m).to))).toEqual(new Set([at(9, 1), at(9, 2), at(10, 1)]));
    const h = go([[9, 1]], level);
    expect(to(h, 10, 3)).toBeUndefined();
    const calm = D.GUARDS.map((_: unknown, i: number) => guard(h, i).mood);
    expect(calm.every((m: number) => m === D.ROUND)).toBe(true);
    D.play(h, to(h, 10, 2));
    expect(D.GUARDS.filter((_: unknown, i: number) => guard(h, i).mood === D.NOTICED).length).toBe(1);
  }
});

test("on Hard, no guard's round crosses the row of your own cell door on your side of the hall", () => {
  const g = D.start(escape, "hard");
  for (let t = 0; t < 60; t++) { expect(D.GUARDS.some((_: unknown, i: number) => guard(g, i).on === at(10, 3))).toBe(false); D.rounds(g); }
});

test("every level is a board of its own, and no guard ever stands in another's way", () => {
  const drawings = THREE.map((level) => { D.start(escape, level); return D.FLOOR.map.join() + JSON.stringify(D.FLOOR.guards); });
  expect(new Set(drawings).size).toBe(THREE.length);
  for (const level of THREE) {
    const g = D.start(escape, level), first = D.GUARDS.map((_: unknown, i: number) => guard(g, i).on);
    expect(D.cells.filter((s: number) => g.b[s] > 3).length).toBe(first.length);
    for (let t = 0; t < 60; t++) {
      const was = D.GUARDS.map((_: unknown, i: number) => guard(g, i).on);
      D.rounds(g);
      D.GUARDS.forEach((w: any, i: number) => { if (w.walk.length > 1) expect(guard(g, i).on).not.toBe(was[i]); expect(guard(g, i).mood).toBe(D.ROUND); });
    }
  }
});

test("a lantern lights a triangle ahead, wider once he's after somebody, and nothing through bars", () => {
  const g = duel("s", [[1, 4], [4, 4]], [6, 1], { raised: true, reach: 2 });
  const rows = (...list: [number, number, number][]) => new Set(list.flatMap(([r, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => at(r, a + i))));
  expect(new Set(D.light(g, 0))).toEqual(rows([2, 4, 4], [3, 3, 5], [4, 2, 6]));
  g.men[2] = D.CHASE;
  expect(new Set(D.light(g, 0))).toEqual(rows([2, 3, 5], [3, 2, 6]));
  for (const level of THREE) {
    const h = D.start(escape, level);
    for (let t = 0; t < 24; t++) {
      D.GUARDS.forEach((_: unknown, i: number) => { for (const s of D.light(h, i)) expect(s % 11 > 2 && s % 11 < 7 || D.dist[guard(h, i).on][s] < 4).toBe(true); });
      D.rounds(h);
    }
  }
});

test("ending a turn in the light is what gives a hero away, crossing it isn't", () => {
  const g = duel("s", [[1, 4], [4, 4]], [4, 2]);
  const stop = D.play(D.clone(g), to(g, 3, 3));
  expect(guard(stop).mood).toBe(D.NOTICED);
  const cross = D.moves(g).find((m: number) => D.dec(m).to === at(5, 4))!;
  expect(D.dec(cross).mid).toBeGreaterThan(0);
  expect(guard(D.play(D.clone(g), cross)).mood).toBe(D.ROUND);
});

test("he sees only by his light, also in a chase: out of it he goes to where he lost you, looks around for two turns and gives up", () => {
  const g = duel("s", [[1, 4], [4, 4]], [3, 4], { raised: true, reach: 3, pace: 1 });
  D.watch(g);
  expect(guard(g)).toMatchObject({ mood: D.NOTICED, search: 0, last: at(3, 4) });
  g.turn = 1; wait(g); // he shouts, that's his turn
  expect(guard(g)).toMatchObject({ mood: D.CHASE, on: at(1, 4) });
  g.b[at(3, 4)] = 0; g.b[at(1, 8)] = D.WAR; // beside him, out of his light
  D.watch(g);
  expect(guard(g)).toMatchObject({ mood: D.CHASE, search: 1, last: at(3, 4) });
  const seen: number[] = [];
  for (let t = 0; t < 9 && guard(g).mood === D.CHASE; t++) { g.turn = 1; wait(g); seen.push(guard(g).on); }
  expect(seen).toEqual([at(2, 4), ...Array(1 + escape.quits + 1).fill(at(3, 4))].slice(0, 2 + escape.quits));
  expect(guard(g).mood).toBe(D.BACK);
  const near = duel("s", [[1, 4], [4, 4]], [3, 4], { trails: true }); // he sees where you slip to
  D.watch(near); near.men[2] = D.CHASE; near.b[at(3, 4)] = 0; near.b[at(3, 6)] = 0; near.b[at(5, 4)] = D.WAR;
  D.watch(near);
  expect(guard(near).last).toBe(at(5, 4));
});

test("the first steps teach a way to shake off the first guard that always works on Easy, and never gets you taken on Medium", () => {
  const steps = escape.intro.filter((s: any) => s.on === "go").map((s: any) => s.at as [number, number]);
  expect(steps.length).toBe(4);
  const after = (g: any) => D.GUARDS.some((_: unknown, i: number) => [D.NOTICED, D.CHASE].includes(guard(g, i).mood));
  for (const level of ["easy", "normal"]) for (let pause = 0; pause < 24; pause++) {
    const g = go([steps[0]], level);
    let seen = false;
    const turn = (m: number) => { expect(m).toBeDefined(); D.play(g, m); wait(g); expect(D.over(g)).toBe(0); };
    for (let t = 0; t < pause; t++) turn(D.moves(g).at(-1));
    for (const [r, c] of steps.slice(1)) turn(to(g, r, c));
    for (let t = 0; t < 16; t++) { turn(D.moves(g).at(-1)); if (after(g) && t === 15) seen = true; }
    if (level === "easy") expect(seen).toBe(false);
  }
});

test("a shield stops the Warrior and the Archer from the front, never from the side or behind", () => {
  const takes = (r: number, c: number) => { const g = duel("s", [[4, 4], [6, 4]], [r, c]); expect(guard(g).faces).toBe(4); return D.moves(g).some((m: number) => D.dec(m).to === at(4, 4) && D.dec(m).mid < 0 && D.dec(m).kind === D.MOVE); };
  expect([takes(5, 3), takes(5, 4), takes(5, 5)]).toEqual([false, false, false]);
  expect([takes(4, 3), takes(4, 5), takes(3, 3), takes(3, 4), takes(3, 5)]).toEqual([true, true, true, true, true]);
  const shoots = (r: number, c: number) => { const g = duel("s", [[4, 4], [6, 4]], [7, 1]); g.b[at(r, c)] = D.ARC; return D.moves(g).some((m: number) => D.dec(m).kind === D.SHOOT); };
  expect([shoots(6, 6), shoots(2, 2), shoots(2, 6)]).toEqual([false, true, true]);
});

test("a sword fight is heard, an arrow isn't, and a fallen guard is relieved through the gate", () => {
  const two = { guards: [{ is: "s", walk: [[4, 4], [6, 4]] }, { is: "s", walk: [[1, 8], [3, 8]] }] };
  const g = duel("s", [], [4, 3], two);
  D.play(g, D.moves(g).find((m: number) => D.dec(m).to === at(4, 4) && D.dec(m).mid < 0));
  expect(guard(g).on).toBe(-1);
  expect(guard(g, 1).mood).toBe(D.NOTICED);
  const h = duel("s", [], [7, 1], two);
  h.b[at(2, 2)] = D.ARC;
  D.play(h, D.moves(h).find((m: number) => D.dec(m).kind === D.SHOOT));
  expect(guard(h).on).toBe(-1);
  expect(guard(h, 1).mood).toBe(D.ROUND);
  let turns = 0;
  while (guard(h).on < 0 && turns < 20) { h.turn = 1; wait(h); turns++; }
  expect(turns).toBe(3);
  expect(guard(h).on).toBe(at(1, 4));
});

test("without his sword the Warrior takes nobody", () => {
  const g = duel("s", [[4, 4], [6, 4]], [4, 3]);
  g.got = 0;
  expect(D.moves(g).some((m: number) => D.dec(m).to === at(4, 4))).toBe(false);
});

test("the Crossbowman shoots straight, two or three squares, and never through anybody", () => {
  const hits = (r: number, c: number, between?: [number, number]) => {
    const g = duel("x", [[4, 4]], [r, c]); g.men[2] = D.CHASE; g.men[5] = at(r, c); g.turn = 1;
    if (between) g.b[at(...between)] = D.SKE;
    return D.over(D.play(g, D.moves(g)[0])) < 0;
  };
  expect([hits(3, 4), hits(2, 4), hits(1, 4), hits(4, 6), hits(4, 7), hits(4, 8)]).toEqual([false, true, true, true, true, false]);
  expect(hits(2, 4, [3, 4])).toBe(false);
});

test("the Crossbowman at the gate paces, aims for a turn at whoever ends one in his line, and shoots if they stay", () => {
  const post = { guards: [{ is: "x", walk: [[1, 4], [1, 6]], look: [4], beam: true }] };
  const move = (g: any, from: [number, number], to: [number, number]) => { g.b[at(...to)] = g.b[at(...from)]; g.b[at(...from)] = 0; D.watch(g); g.turn = 1; };
  const g = duel("x", [], [6, 4], post);
  expect(new Set(D.light(g, 0))).toEqual(new Set([2, 3, 4, 5, 6].map((r) => at(r, 4)))); // up to the hero, not through him
  D.watch(g); g.turn = 1; wait(g);
  expect(guard(g)).toMatchObject({ on: at(1, 4), mood: D.CHASE });
  expect(D.over(g)).toBe(0);
  const out = D.clone(g); move(out, [6, 4], [6, 5]); wait(out);
  expect(guard(out)).toMatchObject({ on: at(1, 4), mood: D.ROUND, faces: 4 });
  out.turn = 1; wait(out);
  expect(guard(out).on).toBe(at(1, 5));
  move(g, [6, 4], [4, 4]); wait(g);
  expect(D.over(g)).toBe(-1);
  const far = duel("x", [], [6, 4], post); far.b[at(3, 4)] = D.SKE; // somebody in between
  D.watch(far); expect(guard(far).mood).toBe(D.ROUND);
  const back = duel("x", [], [7, 1], post); back.b[at(1, 4)] = 0; back.b[at(1, 6)] = D.BOW; back.men[0] = at(1, 6); back.men[2] = D.BACK; // he comes in for one who fell
  for (let t = 0; t < 2; t++) { back.turn = 1; wait(back); expect(guard(back).faces).toBe(4); }
  expect(guard(back)).toMatchObject({ on: at(1, 4), mood: D.ROUND });
});

test("the pacing Crossbowman is on every level: one on Easy, one at each end on Medium, two at the gate on Hard", () => {
  const beams = (level: string) => (D.start(escape, level), D.GUARDS.filter((w: any) => w.p === D.BOW).map((w: any) => !!w.beam));
  expect(THREE.map(beams)).toEqual([[true], [true, true], [true, true]]);
  const looks = (level: string) => (D.start(escape, level), D.GUARDS.filter((w: any) => w.beam).map((w: any) => w.look[0]));
  expect(THREE.map(looks)).toEqual([[4], [4, 0], [4, 4]]);
  // They act before the other guards, so the screen can say when a guard stands in the way of a shot.
  for (const level of THREE) { D.start(escape, level); const order = D.GUARDS.map((w: any) => !!w.beam); expect(order).toEqual([...order].sort((a: boolean, b: boolean) => Number(b) - Number(a))); }
  expect(Object.keys(escape.words.bow.beam).sort()).toEqual(["hunt", "lines", "search", "short"]);
});

test("nobody leaves alone: the gate opens once the Warrior has his sword and the Archer is free, and one hero lost is the end", () => {
  const g = D.start(escape, "easy"), i = (is: string) => D.THINGS.findIndex((t: any) => t.is === is), cell = D.THINGS[i("cell")];
  g.b.fill(0); g.men.fill(-1); g.got = 1 << i("bar") | 1 << i("lock"); g.b[at(1, 4)] = D.WAR;
  expect(to(g, 0, 4)).toBeUndefined();
  g.b[at(1, 4)] = 0; g.b[cell.s - 1] = D.WAR;
  const free = () => D.moves(g).find((m: number) => D.dec(m).to === cell.s);
  expect(free()).toBeUndefined();
  g.got |= 1 << i("key");
  D.play(g, free());
  expect(g.b[cell.cell]).toBe(D.ARC);
  g.turn = 0; g.b[cell.s] = 0; g.b[at(1, 4)] = D.WAR;
  expect(to(g, 0, 4)).toBeUndefined();
  g.got |= 1 << i("sword");
  D.play(g, to(g, 0, 4));
  expect(D.over(g)).toBe(0);
  const lost = D.clone(g); lost.b[cell.cell] = 0;
  expect(D.over(lost)).toBe(-1);
  g.turn = 0; g.b[cell.cell] = 0; g.b[at(1, 4)] = D.ARC;
  D.play(g, to(g, 0, 4));
  expect(D.over(g)).toBe(1);
});

test("bars and walls: a cell's only way in is straight across its door", () => {
  D.start(escape, "easy");
  const next = (r: number, c: number) => [...D.near[at(r, c)]].filter((s: number) => s >= 0);
  expect(next(8, 2)).toContain(at(8, 3));
  expect(next(8, 2)).not.toContain(at(7, 3));
  expect(next(7, 2)).not.toContain(at(7, 3));
  expect(next(7, 1)).not.toContain(at(6, 1));
});

test("the escape says nothing about later quests, and everything on the map has its words", () => {
  expect(`${JSON.stringify(escape)} ${QUESTS.find((q) => q.id === "the-escape")!.line}`).not.toMatch(/assassin|dragon/i);
  for (const f of Object.values(escape.faces)) expect(existsSync(`src/quests/frame/img/face-${f}.webp`)).toBe(true);
  for (const t of escape.things) expect(escape.words[t.is].lines.length).toBeGreaterThan(0);
  for (const level of THREE) { expect(escape.tell[level]).toContain(`${D.start(escape, level) && D.GUARDS.length} guards`); expect(escape.menu[level]).toContain(`${D.GUARDS.length} guards`); }
});

// ---- Powers: the Wizard's burst of light ----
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

// ── The Road: a pack that creeps closer, one torch that burns out, and the light that comes when it does ──
const road = DUNGEONS.find((d) => d.id === "the-road")! as any;
const roads = roaded as Record<Level, number[]>;
/** The short road with the jailer it had before. Its rules are still in the engine, so they're still tested on its old boards. */
const shortRoad = { ...road, road: null, ...short.quest } as any, shortWon = short.won as Record<string, number[]>;
const ROADS = levelsOf("the-road"), SHORT_ROADS: Level[] = ["easy", "hard"];
const on = (r: number, c: number) => r * 7 + c; // this board is 7 squares wide
const heroOn = (g: any, p: number): number => D.cells.find((s: number) => g.b[s] === p) ?? -1;
/** An open road with only the hounds a test puts down. */
const OPEN = ["  D    ", "~~=~~~~", "~~=~~~~", "~~=~~~~", "......T", "T..R...", "u......", "...T..u", ".....SK", "T.....K", "..T....", "u.....u", "T..R...", "....T..", ".......", "......T", "..T....", "...t...", "..W.A..", "T.....T"];
const quietRoad = (hunt: object = {}) => ({ ...road, map: OPEN, levels: undefined, road: null, things: shortRoad.things, hunt: { ...shortRoad.hunt, walk: 0, save: 99, start: 900, then: 900, ...hunt } });
/** The same with the next torch much nearer. */
const nearby = (save: number) => ({ ...quietRoad({ save }), map: OPEN.map((l, r) => (r === 14 ? ".u....." : l)) });
/** Somebody took the torch that's close by, and by now it's out. */
const without = (g: any) => { g.tale[9] &= ~(1 << D.TORCHES.indexOf(D.NEXT)); return g; };
/** Puts a hero or an enemy down, before the first move. */
function stand(g: any, p: number, s: number) { if (p <= 3) { const was = heroOn(g, p); if (was >= 0) g.b[was] = 0; } else if (p === D.HOUND) g.pack.set([s, 0], g.tale[1]++ * 2); g.b[s] = p; }
const goes = (g: any, from: number, t: number) => { const m = D.moves(g).find((x: number) => D.dec(x).from === from && D.dec(x).to === t); expect(m).toBeDefined(); return D.play(g, m); };
const enemies = (g: any) => { const told = D.hunt(D.clone(g), []); D.play(g, D.moves(g)[0]); return told; };
const pass = (g: any) => { D.play(g, D.moves(g).at(-1)); return enemies(g); };

/** The open road with brush across it and dry grass in front of that. The Warrior carries the torch, and the Archer is behind him. */
const dryRoad = (hunt: object = {}) => ({ ...quietRoad({ flame: 2, ...hunt }), map: OPEN.map((l, r) => (r === 13 ? "bbbbbbb" : r === 14 ? "::...::" : r === 12 ? "......." : l)) });
const withTorch = (war: number, arc: number, hunt?: object) => { const g = D.start(dryRoad(hunt)); D.play(g, D.moves(g).find((m: number) => D.dec(m).to === on(17, 3) && D.dec(m).from === heroOn(g, D.WAR) && D.dec(m).mid < 0)); enemies(g); stand(g, D.WAR, war); stand(g, D.ARC, arc); return g; };
const light = (g: any, s: number) => { const m = D.moves(g).find((x: number) => D.kindles(g, x) && D.dec(x).to === s); expect(m).toBeDefined(); return D.play(g, m); };

test("dry brush blocks everybody until a hero with a torch lights it from the square beside it", () => {
  const g = withTorch(on(14, 3), on(16, 3)), tos = (from: number) => D.moves(g).filter((m: number) => D.dec(m).from === from);
  expect(tos(on(14, 3)).filter((m: number) => D.kindles(g, m)).map((m: number) => D.dec(m).to).sort()).toEqual([on(13, 2), on(13, 3), on(13, 4)]);
  expect(tos(on(16, 3)).some((m: number) => D.kindles(g, m) || D.dec(m).to < on(14, 0))).toBe(false); // no torch, and nobody gets through or shoots through
  const was = D.clone(g); light(g, on(13, 3)); expect(D.burning(g, on(13, 3))).toBe(true); expect(D.burning(was, on(13, 3))).toBe(false); // a clone keeps its own fire
  expect(D.lamp(g, D.WAR)).toBeGreaterThan(0); expect(heroOn(g, D.WAR)).toBe(on(14, 3)); // he stays where he is, and keeps the torch
});

test("the fire goes one square further every turn, shows what's next first, burns down, and then the way is open", () => {
  const g = withTorch(on(14, 3), on(16, 3)); light(g, on(13, 3)); expect(enemies(g).find((x: any) => x[0] === "spread")[1]).toEqual([]);
  for (let reach = 1; reach <= 3; reach++) { const next = D.catches(g); expect(next).toContain(on(13, 3 - reach)); expect(next).toContain(on(13, 3 + reach)); if (reach > 1) expect(next).toContain(on(14, 3 - reach)); const told = pass(g); expect(told.find((x: any) => x[0] === "spread")[1]).toEqual(next); }
  expect(D.thicket(g, on(13, 3))).toBe(false); for (let i = 0; i < 4; i++) pass(g); expect(D.cells.some((s: number) => D.thicket(g, s) || D.burning(g, s))).toBe(false); goes(g, on(14, 3), on(13, 3));
});

test("whoever stands in dry grass when the fire comes is lost, and the board says so a turn before", () => {
  const g = withTorch(on(14, 3), on(14, 1)); light(g, on(13, 2)); enemies(g); expect([...D.threats(g)]).toEqual([on(14, 1)]); expect(D.over(g)).toBe(0);
  const told = pass(g); expect(told.at(-1)).toEqual(["burn", on(14, 1), on(14, 1), "took"]); expect(D.over(g)).toBe(-1);
});

test("hounds stay away from flames, and one that stands in burning grass is gone", () => {
  const g = withTorch(on(14, 4), on(17, 6)); stand(g, D.HOUND, on(12, 2)); light(g, on(13, 3)); expect(D.lit(g, on(12, 2))).toBe(true); expect(D.lit(g, on(12, 1))).toBe(false); enemies(g); expect(D.hounds(g).every((x: any) => !D.lit(g, x.s))).toBe(true);
  const z = withTorch(on(14, 3), on(17, 6)); light(z, on(13, 2)); enemies(z); stand(z, D.HOUND, on(14, 1)); expect(pass(z).some((x: any) => x[0] === "gone" && x[1] === on(14, 1))).toBe(true); expect(D.hounds(z).length).toBe(0);
});

test("every level is the same long road with brush, and only Easy says in words what fire can do", () => {
  for (const level of ROADS) { D.start(road, level); expect(D.FLOOR.map).toBe(road.map); expect(D.FLOOR.hunt.flame).toBe(2); expect(D.FLOOR.hunt.weeds).toBe(true); expect(!!D.FLOOR.hunt.hints).toBe(level === "easy"); expect(D.FLOOR.hunt.fuels.length).toBe(D.TORCHES.length); }
  const total = ROADS.map((level) => { D.start(road, level); return D.FLOOR.hunt.fuels.reduce((a: number, b: number) => a + b, 0); }); expect(total[0]).toBeGreaterThan(total[1]); expect(total[1]).toBeGreaterThan(total[2]);
  expect(road.dry.who.every((k: string) => road.words[k])).toBe(true);
});

test("the server accepts a road that was really won, on each level, and no other", () => {
  for (const level of ROADS) {
    expect(roads[level].length).toBeLessThan(MOST_MOVES);
    expect(Dungeon.check(road, roads[level], level)).toBe(true);
    expect(Dungeon.check(road, roads[level].slice(0, -1), level)).toBe(false);
    expect(Dungeon.check(road, roads[level].slice(2), level)).toBe(false);
    for (const other of ROADS) if (other !== level) expect(Dungeon.check(road, roads[level], other)).toBe(false);
  }
});

test("a win of the first Road that still waits on a device counts, on its own level only", () => {
  for (const level of ROADS) {
    const moves = (wonOnShort as Record<Level, number[]>)[level]; expect(wonBefore("the-road", moves, level)).toBe(true); expect(Dungeon.check(road, moves, level)).toBe(false);
    expect(wonBefore("the-road", moves.slice(0, -1), level)).toBe(false); expect(wonBefore("the-gate", moves, level)).toBe(false); expect(wonBefore("the-road", roads[level], level)).toBe(false);
    for (const other of ROADS) if (other !== level) expect(wonBefore("the-road", moves, other)).toBe(false);
  }
});

test("a move on the tall road says the same things it was made from", () => {
  for (const [quest, none] of [[shortRoad, 255], [road, 511]] as [any, number][]) { D.start(quest, "easy");
  for (const f of D.cells) for (const [t, mid] of [[D.cells[0], -1], [D.cells.at(-1), f]]) if (f !== t) expect(D.dec(D.enc(f, t, mid < 0 ? none : mid, D.MOVE, 5))).toEqual({ from: f, to: t, mid, kind: D.MOVE, dir: 5 }); }
});

test("every level is another road, with its words, its torches and everything within reach", () => {
  const maps = SHORT_ROADS.map((level) => {
    const g = D.start(shortRoad, level), q = D.FLOOR; expect(q.map.every((l: string) => l.length === 7)).toBe(true); expect(g.b[D.DOOR]).toBe(D.BOW);
    for (const s of [...D.TORCHES, ...D.THINGS.map((t: any) => t.s), D.DOOR]) expect(D.dist[heroOn(g, D.WAR)][s]).toBeLessThan(30);
    expect(D.TORCHES.length).toBeGreaterThan(1); expect(D.TORCHES.filter((t: number) => D.torch(g, t) >= 0).length).toBe(D.TORCHES.length);
    // Somewhere the only way through is one square wide, twice at least, and everybody has to file through it.
    expect(q.map.slice(4).filter((l: string) => [...l].filter((c) => !"TRK".includes(c)).length === 1).length).toBeGreaterThan(3);
    return q.map.join();
  });
  expect(new Set(maps).size).toBe(2); for (const k of road.who) expect(road.words[k].lines.length).toBeGreaterThan(0);
});

test("all looks lost when the torches go out, and the Wizard comes only while a hound is in the air, and only if both got far enough", () => {
  for (const level of SHORT_ROADS) {
    const g = D.start(shortRoad, level), list = shortWon[level]; let i = 0, told: any[] = [], before: any = null;
    while (D.act(g) < 2) { before = D.clone(g); if (g.turn) told = D.hunt(D.clone(g), []); D.play(g, list[i++]); expect(D.over(g)).toBe(0); }
    const at = told.findIndex((x: any) => x[0] === "light"), light = told[at]; expect(told[at - 1].slice(2)).toEqual([light[1], "saved"]); expect(before.b[light[1]]).toBeLessThan(3);
    expect(D.dark(before)).toBe(true); expect(D.threats(before).size).toBeGreaterThan(0); // the player is shown that he's lost
    const from = D.walker(before); expect(from).toBeGreaterThan(-1); { const f = D.clone(before), stood = D.hunt(f, []); expect(stood.at(-1)[0]).toBe("light"); } const reach = Math.max(Math.abs((from / 7 | 0) - (light[1] / 7 | 0)), Math.abs(from % 7 - light[1] % 7)); expect(reach).toBeLessThanOrEqual(D.FLOOR.hunt.save + 1); expect(Math.max(Math.abs((from / 7 | 0) - (light[2] / 7 | 0)), Math.abs(from % 7 - light[2] % 7))).toBeLessThan(3); // he stands where he had walked to
    for (const p of [D.WAR, D.ARC, D.WIZ]) expect(heroOn(g, p)).toBeGreaterThan(-1);
    const hounds = D.hounds(g); expect(hounds.length).toBeLessThanOrEqual(D.FLOOR.hunt.stay);
    for (const x of hounds) expect(g.stun[x.s]).toBe(D.FLOOR.hunt.daze);
    for (const p of [1, 2, 3]) expect([0, D.FLOOR.hunt.after]).toContain(D.lamp(g, p)); expect(D.TORCHES.filter((t: number) => D.torch(g, t) >= 0).length).toBeGreaterThan(0);
  }
  const g = D.start(quietRoad()); stand(g, D.WAR, on(4, 2));
  expect(D.moves(g).some((m: number) => D.dec(m).to === on(3, 2))).toBe(false); // the bridge is broken before that
  // Three steps from the Wizard the wind blows them all out, and more of the pack was there all along. Nobody jumps yet.
  const start = (war: number, arc: number) => { const f = without(D.start(nearby(4))); expect(D.NEXT).toBe(on(14, 1)); f.tale[9] &= ~1; f.tale[5 + D.WAR] = 9; stand(f, D.WAR, war); stand(f, D.ARC, arc); f.tale[12] = on(13, 2); goes(f, on(17, 1), on(16, 1)); return f; };
  const good = start(on(17, 1), on(16, 3)), said = enemies(good); expect(said.slice(0, 2)).toEqual([["out", D.WAR], ["wind"]]); expect(said.filter((x: any) => x[0] === "eyes").length).toBe(6); expect(said.some((x: any) => x[0] === "leap")).toBe(false);
  expect(D.dark(good)).toBe(true); expect(D.doused(good, D.WAR)).toBe(true); expect(D.blown(good, on(11, 0))).toBe(true); expect(D.blown(good, D.NEXT)).toBe(false); expect(D.threats(good).size).toBeGreaterThan(0);
  for (const m of D.moves(good)) { const z = D.play(D.clone(good), m); expect(D.threats(z).size).toBeGreaterThan(0); } // there's no way out
  const saved = pass(good); expect(saved.at(-2)![3]).toBe("saved"); expect(saved.at(-1)![0]).toBe("light"); expect(D.act(good)).toBe(2); expect(D.over(good)).toBe(0); expect(D.torch(good, on(11, 0))).toBeGreaterThan(-1);
  expect(D.lamp(good, D.WAR)).toBe(D.FLOOR.hunt.after); // what he held burns again
  // Too far from him nobody comes.
  const lost = start(on(17, 1), on(16, 3)); enemies(lost); lost.tale[12] = on(6, 5); expect(pass(lost).at(-1)![3]).toBe("took"); expect(D.over(lost)).toBe(-1);
});

test("the torch close by comes first: while it lies there the Wizard saves nobody, and the arrow points at it", () => {
  for (const level of SHORT_ROADS) {
    const g = D.start(shortRoad, level), q = D.FLOOR.hunt, me = heroOn(g, D.WAR); expect(D.onward(g)).toBe(D.NEXT); expect(q.after).toBeGreaterThan(q.fuel);
    for (const t of D.TORCHES.slice(1)) if (t !== D.NEXT) expect(D.dist[me][t]).toBeGreaterThan(D.dist[me][D.NEXT] + 2);
    expect(D.dist[me][D.NEXT]).toBeLessThan(q.fuel - 1); without(g); const then = D.onward(g); expect(then).not.toBe(D.NEXT); expect(D.dist[D.DOOR][then]).toBeLessThan(D.dist[D.DOOR][D.NEXT]);
  }
  const near = (take: boolean) => { const f = D.start(nearby(4)); if (take) without(f); f.tale[9] &= ~1; f.tale[5 + D.WAR] = 2; stand(f, D.WAR, on(16, 1)); stand(f, D.ARC, on(16, 3)); f.tale[12] = on(13, 2); return f; };
  const early = near(false); expect(pass(early).some((x: any) => x[0] === "wind")).toBe(false); pass(early); expect(D.dark(early)).toBe(true); expect(pass(early).at(-1)![3]).toBe("took"); expect(D.over(early)).toBe(-1);
  expect(pass(near(true)).some((x: any) => x[0] === "wind")).toBe(true);
});

test("a torch further up can be taken too: burning before the wind, cold after it, and then it burns in the Wizard's light", () => {
  const reach = () => { const f = without(D.start(nearby(9))); f.tale[9] &= ~1; f.tale[5 + D.WAR] = 3; stand(f, D.WAR, on(14, 1)); stand(f, D.ARC, on(12, 1)); return f; }, far = on(11, 0);
  const warm = reach(); goes(warm, on(12, 1), far); expect(D.lamp(warm, D.ARC)).toBe(D.FLOOR.hunt.fuel + 1); expect(D.torch(warm, far)).toBe(-1);
  const cold = reach(); cold.tale[12] = on(10, 1); enemies((D.play(cold, D.moves(cold).find((m: number) => D.dec(m).kind === D.WAIT)), cold)); expect(D.dark(cold)).toBe(true); goes(cold, on(12, 1), far); expect(D.lamp(cold, D.ARC)).toBe(0); expect(D.doused(cold, D.ARC)).toBe(true); expect(D.blown(cold, far)).toBe(false);
  enemies(cold); expect(D.act(cold)).toBe(2); expect(D.lamp(cold, D.ARC)).toBe(D.FLOOR.hunt.after);
});

test("the Wizard walks down the road, one free square a turn, and nobody can take him", () => {
  for (const level of SHORT_ROADS) {
    const g = D.start(shortRoad, level), start = heroOn(g, D.WAR); let at = -1, steps = 0;
    for (const p of [D.HOUND]) for (const x of D.hounds(g)) { g.b[x.s] = 0; } g.tale[1] = 0; pass(g); expect(D.dist[D.NEXT][D.walker(g)]).toBeGreaterThan(9); without(g);
    for (let i = 0; i < 24 && D.act(g) < 2 && !D.over(g); i++) { D.FLOOR.hunt; g.tale[5 + D.WAR] = 9; for (const x of D.hounds(g)) g.b[x.s] = 0; g.tale[1] = 0; const was = at; pass(g); at = D.walker(g); if (D.wind(g)) break; if (was >= 0 && at !== was) { steps++; expect(D.near[was]).toContain(at); expect(D.dist[start][at]).toBeLessThan(D.dist[start][was]); } if (at >= 0) expect(g.b[at]).toBe(0); }
    expect(steps).toBeGreaterThan(6); expect(D.dist[D.NEXT][at]).toBeGreaterThanOrEqual(D.FLOOR.hunt.halt);
  }
});

/** Medium's long road, with the game from the fixtures played until `when` says stop. */
const longRoad = (when: (g: any) => boolean) => { const g = D.start(road, "normal"); for (const m of roads.normal) { if (g.turn === 0 && when(g)) return g; D.play(g, m); } return g; };

test("Medium is one long road in four parts, and each new torch puts out the ones before it", () => {
  const seen: number[] = [], g = D.start(road, "normal"); let last = false;
  for (const m of roads.normal) { D.play(g, m); if (seen.at(-1) !== D.part(g)) seen.push(D.part(g)); if (D.part(g) === 6 && !last) { last = true; expect(D.TORCHES.every((t: number) => D.torch(g, t) < 0)).toBe(true); expect(D.lamp(g, D.WAR) || D.lamp(g, D.ARC)).toBeGreaterThan(0); } }
  expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6]); expect(D.over(g)).toBe(1); expect(D.act(g)).toBe(2);
  expect(roads.normal.every((m: number) => Number.isInteger(m) && m >= 0)).toBe(true); // the server takes no negative numbers
});

test("no hound ever stays in the light: with others behind it, it slips past them or runs off", () => {
  const g = D.start(road, "normal"), put = (s: number, p: number) => { g.b[s] = p; if (p === D.HOUND) g.pack.set([s, 0], g.tale[1]++ * 2); };
  for (const s of D.cells) if (g.b[s] && g.b[s] <= 2) g.b[s] = 0; put(on(50, 4), D.WAR); put(on(51, 4), D.ARC); g.tale[6] = 9; put(on(49, 4), D.HOUND); put(on(48, 4), D.HOUND); put(on(48, 3), D.HOUND); put(on(49, 3), D.HOUND);
  pass(g); expect(D.over(g)).toBe(0); expect(D.hounds(g).some((x: any) => D.lit(g, x.s))).toBe(false); expect(D.cells.filter((s: number) => g.b[s] === D.HOUND).length).toBe(D.hounds(g).length);
});

test("going on from a torch always finds both heroes there, with a way to play on", () => {
  const spots = (list: number[]) => D.restarts(list, road, "normal"), here = (list: number[], n: number) => { const g = D.start(road, "normal"); for (const m of list.slice(0, n)) D.play(g, m); return g; };
  expect(spots(roads.normal).length).toBe(6); // the start and every torch that begins a part
  for (const [how, list] of Object.entries(losses) as [string, number[]][]) {
    expect([how, D.over(here(list, list.length))]).toEqual([how, -1]);
    for (const n of [...spots(list), ...spots(roads.normal)]) { const g = here(n <= list.length && spots(list).includes(n) ? list : roads.normal, n); expect([how, n, D.over(g), D.cells.filter((s: number) => g.b[s] && g.b[s] <= 2).length, D.hope(g, 3)]).toEqual([how, n, 0, 2, true]); }
  }
  for (const how of ["first", "second", "third"]) { const list = (losses as any)[how], g = here(list, list.length); expect(D.part(g)).toBe(["first", "second", "third"].indexOf(how) + 1); expect(spots(list)).not.toContain(list.length); } // one takes the torch while a hound takes the other: that's no place to go on from
});

test("the pack only runs from a new torch when both stand in its light", () => {
  const near = (arc: number) => { const g = D.start(road, "normal"); for (const s of D.cells) if (g.b[s] && g.b[s] <= 2) g.b[s] = 0; g.b[on(57, 3)] = D.WAR; g.b[arc] = D.ARC; g.b[on(60, 1)] = D.HOUND; g.pack.set([on(60, 1), 0], g.tale[1]++ * 2); goes(g, on(57, 3), on(56, 3)); return enemies(g).some((x: any) => x[0] === "flee"); };
  expect(near(on(57, 2))).toBe(true); expect(near(on(61, 5))).toBe(false);
});

test("with no way on, that stage is lost, and never while a way is left", () => {
  const at = (war: number, arc: number, burnt: boolean, more?: (g: any) => void) => { const g = D.start(road, "normal"); for (const s of D.cells) if (g.b[s]) g.b[s] = 0; g.b[war] = D.WAR; g.b[arc] = D.ARC; for (const t of D.order().slice(0, 4)) g.tale[9] &= ~(1 << D.TORCHES.indexOf(t)); if (burnt) g.fire[on(42, 2)] = 203; for (const c of [1, 2, 3, 4]) g.fire[on(40, c)] = 200; more?.(g); return g; }; // a wall of brush nobody can walk through, right behind the footbridge
  const lost = (g: any, why: string) => { expect(D.stuck(g)).toBe(why); expect(D.over(g)).toBe(why ? -1 : 0); };
  lost(D.start(road, "normal"), ""); lost(at(on(41, 2), on(41, 3), true), "brush"); lost(at(on(41, 2), on(43, 3), true), "bridge"); lost(at(on(43, 2), on(43, 3), true), "bridge");
  lost(at(on(41, 2), on(41, 3), true, g => { g.tale[6 + D.WAR] = 1; }), ""); // a torch is left
  lost(at(on(41, 2), on(41, 3), true, g => { g.fire[on(40, 1)] = 1; }), ""); lost(at(on(41, 2), on(41, 3), true, g => { g.fire[on(40, 1)] = 241; }), ""); // flames, then glowing ash
  lost(at(on(36, 2), on(36, 1), true, g => { for (const c of [1, 2, 3, 4]) g.fire[on(40, c)] = 0; for (const c of [2, 3, 4, 5, 6]) g.fire[on(34, c)] = 200; }), "brush"); // halfway through
  lost(at(on(29, 2), on(29, 3), true), ""); lost(at(on(29, 2), on(32, 4), true, g => { for (const c of [1, 2, 3, 4, 5]) g.fire[on(31, c)] = 200; }), ""); // the next torch can still be carried back to light it
  lost(at(on(45, 1), on(45, 3), false, g => { g.tale[9] |= 1 << D.TORCHES.indexOf(D.order()[3]); }), ""); // the torch at the footbridge still lies there
});

test("a footbridge burns behind you, and nobody gets over it anymore", () => {
  const g = longRoad((x) => D.moves(x).some((m: number) => D.kindles(x, m) && D.wood(x, D.dec(m).to))), m = D.moves(g).find((x: number) => D.kindles(g, x) && D.wood(g, D.dec(x).to))!, s = D.dec(m).to;
  expect(D.closed(g, true, s)).toBe(false); D.play(g, m); expect(D.burning(g, s)).toBe(true); for (let i = 0; i < 4 && !D.over(g); i++) pass(g); expect(D.wood(g, s)).toBe(false); expect(D.moves(g).some((x: number) => D.dec(x).to === s || D.dec(x).mid === s)).toBe(false);
});

test("the skeletons stay in the grass until it burns, hold their shields in front, and his shield lies in the ashes", () => {
  const g = longRoad((x) => D.men(x).length > 0); expect(D.men(g).length).toBe(5); expect(D.hounds(g).every((x: any) => !x.man)).toBe(true); const shield = D.THINGS[0].s; expect(D.hidden(g, 0)).toBe(true); expect(D.bears(g)).toBe(false);
  const late = longRoad((x) => D.part(x) === 5 && !D.men(x).length); expect(D.men(late).length).toBe(0);
  const after = longRoad((x) => D.part(x) === 5 && !D.men(x).length && !D.hidden(x, 0)); expect(after.fire[shield]).not.toBe(201); expect(D.hidden(after, 0)).toBe(false);
});

test("the Wizard comes only after two rounds in the dark, and until then you can lose", () => {
  const g = longRoad((x) => D.part(x) === 6 && !D.lamp(x, D.WAR) && !D.lamp(x, D.ARC)); expect(D.act(g)).toBeLessThan(2); expect(D.over(g)).toBe(0);
  const lost = D.clone(g), at = heroOn(lost, D.ARC), t = D.near[at].find((x: number) => x >= 0 && !lost.b[x] && !D.closed(lost, false, x))!; lost.b[t] = D.HOUND; lost.pack.set([t, 1], lost.tale[1]++ * 2); pass(lost); expect(D.over(lost)).toBe(-1);
});

test("nothing speaks of the Wizard before he has come once", () => {
  const text = JSON.stringify([road.story.aim, road.story.mission, road.tell, road.menu, road.intro, road.guide, road.who.map((k: string) => ({ ...road.words[k], later: 0, mended: 0 }))]); expect(text).not.toMatch(/wizard/i);
  expect(road.who).not.toContain("wiz");
});

test("whoever runs ahead alone in the dark meets the next hound in front of him", () => {
  const g = D.start(quietRoad({ start: 1, every: 1 })); stand(g, D.ARC, on(18, 3)); stand(g, D.WAR, on(12, 1));
  const came = pass(g).find((x: any) => x[0] === "come")[1]; expect(D.dist[D.DOOR][came]).toBeLessThan(D.dist[D.DOOR][on(12, 1)]);
});

test("a hound creeps closer, crouches, and only then jumps at whoever is still in reach", () => {
  const g = D.start(quietRoad()); stand(g, D.ARC, on(18, 6)); stand(g, D.WAR, on(12, 1)); stand(g, D.HOUND, on(8, 1));
  const hound = () => D.hounds(g)[0], off = () => Math.abs((hound().s / 7 | 0) - 12);
  expect(pass(g).map((x: any) => x[0])).toEqual(["creep"]); expect(off()).toBe(3); expect(hound().low).toBe(false);
  expect(pass(g).map((x: any) => x[0])).toEqual(["creep", "crouch"]); expect(off()).toBe(2); expect(hound().low).toBe(true);
  expect([...D.threats(g)]).toEqual([on(12, 1)]); expect(D.leaps(g, hound().s)).toContain(on(12, 1));
  const stays = D.clone(g); expect(pass(stays).map((x: any) => x[0])).toEqual(["leap"]); expect(D.over(stays)).toBe(-1);
  goes(g, on(12, 1), on(14, 2)); expect(D.threats(g).size).toBe(0); expect(enemies(g)[0][0]).toBe("creep"); expect(D.act(g)).toBe(1);
  const next = D.near[hound().s].find((t: number) => t >= 0 && !g.b[t])!; stand(g, D.WAR, next); goes(g, next, hound().s); expect(D.tale(g).took).toBe(1);
});

test("a hound that's left behind loses you", () => {
  const g = D.start(quietRoad()); stand(g, D.HOUND, on(5, 1)); expect(pass(g)).toEqual([["gone", on(5, 1)]]); expect(D.tale(g).n).toBe(0);
});

test("no hound goes into the light or takes anybody there, it backs away, and the torch burns out on time", () => {
  const g = D.start(quietRoad({ fuel: 3 })); stand(g, D.WAR, on(18, 3)); stand(g, D.ARC, on(16, 4)); goes(g, on(18, 3), on(17, 3)); enemies(g);
  expect(D.lamp(g, D.WAR)).toBe(3); expect(D.torch(g, on(17, 3))).toBe(-1); expect(D.lit(g, on(16, 4))).toBe(true); expect(D.lit(g, on(15, 4))).toBe(false);
  stand(g, D.HOUND, on(15, 3)); g.pack[1] = 1; expect(D.threats(g).size).toBe(0); expect(pass(g).some((x: any) => x[0] === "leap")).toBe(false); expect(D.lamp(g, D.WAR)).toBe(2);
  const back = D.clone(g); goes(back, on(17, 3), on(16, 3)); expect(enemies(back)).toContainEqual(["creep", D.hounds(g)[0].s, expect.any(Number), 1]);
  pass(g); expect(D.lamp(g, D.WAR)).toBe(1); const told = pass(g); expect(told[0]).toEqual(["out", D.WAR]); expect(told.some((x: any) => x[0] === "eyes")).toBe(true); expect(D.dark(g)).toBe(true); expect(D.over(g)).toBe(0);
});

test("whoever carries a torch goes one square like a king, and hands it over instead of moving", () => {
  const g = D.start(quietRoad()); stand(g, D.ARC, on(16, 3)); goes(g, on(18, 2), on(17, 3)); enemies(g);
  const his = () => D.moves(g).map((m: number) => D.dec(m)).filter((m: any) => m.from === on(17, 3));
  for (const m of his()) expect(Math.max(Math.abs((m.to / 7 | 0) - 17), Math.abs(m.to % 7 - 3))).toBe(1);
  expect(his().filter((m: any) => m.kind === D.PASS).map((m: any) => m.to)).toEqual([on(16, 3)]);
  const jumps = () => D.moves(g).some((m: number) => D.dec(m).from === on(16, 3) && D.dec(m).to === on(14, 3)); expect(jumps()).toBe(true);
  goes(g, on(17, 3), on(16, 3)); expect(heroOn(g, D.ARC)).toBe(on(16, 3)); enemies(g);
  expect([D.lamp(g, D.WAR), D.lamp(g, D.ARC)]).toEqual([0, shortRoad.hunt.fuel - 1]); expect(jumps()).toBe(false);
});

test("whoever takes the guard, the Warrior has his shield back, and it stops a hound from the front and stuns it", () => {
  for (const [d, has, holds] of [[0, true, true], [4, true, false], [0, false, false]] as const) {
    const g = D.start(quietRoad()); stand(g, D.ARC, on(18, 6)); stand(g, D.WAR, on(12, 1)); stand(g, D.HOUND, on(11, 1)); g.pack[1] = 1; if (has) g.got = 1; g.face = d;
    const told = pass(g); expect(told.find((x: any) => x[0] === "leap")[3]).toBe(holds ? "blocked" : "took"); if (holds) expect(g.stun[on(11, 1)]).toBe(2);
  }
  const g = D.start(quietRoad()); stand(g, D.WAR, on(16, 1)); stand(g, D.ARC, D.KEEP - 8); expect(D.bears(g)).toBe(false); goes(g, D.KEEP - 8, D.KEEP); expect(D.bears(g)).toBe(true);
});

test("the guard with the shield turns to whoever is nearest, strikes in front of him, and is only open from the side or behind", () => {
  const Q = { ...quietRoad(), map: OPEN.map((l, r) => (r === 8 ? "......K" : r === 10 ? "..TS..." : l)) };
  const put = (war: number, arc: number) => { const g = D.start(Q); stand(g, D.WAR, war); stand(g, D.ARC, arc); return g; };
  const takes = (g: any) => D.moves(g).some((m: number) => D.dec(m).from === heroOn(g, D.WAR) && [D.dec(m).to, D.dec(m).mid].includes(D.KEEP));
  let g = put(on(12, 3), on(15, 5)); expect(D.KEEP).toBe(on(10, 3)); expect(D.keeper(g)).toBe(true); expect(takes(g)).toBe(false); // from the front the shield is in the way
  g = put(on(11, 3), on(15, 5)); g.tale[5 + D.WAR] = 9; expect([...D.threats(g)]).toEqual([on(11, 3)]); expect(pass(g)).toContainEqual(["strike", on(10, 3), on(11, 3), "took"]); expect(D.over(g)).toBe(-1); // torch or not
  g = put(on(10, 5), on(12, 3)); expect(takes(g)).toBe(true); goes(g, on(10, 5), on(10, 3)); expect(D.bears(g)).toBe(true); // from the side, and the shield is his again
  g = put(on(10, 5), on(15, 5)); expect(pass(g)).toContainEqual(["turn", on(10, 3), 2]); expect(takes(g)).toBe(false); // alone, he's the one who gets watched
  g.stun[on(10, 3)] = 2; expect(takes(g)).toBe(false); // stunned, he still holds it in front of him
});

test("once the light has come the jailer walks at you, torch or not, whistles for hounds, and they run when he falls", () => {
  const Q = quietRoad({ jailer: { pace: 1, wake: 0, whistle: 3, pack: 4, calm: 5 } }), after = (war: number, arc: number) => { const g = D.start(Q); g.tale[0] = 2; stand(g, D.WAR, war); stand(g, D.ARC, arc); stand(g, D.WIZ, on(18, 6)); return g; };
  const early = D.start(Q), post = D.KEEP; for (let i = 0; i < 4; i++) pass(early); expect(D.keep(early)).toBe(post); // not before the light
  const g = after(on(16, 3), on(17, 3)); g.tale[5 + D.WAR] = 30; const seen: string[] = []; let was = post;
  for (let i = 0; i < 12 && !D.over(g); i++) {
    const told = pass(g); seen.push(...told.map((x: any) => x[0])); const now = D.keep(g), step = Math.max(Math.abs((now / 7 | 0) - (was / 7 | 0)), Math.abs(now % 7 - was % 7)); expect(step).toBeLessThanOrEqual(1); was = now;
  }
  expect(seen.filter((x) => x === "whistle").length).toBeGreaterThan(1); expect(seen.filter((x) => x === "come").length).toBe(seen.filter((x) => x === "whistle").length);
  expect(seen.at(-1)).toBe("strike"); expect(D.over(g)).toBe(-1); // the Warrior stood still with a burning torch, and he came and struck him
  const z = after(on(15, 1), on(17, 3)); stand(z, D.HOUND, on(13, 6)); stand(z, D.HOUND, on(9, 0)); z.b[post] = 0; z.b[on(14, 3)] = D.SKE; z.tale[13] = 1 + on(14, 3); z.tale[10] = 4;
  expect(D.keep(z)).toBe(on(14, 3)); goes(z, on(15, 1), on(14, 3)); expect(D.bears(z)).toBe(true); expect(D.keep(z)).toBe(-1); // from his side
  expect(enemies(z).find((x: any) => x[0] === "flee")[1].length).toBe(2); expect(D.hounds(z).length).toBe(0); for (let i = 0; i < 4; i++) expect(pass(z).some((x: any) => x[0] === "come")).toBe(false);
});

test("on every level the jailer leaves his square once the Wizard has come", () => {
  for (const level of SHORT_ROADS) { const g = D.start(shortRoad, level); let gone = false; for (const m of shortWon[level]) { D.play(g, m); if (D.keep(g) !== D.KEEP) { expect(D.act(g)).toBe(2); gone = true; break; } } expect(gone).toBe(true); expect(D.FLOOR.hunt.jailer.whistle).toBeGreaterThan(2); }
});

test("after the light the bridge is whole, the Wizard goes last, and nobody may fall", () => {
  const g = D.start(quietRoad()); stand(g, D.ARC, on(18, 6)); stand(g, D.WAR, on(12, 1)); g.tale[9] = 0; g.tale[12] = on(10, 5); g.tale[5 + D.WAR] = 1; pass(g); expect(D.act(g)).toBe(1); pass(g); expect(D.act(g)).toBe(2);
  const z = D.clone(g); z.b.fill(0); z.b[on(1, 2)] = D.WIZ; z.b[on(4, 4)] = D.ARC; z.out = 1 << D.WAR; z.turn = 0;
  expect(D.moves(z).some((m: number) => D.dec(m).from === on(1, 2) && D.dec(m).to === D.DOOR)).toBe(false);
  z.b[on(4, 4)] = 0; z.out |= 1 << D.ARC; D.play(z, D.moves(z).find((m: number) => D.dec(m).to === D.DOOR)); expect(D.over(z)).toBe(1);
  const lost = D.clone(g); lost.b[heroOn(lost, D.ARC)] = 0; expect(D.over(lost)).toBe(-1);
});

test("the Crossbowman shoots down the bridge at the first one in his way, and only the shield stops him", () => {
  for (const [has, torch] of [[true, 0], [true, 5], [false, 0]] as const) {
    const g = D.start(quietRoad()), shield = has && !torch; g.tale[0] = 2; g.tale[5 + D.WAR] = torch; stand(g, D.WIZ, on(6, 6)); stand(g, D.WAR, on(3, 2)); stand(g, D.ARC, on(4, 2)); g.face = 0; if (has) g.got = 1;
    expect(D.lights(g, on(6, 6))).not.toContain(D.DOOR);
    const told = pass(g); expect(told).toContainEqual(["bolt", D.DOOR, on(3, 2), shield ? "blocked" : "took"]); expect(D.over(g)).toBe(shield ? 0 : -1);
  }
});

test("nobody walks on water, and an arrow flies over it", () => {
  const Q = { ...quietRoad(), map: OPEN.map((l: string, r: number) => (r === 14 ? ".~...~." : l)) }, g = D.start(Q);
  expect(D.isOpen(on(14, 5))).toBe(false); stand(g, D.ARC, on(15, 4)); stand(g, D.HOUND, on(13, 6));
  expect(D.moves(g).some((m: number) => D.dec(m).kind === D.SHOOT && D.dec(m).to === on(13, 6))).toBe(true);
});

test("the first steps on the road play out the way they say", () => {
  const g = D.start(road, "first"), hound = () => D.hounds(g)[0]; goes(g, on(10, 2), on(9, 3)); enemies(g); expect(D.lamp(g, D.WAR)).toBe(12); expect(hound().low).toBe(true);
  goes(g, on(9, 3), on(9, 2)); enemies(g); expect(hound()).toMatchObject({ s: on(7, 1), low: false }); goes(g, on(10, 4), on(7, 1)); expect(D.tale(g).took).toBe(1);
});

// ── The Gate: whoever falls gets up again, and every hero pulls a chain ──────
const gate = DUNGEONS.find((d) => d.id === "the-gate")! as any;
const gates = gated as Record<Level, number[]>;
const sq = (r: number, c: number) => r * 9 + c;
/** An empty field with a few soldiers on it who stay where they are. */
const field = (soldiers: [number, number][] = [], rise = {}) => ({
  ...gate, levels: undefined, rise: { ...gate.rise, slips: 0, leash: 0, ...rise },
  map: ["####D####", ...Array.from({ length: 9 }, (_, r) => [..."........."].map((_, c) => (soldiers.some(([a, b]) => a === r + 1 && b === c) ? "g" : r === 8 && c > 2 && c < 6 ? "WAZ"[c - 3] : ".")).join(""))],
});
const PULLED = (...p: number[]) => p.reduce((n, x) => n | (1 << x), 0);
const put = (g: any, p: number, s: number) => { const f = D.cells.find((c: number) => g.b[c] === p); g.b[f] = 0; g.b[s] = p; };
const does = (g: any, from: number, dest: number) => D.play(g, D.moves(g).find((m: number) => D.dec(m).from === from && D.dec(m).to === dest));
const theirs = (g: any) => { const told = D.march(D.clone(g), []); D.play(g, D.moves(g)[0]); return told; };
const rests = (g: any) => { D.play(g, D.moves(g).at(-1)); return theirs(g); };
const heap = (g: any) => D.bones(g).map((b: any) => [b.s, b.n, b.held, b.who]);

test("a game at the gate that was really won is accepted on its own level, and no other", () => {
  for (const l of ["easy", "normal", "hard"] as Level[]) {
    expect(Dungeon.check(gate, gates[l], l)).toBe(true); expect(Dungeon.check(gate, gates[l].slice(0, -1), l)).toBe(false); expect(Dungeon.check(gate, [...gates[l], gates[l][0]], l)).toBe(false);
    expect(gates[l].length).toBeLessThanOrEqual(MOST_MOVES);
  }
  expect(Dungeon.check(gate, gates.normal, "hard")).toBe(false); expect(Dungeon.check(gate, gates.easy, "normal")).toBe(false);
});

test("the soldiers have no luck: the same position always gets the same answer", () => {
  const g = D.start(gate, "normal"); for (let i = 0; i < 12 && !D.over(g); i++) { expect(D.march(D.clone(g), [])).toEqual(D.march(D.clone(g), [])); expect(D.moves(D.play(g, D.moves(g)[i * 7 % 20])).length).toBe(1); theirs(g); }
});

test("bones with 5 on them give you five moves, and he gets up a turn sooner each time", () => {
  const g = D.start(field([[4, 4]])); put(g, D.ARC, sq(6, 6)); does(g, sq(6, 6), sq(4, 4)); theirs(g);
  for (const n of [5, 4, 3, 2, 1]) { expect(heap(g)).toEqual([[sq(4, 4), n, false, 0]]); const told = rests(g); expect(told.some((t: any) => t[0] === "up")).toBe(n === 1); }
  expect(g.b[sq(4, 4)]).toBe(D.SKE); does(g, sq(6, 6), sq(4, 4)); theirs(g); expect(heap(g)[0][1]).toBe(4);
});

test("a hero on the bones stops the number, and it goes on once he leaves", () => {
  const g = D.start(field([[4, 4]])); put(g, D.WAR, sq(5, 4)); does(g, sq(5, 4), sq(4, 4)); theirs(g); for (let i = 0; i < 8; i++) rests(g);
  expect(heap(g)).toEqual([[sq(4, 4), 5, true, 0]]); does(g, sq(4, 4), sq(6, 4)); theirs(g); expect(heap(g)).toEqual([[sq(4, 4), 5, false, 0]]); rests(g); expect(heap(g)[0][1]).toBe(4);
});

test("a hero who falls with the chain pulled gets up as one of them, unless a friend stands there", () => {
  for (const p of [D.WAR, D.ARC, D.WIZ]) for (const held of [false, true]) {
    const g = D.start(field([[4, 4]])); g.tale[0] = PULLED(p); g.face = 4; put(g, p, sq(5, 5)); expect(D.threats(g).has(sq(5, 5))).toBe(true);
    expect(rests(g)).toContainEqual(["take", sq(4, 4), sq(5, 5), p]); expect(D.over(g)).toBe(0); expect(D.bones(g).find((b: any) => b.who)).toMatchObject({ n: 5, who: p });
    const friend = p === D.WAR ? D.ARC : D.WAR; g.b[sq(5, 5)] = 0; g.host[0] = sq(1, 0); g.b[sq(1, 0)] = D.SKE; if (held) put(g, friend, sq(5, 5)); for (let i = 0; i < 5; i++) rests(g);
    expect(D.was(g, sq(5, 5))).toBe(held ? 0 : p); expect(g.b[sq(5, 5)]).toBe(held ? friend : D.SKE);
  }
});

test("the Warrior's shield stops a strike from the front, and it's over when a hero falls before pulling", () => {
  for (const [face, safe] of [[0, true], [1, true], [4, false]] as const) { const g = D.start(field([[4, 4]])); put(g, D.WAR, sq(5, 3)); g.face = face; expect(D.threats(g).size).toBe(safe ? 0 : 1); }
  for (const p of [D.WAR, D.ARC, D.WIZ]) { const g = D.start(field([[4, 4]])); g.tale[0] = PULLED(...[D.WAR, D.ARC, D.WIZ].filter((x) => x !== p)); g.face = 4; put(g, p, sq(5, 3)); rests(g); expect(D.over(g)).toBe(-1); }
});

test("each hero pulls one chain, it stays pulled, and the third one opens the gate", () => {
  const g = D.start(field()); put(g, D.ARC, sq(1, 3)); expect(D.isOpen(D.DOOR)).toBe(true); expect(D.moves(g).some((m: number) => D.dec(m).to === D.DOOR)).toBe(false);
  expect(rests(g)).toEqual([["pull", sq(1, 3), D.ARC, 0]]); expect(rests(g)).toEqual([]); does(g, sq(1, 3), sq(2, 3)); expect(theirs(g)).toEqual([]); expect([D.held(g), D.pulled(g, D.ARC), D.pulled(g, D.WAR), D.over(g)]).toEqual([1, true, false, 0]);
  put(g, D.WAR, sq(1, 4)); rests(g); expect([D.held(g), D.over(g)]).toEqual([2, 0]); g.b[sq(2, 3)] = 0; expect(D.over(g)).toBe(0); put(g, D.WIZ, sq(1, 5)); expect(rests(g)).toContainEqual(["pull", sq(1, 5), D.WIZ, 2]); expect(D.over(g)).toBe(1);
});

test("any hero can pull any chain: the one above, or the nearest that still hangs", () => {
  for (const [a, b, c] of [[D.WAR, D.ARC, D.WIZ], [D.WIZ, D.WAR, D.ARC], [D.ARC, D.WIZ, D.WAR]]) for (const [col, want] of [[3, [0, 1, 2]], [4, [1, 0, 2]], [5, [2, 1, 0]]] as const) {
    const g = D.start(field()); for (const p of [a, b, c]) { expect(D.chain(g, p)).toBe(-1); put(g, p, sq(1, col)); rests(g); g.b[sq(1, col)] = 0; }
    expect([a, b, c].map((p) => D.chain(g, p))).toEqual([...want]); expect(D.over(g)).toBe(1);
  }
});

test("a hero who is taken in front of the gate hasn't pulled", () => {
  const g = D.start(field([[2, 4]])); put(g, D.ARC, sq(1, 3)); const told = rests(g); expect(told.at(-1)).toEqual(["take", sq(2, 4), sq(1, 3), D.ARC]); expect([D.held(g), D.over(g)]).toEqual([0, -1]);
});

test("on Hard two different soldiers move, and the burst stops them but not the bones", () => {
  const g = D.start(gate, "hard"), told = rests(g).filter((t: any) => t[0] === "step"); expect(told.length).toBe(2); expect(told[1][1]).not.toBe(told[0][2]);
  const h = D.start(field([[7, 5], [7, 1]])); put(h, D.WIZ, sq(7, 3)); put(h, D.ARC, sq(9, 7)); does(h, sq(9, 7), sq(7, 5)); theirs(h); D.play(h, D.burst(h, sq(7, 3))); expect(h.stun[sq(7, 1)]).toBe(2); theirs(h); expect(h.stun[sq(7, 1)]).toBe(1); expect(heap(h)[0][1]).toBe(4); expect(h.rest[D.WIZ]).toBe(10);
});

test("the first steps at the gate play out the way they say", () => {
  const g = D.start(gate, "first"); does(g, sq(5, 2), sq(4, 2)); theirs(g); expect(heap(g)).toEqual([[sq(4, 2), 5, true, 0]]);
  does(g, sq(3, 4), sq(1, 6)); theirs(g); expect(heap(g).filter((b: any) => !b[2])).toEqual([[sq(1, 6), 5, false, 0]]); does(g, sq(3, 4), sq(1, 4)); theirs(g); expect([D.held(g), D.pulled(g, D.ARC)]).toEqual([1, true]);
});

test("the gate's story names nobody the heroes haven't met, and leaves what they find out there to its cards", () => {
  expect(JSON.stringify([gate.story, gate.words, gate.guide])).not.toMatch(/king's (own )?(men|son)|dark wizard/i);
  expect(JSON.stringify([gate.story, gate.words, gate.guide, gate.intro])).not.toMatch(/(his|her|their|own) chain|pull (yours|theirs)|one for (each|your)/i);
  expect(JSON.stringify([gate.story, gate.words, gate.guide, gate.intro, gate.menu, gate.tell])).not.toMatch(/lich|necromancer|—|–/i);
});

test("The Escape's first steps are five, and what comes by itself has no words of its own", () => {
  const own = escape.intro.filter((s: any) => !s.more);
  expect(own.length).toBe(5);
  expect(own.every((s: any) => s.say && s.say.length <= 70)).toBe(true);
  expect(escape.intro.every((s: any, i: number) => !s.more || (i > 0 && !s.say))).toBe(true);
  // What the last step lights up is all there on the board.
  for (const on of escape.intro.at(-1).on) expect(on === "door" || escape.things.some((t: any) => t.is === on)).toBe(true);
  expect(escape.guide.some((l: string) => l.includes("can't attack without your sword"))).toBe(true);
  expect(escape.guide.some((l: string) => l.includes("tapping him shows the whole round"))).toBe(true);
});

test("a device knows what was won on it, for when the account can't be reached", () => {
  expect(badgesHere()).toEqual([]);
  rememberWon("the-escape", "normal");
  rememberWon("the-escape", "easy");
  rememberWon("the-escape", "easy");
  expect(badgesHere()).toEqual(["the-escape-easy", "the-escape-normal"]);
  // Wins from before the levels were written down still count for the story.
  kept.set("pc:won:the-gate", "1");
  expect(badgesHere()).toEqual(["the-escape-easy", "the-escape-normal"]);
  expect(taleTold(QUESTS.find((q) => q.id === "dungeon-raid")!, [])).toBe(true);
});

test("a win leads on with the story, and nothing on the win screen leads away from the game", () => {
  const game = readFileSync("src/quests/frame/game.js", "utf8"), scenes = readFileSync("src/quests/frame/scenes.js", "utf8");
  expect(game).not.toContain("See my page");
  // Without an account the prize still needs one.
  expect(game).toContain('data-do="badge">Sign in or join');
  expect(scenes).toContain("data-on>");
});

test("a torch can be stood in the ground: it burns down there, keeps nobody away, lights her arrow, and can be taken up again", () => {
  const g = D.start(road, "normal"); for (const s of D.cells) if (g.b[s]) g.b[s] = 0; g.tale[1] = 0; g.tale[15] = 3; g.b[on(41, 4)] = D.WAR; g.b[on(41, 3)] = D.ARC; g.tale[5 + D.ARC] = 6; for (const t of D.order().slice(0, 4)) g.tale[9] &= ~(1 << D.TORCHES.indexOf(t));
  const plant = (x: any) => D.moves(x).find((m: number) => D.dec(m).kind === D.PLANT), down = plant(g); expect(down).toBeDefined(); expect(down).toBeGreaterThanOrEqual(0); expect(D.lit(g, on(41, 4))).toBe(true); expect(D.moves(g).some((m: number) => D.dec(m).kind === D.SHOOT)).toBe(false);
  const foe = () => D.play(g, D.moves(g)[0]); D.play(g, down); foe(); expect(D.stood(g)).toBe(on(41, 3)); expect(D.stays(g)).toBe(5); expect(D.lamp(g, D.ARC)).toBe(0); expect(D.lit(g, on(41, 4))).toBe(false);
  expect(D.moves(g).some((m: number) => D.dec(m).kind === D.SHOOT && D.dec(m).from === on(41, 3))).toBe(true); const up = D.clone(g); D.play(up, plant(up)); expect(D.lamp(up, D.ARC)).toBe(5); expect(D.stood(up)).toBe(-1);
  goes(g, on(41, 4), on(40, 4)); foe(); goes(g, on(41, 3), on(41, 2)); foe(); goes(g, on(41, 2), on(41, 3)); expect(D.lamp(g, D.ARC)).toBe(3); // walking back onto it takes it too
  foe(); D.play(g, plant(g)); foe(); for (let i = 0; i < 8 && !D.over(g); i++) pass(g); expect(D.stood(g)).toBe(-1);
});

test("nobody carries a torch into brush, and everybody goes through it a square at a time", () => {
  const g = D.start(road, "normal"); for (const s of D.cells) if (g.b[s]) g.b[s] = 0; g.tale[1] = 0; g.b[on(41, 3)] = D.WAR; g.b[on(41, 2)] = D.ARC; const brush = (x: any) => D.moves(x).map(D.dec).filter((m: any) => m.kind === D.MOVE && x.fire[m.to] === 201);
  expect(brush(g).length).toBeGreaterThan(0); expect(brush(g).every((m: any) => m.mid < 0 && Math.abs(m.to - m.from) < 9)).toBe(true); g.tale[5 + D.WAR] = 5; expect(brush(g).some((m: any) => m.from === on(41, 3))).toBe(false); expect(brush(g).some((m: any) => m.from === on(41, 2))).toBe(true);
  g.b[on(41, 2)] = 0; g.b[on(40, 2)] = D.ARC; expect(D.moves(g).map(D.dec).some((m: any) => m.kind === D.PASS && m.to === on(40, 2))).toBe(false); // nor hands it to somebody who stands in there
});

test("the word is hounds, everywhere on The Road", () => { expect(JSON.stringify(road)).not.toMatch(/wol(f|ves)/i); });

test("guards who stand in each other's way pass each other, so nobody waits in The Escape for good", () => {
  // The Warrior's moves only. On his 43rd turn two guards on their way back used to block each other forever, with him behind them.
  const g = D.start(escape, "normal");
  for (const m of dead.escape) {
    expect(D.moves(g)).toContain(m);
    D.play(g, m); D.play(g, D.moves(g)[0]);
    expect(D.over(g)).toBe(0);
  }
  const at = () => D.GUARDS.map((_: unknown, i: number) => g.men[i * 6]);
  const before = at(), left = new Set<number>();
  for (let i = 0; i < 12; i++) {
    D.play(g, D.moves(g).find((m: number) => D.dec(m).kind === D.WAIT) ?? D.moves(g).at(-1)!);
    D.play(g, D.moves(g)[0]);
    // Every guard still stands on a square of his own.
    expect(new Set(at().filter((s: number) => s >= 0)).size).toBe(at().filter((s: number) => s >= 0).length);
    D.GUARDS.forEach((w: { p: number }, k: number) => { if (at()[k] >= 0) expect(g.b[at()[k]]).toBe(w.p); if (at()[k] !== before[k]) left.add(k); });
  }
  expect(left.has(2) && left.has(3)).toBe(true);
});

test("a raid with only the Wizard left and the chest on the other color is lost", () => {
  const g = D.start(raid, "easy");
  dead.raid.forEach((m, i) => {
    expect(D.over(g)).toBe(0);
    expect(D.moves(g)).toContain(m);
    D.play(g, m);
    if (i < dead.raid.length - 1) expect(D.outOfReach(g)).toBe(false);
  });
  expect(D.outOfReach(g)).toBe(true);
  expect(D.over(g)).toBe(-1);
  // On his own color he can still reach it, and while an enemy can carry it, it can still move.
  const wiz = D.cells.find((s: number) => g.b[s] === D.WIZ);
  const near = D.clone(g); near.chest = D.cells.find((s: number) => s !== wiz && s !== D.HOME && !near.b[s] && D.dist[wiz][s] < 99 && [0, 2, 4, 6].every((d) => D.near[g.chest][d] !== s) && ((s / D.WIDE | 0) + s % D.WIDE) % 2 === ((wiz / D.WIDE | 0) + wiz % D.WIDE) % 2);
  expect(D.over(near)).toBe(0);
  const helped = D.clone(g); helped.b[D.cells.find((s: number) => !helped.b[s])] = D.SKE;
  expect(D.over(helped)).toBe(0);
});

test("The Escape, The Gate and Dungeon Raid have one hint each", () => {
  for (const id of ["the-escape", "the-gate", "dungeon-raid"]) expect((DUNGEONS.find((d) => d.id === id) as { hint?: string }).hint).toBeTruthy();
});

test("she's the Princess wherever the story is told, and stays the Archer in Dungeon Raid without it", () => {
  const game = readFileSync("src/quests/frame/game.js", "utf8"), words = readFileSync("src/quests/frame/words.js", "utf8"), bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const id of ["the-escape", "the-road", "the-gate"]) {
    const q = DUNGEONS.find((d) => d.id === id) as any;
    expect(q.words.arc.name).toBe("Princess");
    expect(`${JSON.stringify(q)} ${QUESTS.find((x) => x.id === id)!.line}`).not.toMatch(/archer/i);
  }
  expect(bare(game)).not.toMatch(/archer/i);
  const raid = DUNGEONS.find((d) => d.id === "dungeon-raid") as any;
  expect(raid.told.words.arc.name).toBe("Princess");
  expect(JSON.stringify(raid.told)).not.toMatch(/archer/i);
  expect(game).toContain("Object.assign(WORDS, QUEST.words, HOST.tale && QUEST.told?.words)");
  expect(raid.words?.arc).toBeUndefined();
  expect(words).toContain('arc: { name: "Archer"');
});

// The page runs all these files as one script, so the second of two functions with one name silently replaces the first.
// That happened: dragging took the name of what moves the view, and The Road opened at the top, without its heroes.
test("no two functions of the quest's page share a name", () => {
  const files = ["pause", "engine", "dungeons", "words", "land", "tales", "tale", "scenes", "game"];
  const names = files.flatMap((f) => [...readFileSync(`src/quests/frame/${f}.js`, "utf8").matchAll(/^(?:export )?(?:.*?; )?(?:async )?function (\w+)/gm)].map((m) => m[1]));
  expect(names).toContain("follow");
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});
