import { expect, test } from "bun:test";
import { grow, pick, tagsOf, takeTurns, type Entry, type Slot, type Tag } from "@/lib/home-feed";

const NOW = Date.parse("2027-01-01T12:00:00Z");
const game = (id: string, tags: Tag[] = [], created_at: string | null = null) =>
  ({ kind: "game", id, game: { id, post: { kind: "game", id, slug: id, name: id }, description: "", rows: 8, cols: 8, author: null, created_at, tags } }) as Entry;

test("a label is only there when it's true", () => {
  const lists = { week: null, popular: ["b"], featured: ["c"] };
  expect(tagsOf({ id: "a", created_at: "2026-12-30T00:00:00Z" }, lists, NOW)).toEqual(["New"]);
  expect(tagsOf({ id: "a", created_at: "2026-11-01T00:00:00Z" }, lists, NOW)).toEqual([]);
  expect(tagsOf({ id: "b", created_at: "2026-11-01T00:00:00Z" }, lists, NOW)).toEqual(["Popular"]);
  expect(tagsOf({ id: "c", created_at: "2026-11-01T00:00:00Z" }, lists, NOW)).toEqual(["Signature"]);
});

test("the lists take turns, and no game comes twice", () => {
  const ids = (s: string) => [...s].map((id) => ({ id }));
  expect(takeTurns(ids("abc"), ids("bd"), ids("xyz")).map((x) => x.id).join("")).toBe("abxdycz");
});

const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const post = (id: string, days: number, featured = false) => ({ kind: "topic", id, topic: { at: ago(days), featured, replies: 0, like_count: 0, author: null } }) as unknown as Entry;
const ids = (slots: Slot[]) => slots.map((s) => s.id);
const many = [
  ...Array.from({ length: 12 }, (_, i) => game(`old${i}`, [], ago(90))),
  game("fresh", ["New"], ago(0)), game("hit", ["Popular"], ago(90)), game("ours", ["Signature"]),
  ...Array.from({ length: 6 }, (_, i) => post(`post${i}`, 30)), { kind: "chest", id: "chest" } as Entry, { kind: "dark-prism", id: "dark-prism" } as Entry,
];

test("the featured game leads, then new and popular games come before older ones", () => {
  for (const seed of [1, 2, 3, 99]) {
    const order = ids(grow([], many, 30, { now: NOW, seed, lead: "ours" }));
    expect(order[0]).toBe("ours");
    const firstOld = order.findIndex((id) => id.startsWith("old"));
    expect(order.indexOf("fresh")).toBeLessThan(firstOld);
    expect(order.indexOf("hit")).toBeLessThan(firstOld);
  }
});

test("everything comes once before anything comes again, and then it never ends", () => {
  const once = grow([], many, 500, { now: NOW });
  expect(ids(once).sort()).toEqual(many.map((e) => e.id).sort());
  const on = grow(once, many, 400, { now: NOW, repeat: true });
  expect(on).toHaveLength(many.length + 400);
  expect(on.slice(0, once.length)).toEqual(once);
  expect(new Set(on.map((s) => s.key)).size).toBe(on.length);
  // Never the same thing within a few cards.
  on.forEach((s, i) => expect(ids(on.slice(Math.max(0, i - 10), i))).not.toContain(s.id));
  const times = (id: string) => ids(on).filter((x) => x === id).length;
  expect(times("fresh")).toBeGreaterThan(1.5 * times("old0"));
  expect(times("hit")).toBeGreaterThan(times("old0"));
});

test("what somebody saw this week waits behind what they didn't", () => {
  const two = [game("a", [], ago(1)), game("b", [], ago(1))];
  expect(ids(grow([], two, 2, { now: NOW, seen: { a: [2, NOW - 3_600_000] } }))).toEqual(["b", "a"]);
  expect(ids(grow([], two, 2, { now: NOW, seen: { b: [2, NOW - 3_600_000] } }))).toEqual(["a", "b"]);
});

test("a game from another site that we featured comes before other posts", () => {
  const posts = [post("plain", 30), post("outside", 30, true)];
  for (const seed of [1, 2, 3]) expect(ids(grow([], posts, 1, { now: NOW, seed }))).toEqual(["outside"]);
});

test("posts don't pile up while there are games, and one game or none doesn't break it", () => {
  const order = grow([], many, 15, { now: NOW }).map((s) => /^(post|chest|dark)/.test(s.id));
  order.forEach((p, i) => expect(p && order[i + 1]).toBeFalsy());
  expect(ids(grow([], [game("only")], 3, { repeat: true }))).toEqual(["only", "only", "only"]);
  expect(grow([], [], 3, { repeat: true })).toEqual([]);
});

test("a filter shows only its own, and the search looks inside it", () => {
  const all = [game("Old", ["Signature"]), game("Hit", ["Popular"]), game("Both", ["Popular", "Signature"]), { kind: "chest", id: "chest" } as Entry];
  expect(pick(all, "popular", "").map((x) => x.id)).toEqual(["Hit", "Both"]);
  expect(pick(all, "signature", "bo").map((x) => x.id)).toEqual(["Both"]);
  expect(pick(all, undefined, "")).toHaveLength(4);
});
