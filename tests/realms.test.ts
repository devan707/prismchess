import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { BUILTIN_GAMES } from "@/game/library";
import { oursOf } from "@/lib/ours";
import { builtinPost, pageOf } from "@/lib/post";
import { QUESTS } from "@/quests/quests";
import { COLS, isOpen, lightOf, mapOf, cardsInOrder, questsIn, REALMS, waitsFor, closedBy, type Chapter } from "@/quests/realms";

const picture = { src: "x", wide: 4, tall: 1, foot: 0.96 };
const ids = QUESTS.map((q) => q.id);
/** A made-up story as long as wanted, going round the quests there are. */
const story = (n: number, open: number[] = [], cols: (number | undefined)[] = []): Chapter[] =>
  Array.from({ length: n }, (_, i) => [...(open.includes(i) ? [{ open: true } as const] : []), { quest: ids[i % ids.length], picture, col: cols[i] }]).flat().concat(open.includes(n) ? [{ open: true }] : []) as Chapter[];

test("every realm has its quests, its own page and a picture to share", () => {
  for (const r of REALMS) {
    expect(questsIn(r).length).toBeGreaterThan(0);
    expect(existsSync(`public${r.share}`)).toBe(true);
    expect(r.cover && r.country).toBeTruthy();
  }
  // Nothing names a chapter that isn't in the game yet.
  expect(questsIn(REALMS[0]).every((q) => ids.includes(q.id))).toBe(true);
});

test("a map grows with its list, and nothing leaves the country", () => {
  let last = 0;
  for (let n = 1; n <= 9; n++) {
    const m = mapOf({ story: story(n) });
    expect(m.stops.length).toBe(n);
    expect(m.legs.length).toBe(n - 1);
    expect(m.rows).toBeGreaterThan(last);
    last = m.rows;
    for (const [c, r] of m.legs.flat()) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThan(COLS); expect(r).toBeLessThan(m.rows); }
  }
});

test("the path is a king's walk from door to door, wherever the quests stand", () => {
  for (let a = 0; a < COLS; a++) for (let b = 0; b < COLS; b++) for (const open of [[], [1]]) {
    const { stops, legs } = mapOf({ story: story(2, open, [a, b]) });
    const walk = [[stops[0].col, stops[0].row], ...legs[0], [stops[1].col, stops[1].row]];
    for (let i = 1; i < walk.length; i++) {
      const across = Math.abs(walk[i][0] - walk[i - 1][0]), up = walk[i][1] - walk[i - 1][1];
      expect(Math.max(across, Math.abs(up))).toBe(1);
      expect(up).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(walk.map(String)).size).toBe(walk.length);
  }
});

test("fog lies where the story is open, between the quests and never over a door", () => {
  const m = mapOf({ story: story(3, [2]) });
  expect(m.fog.length).toBe(1);
  expect(m.fog[0].from).toBeGreaterThan(m.stops[1].row);
  expect(m.fog[0].to).toBeLessThan(m.stops[2].row);
  expect(mapOf({ story: story(2, [2]) }).fog[0].from).toBeGreaterThan(mapOf({ story: story(2, [2]) }).stops[1].row);
  expect(mapOf({ story: story(3) }).fog).toEqual([]);
});

test("a quest that isn't in the game yet is left out, and the rest closes up", () => {
  const with_ = [...story(1), { quest: "not-yet", picture }, { open: true as const }, ...story(1)];
  expect(mapOf({ story: with_ }).stops.length).toBe(2);
  expect(mapOf({ story: with_ })).toEqual(mapOf({ story: [...story(1), { open: true }, ...story(1)] }));
});

test("the prism fills with every quest won, and never all the way while there's more to come", () => {
  const closed = { story: story(1) }, open = { story: story(1, [1]) };
  expect([lightOf(closed, []), lightOf(closed, [ids[0]])]).toEqual([0, 1]);
  expect(isOpen(open)).toBe(true);
  expect(lightOf(open, [ids[0]])).toBe(0.5);
  expect(lightOf(open, ["someone-else"])).toBe(0);
});

test("quests open one by one, on a win in the one before, and a free one is open to all", () => {
  const [a] = ids, b = ids[1] ?? "b";
  const q = (quest: string, free?: true) => ({ quest, picture, free }) as Chapter;
  if (ids[1]) {
    const inOrder = { story: [q(a), { open: true } as const, q(b)] };
    expect(waitsFor(inOrder, a, [])).toBeUndefined();
    expect(waitsFor(inOrder, b, [])?.id).toBe(a);
    expect(waitsFor(inOrder, b, [a])).toBeUndefined();
    // What somebody won or began while it was free stays theirs.
    expect(waitsFor(inOrder, b, [b])).toBeUndefined();
    expect(waitsFor(inOrder, b, [], [b])).toBeUndefined();
    expect(waitsFor({ story: [q(a), q(b, true)] }, b, [])).toBeUndefined();
    // A free one doesn't hold up the next.
    expect(waitsFor({ story: [q(a, true), q(b)] }, b, [])).toBeUndefined();
  }
  // One that isn't in the game yet can't hold anything up.
  expect(waitsFor({ story: [q("not-yet"), q(a)] }, a, [])).toBeUndefined();
});

test("Dungeon Raid stays open to everyone", () => {
  expect(closedBy("dungeon-raid", [])).toBeUndefined();
});

test("every realm and every quest has one card, a realm right before its first quest", () => {
  const ids = cardsInOrder().map((c) => c.id);
  expect([...ids].sort()).toEqual([...REALMS, ...QUESTS].map((x) => x.id).sort());
  for (const r of REALMS) expect(ids[ids.indexOf(r.id) + 1]).toBe(questsIn(r)[0].id);
});

test("a realm can be liked and talked about like a quest, and leads to its map", () => {
  const dir = "supabase/migrations";
  const sql = readdirSync(dir).map((f) => readFileSync(`${dir}/${f}`, "utf8")).filter((s) => s.includes("INSERT INTO public.builtin_games")).join("\n");
  for (const r of REALMS) {
    expect(sql).toContain(`('${r.id}')`);
    expect(oursOf(r.id)).toEqual({ id: r.id, name: r.name, description: r.line });
    expect(pageOf(builtinPost(r))).toBe(`/realms/${r.id}`);
    expect([...BUILTIN_GAMES, ...QUESTS].some((g) => g.id === r.id)).toBe(false); // one id, one thing
  }
});
