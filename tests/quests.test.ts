import { beforeEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DUNGEONS } from "../src/quests/frame/dungeons.js";
import { Dungeon } from "../src/quests/frame/engine.js";
import escaped from "./fixtures/won-escapes.json";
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
  const sql = readdirSync("supabase/migrations").map((f) => readFileSync(`supabase/migrations/${f}`, "utf8")).join("\n");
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
    expect(["hero", "enemy", "chest", "door", "sword", "key", "cell", "light", "go", "rest"]).toContain(s.on);
    for (const line of [s.say, s.then ?? ""]) { expect(line.length).toBeLessThan(44); expect(line).not.toMatch(/dragon/i); }
  }
  const game = readFileSync("src/quests/frame/game.js", "utf8");
  for (const on of ["hero", "enemy", "chest", "door", "sword", "key", "cell", "light"]) expect(game).toContain(`${on}: s =>`);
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

test("the pacing Crossbowman is on Medium and Hard, and Easy keeps the one who stands watch", () => {
  const beams = (level: string) => (D.start(escape, level), D.GUARDS.filter((w: any) => w.p === D.BOW).map((w: any) => !!w.beam));
  expect(THREE.map(beams)).toEqual([[false], [true], [true, true]]);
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
