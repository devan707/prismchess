import { expect, test } from "bun:test";
import { asOne, grow, invitesFor, keenness, learn, pick, RHYTHM, tagsOf, takeTurns, type Entry, type Slot, type Tag } from "@/lib/home-feed";

const NOW = Date.parse("2027-01-01T12:00:00Z");
const game = (id: string, tags: Tag[] = [], created_at: string | null = null, by?: string) =>
  ({ kind: "game", id, game: { id, post: { kind: "game", id, slug: id, name: id }, description: "", rows: 8, cols: 8, author: by ? { username: by } : null, created_at, tags } }) as Entry;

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
const post = (id: string, days: number, o: { featured?: boolean; stage?: string; twin?: string; by?: string } = {}) =>
  ({ kind: "topic", id, topic: { at: ago(days), featured: !!o.featured, replies: 0, like_count: 0, author: { username: o.by ?? id }, showcase: { stage: o.stage ?? null }, twin: o.twin ?? null, in_all: true } }) as unknown as Entry;
const piece = (id: string, days = 20, by = id) => ({ kind: "pieces", id, at: ago(days), pieces: [{ id: id.slice(2), play_count: 0, like_count: 0, comment_count: 0, author: { username: by } }] }) as unknown as Entry;
const ids = (slots: Slot[]) => slots.map((s) => s.id);
const of = (n: number, make: (i: number) => Entry) => Array.from({ length: n }, (_, i) => make(i));
const OURS = ["chest", "dark-prism", "talk", "show"];
const many = [
  ...of(20, (i) => game(`old${i}`, [], ago(90), `m${i}`)), ...of(20, (i) => game(`sig${i}`, ["Signature"])),
  game("fresh", ["New"], ago(0), "new"), game("hit", ["Popular"], ago(90), "star"),
  ...of(12, (i) => piece(`p:${i}`)), ...of(12, (i) => post(`post${i}`, 30)), ...of(5, (i) => post(`out${i}`, 30, { stage: "elsewhere" })),
  ...OURS.map((kind) => ({ kind, id: kind }) as Entry),
];
const byId = new Map(many.map((e) => [e.id, e]));
const kindOf = (id: string) => (OURS.includes(id) ? "ours" : /^(post|out|p:)/.exec(id)?.[1] ?? "game");
const SEEDS = [1, 2, 3, 99];

test("every ten cards: four games, two pieces, two posts, one from elsewhere and one from us", () => {
  for (const seed of SEEDS) {
    const kinds = ids(grow([], many, 40, { now: NOW, seed, lead: "hit" })).map(kindOf);
    for (let i = 0; i < 40; i += 10) expect(kinds.slice(i, i + 10)).toEqual(["game", "p:", "post", "game", "out", "game", "ours", "p:", "post", "game"]);
  }
  expect(RHYTHM.slice(0, 3)).toContain("forum");
});

test("something to play always stands between two things to read, and no maker comes twice within four cards", () => {
  for (const seed of SEEDS) {
    const all = grow([], many, 120, { now: NOW, seed, repeat: true }).map((s) => byId.get(s.id)!);
    all.forEach((e, i) => expect(e.kind === "topic" && all[i + 1]?.kind === "topic").toBe(false));
    const maker = (e: Entry) => (e.kind === "game" ? e.game.author?.username : e.kind === "pieces" ? e.pieces[0]!.author?.username : e.kind === "topic" ? e.topic.author?.username : undefined);
    all.slice(0, 60).forEach((e, i) => { const m = maker(e); if (m) expect(all.slice(i + 1, i + 4).map(maker)).not.toContain(m); });
  }
});

test("at least half of the games are by players", () => {
  for (const seed of SEEDS) {
    const games = ids(grow([], many, 50, { now: NOW, seed })).filter((id) => kindOf(id) === "game");
    expect(games.filter((id) => !id.startsWith("sig")).length * 2).toBeGreaterThanOrEqual(games.length);
  }
});

test("the lead comes first, news they missed second, and a new and a popular game soon", () => {
  const pool = [...many, { kind: "news", id: "news:1", news: { published_at: ago(1) } } as unknown as Entry];
  for (const seed of SEEDS) {
    const order = ids(grow([], pool, 30, { now: NOW, seed, lead: "sig3", second: "news:1" }));
    expect(order.slice(0, 2)).toEqual(["sig3", "news:1"]);
    expect(order.slice(0, 12)).toContain("fresh");
    expect(order.slice(0, 12)).toContain("hit");
  }
});

test("old news and our other cards take turns", () => {
  const pool = [...many, ...of(4, (i) => ({ kind: "news", id: `news:${i}`, news: { published_at: ago(i) } }) as unknown as Entry)];
  for (const seed of SEEDS) {
    const from = ids(grow([], pool, 50, { now: NOW, seed })).filter((id) => OURS.includes(id) || id.startsWith("news:")).map((id) => id.startsWith("news:"));
    from.forEach((news, i) => expect(news && from[i + 1]).toBeFalsy());
  }
});

test("placed cards never move, and everything new comes before anything comes again", () => {
  const ten = grow([], many, 10, { now: NOW });
  const on = grow(ten, many, 400, { now: NOW, repeat: true });
  expect(on.slice(0, 10)).toEqual(ten);
  expect(new Set(on.map((s) => s.key)).size).toBe(410);
  const firstAgain = on.findIndex((s) => s.again);
  for (const kind of ["game", "p:", "post"]) expect(new Set(ids(on.slice(0, firstAgain)).filter((id) => kindOf(id) === kind)).size).toBe(many.filter((e) => kindOf(e.id) === kind).length);
  // Nothing comes back within a few cards, and ours not within 30.
  on.forEach((s, i) => expect(ids(on.slice(Math.max(0, i - (kindOf(s.id) === "ours" ? 30 : 10)), i))).not.toContain(s.id));
});

test("what they saw this week waits, and comes back sooner when they did something with it", () => {
  const two = [game("a", [], ago(1)), game("b", [], ago(1))], seen = (days: number, did = 0): [number, number, number] => [2, NOW - days * 86_400_000, did];
  for (const seed of SEEDS) {
    expect(ids(grow([], two, 2, { now: NOW, seed, seen: { a: seen(4) } }))).toEqual(["b", "a"]);
    expect(ids(grow([], two, 2, { now: NOW, seed, seen: { a: seen(4), b: seen(4, 1) } }))).toEqual(["b", "a"]);
  }
});

test("another visit has another order", () => {
  expect(new Set(SEEDS.map((seed) => ids(grow([], many, 20, { now: NOW, seed })).join())).size).toBe(SEEDS.length);
});

test("what people stop for and use goes up, what they pass by goes down, and a few looks say little", () => {
  expect(keenness([0, 0, 0])).toBe(0);
  expect(keenness([100, 1500, 40])).toBeGreaterThan(1);
  expect(keenness([100, 100, 0])).toBeLessThan(-0.3);
  expect(Math.abs(keenness([1, 60, 1]))).toBeLessThan(0.6);
  const same = of(8, (i) => game(`g${i}`, [], ago(40), `m${i}`));
  const first = (o: object) => SEEDS.filter((seed) => ids(grow([], same, 1, { now: NOW, seed, ...o }))[0] === "g5").length;
  expect(first({ worth: { g5: 2 } })).toBe(SEEDS.length);
});

test("it learns what somebody likes from what they stop at and do", () => {
  let taste = {};
  for (let i = 0; i < 5; i++) taste = learn(taste, game("x", ["Signature"], null), 20, true);
  for (let i = 0; i < 20; i++) taste = learn(taste, game("y", [], ago(50), "dull"), 0.5, false);
  expect(taste).toMatchObject({ "tag:Signature": expect.any(Number) });
  const two = [game("liked", ["Signature"], ago(90), "someone"), game("passed", [], ago(90), "dull")];
  // Chance still has a say, so it's more often, not always.
  const wins = of(40, (i) => grow([], two, 1, { now: NOW, seed: i * 7919, taste })[0]! as never).filter((s) => (s as unknown as Slot).id === "liked").length;
  expect(wins).toBeGreaterThan(32);
});

test("invitations include returning makers, prefer untried features, and respect Not now", () => {
  const nobody = { pieces: 0, games: 0, lastPost: null, showed: false };
  expect(invitesFor(nobody, [], NOW)).toEqual(["make-piece", "talk", "show", "make-game"]);
  expect(invitesFor({ pieces: 2, games: 0, lastPost: ago(2), showed: true }, [], NOW)).toEqual(["make-game", "make-piece", "talk", "show"]);
  expect(invitesFor({ pieces: 2, games: 1, lastPost: ago(9), showed: true }, [], NOW)).toEqual(["talk", "make-piece", "make-game", "show"]);
  expect(invitesFor(nobody, ["talk"], NOW)).toEqual(["make-piece", "show", "make-game"]);
});

test("long scrolling gets feature invitations within the existing ten-card rhythm", () => {
  const invitations = ["make-piece", "make-game", "talk", "show"];
  const pool = [...many, ...invitations.filter((id) => !OURS.includes(id)).map((kind) => ({ kind, id: kind }) as Entry)];
  for (const seed of SEEDS) {
    const first = grow([], pool, 20, { now: NOW, seed, repeat: true });
    const slots = grow(first, pool, 80, { now: NOW, seed, repeat: true });
    expect(slots.slice(0, 20)).toEqual(first);
    for (const at of [6, 26, 46, 66, 86]) expect(invitations).toContain(slots[at]!.id);
    slots.forEach((s, i) => { if (invitations.includes(s.id)) expect(i % 10).toBe(6); });
  }
});

test("a demo and its post are one thing in All", () => {
  const pool = [game("published:hex"), game("other"), piece("p:1"), post("t", 1, { stage: "elsewhere", twin: "published:hex" }), post("u", 1, { stage: "idea", twin: "p:1" })];
  expect(asOne(pool, new Set()).map((e) => e.id)).toEqual(["other", "t", "u"]);
  // The game was there first, so it stays where it is.
  expect(asOne(pool, new Set(["published:hex"])).map((e) => e.id)).toEqual(["published:hex", "other", "u"]);
});

test("one game or none doesn't break it", () => {
  expect(ids(grow([], [game("only")], 3, { repeat: true }))).toEqual(["only", "only", "only"]);
  expect(grow([], [], 3, { repeat: true })).toEqual([]);
});

test("a filter shows only its own, and the search looks inside it", () => {
  const all = [game("Old", ["Signature"]), game("Hit", ["Popular"]), game("Both", ["Popular", "Signature"]), { kind: "chest", id: "chest" } as Entry];
  expect(pick(all, "popular", "").map((x) => x.id)).toEqual(["Hit", "Both"]);
  expect(pick(all, "signature", "bo").map((x) => x.id)).toEqual(["Both"]);
  expect(pick(all, undefined, "")).toHaveLength(4);
});

test("Showcase has its own filter, and the Forum has the rest", () => {
  const all = [post("talk", 1), post("out", 1, { stage: "elsewhere" }), post("here", 1, { stage: "here" })];
  expect(pick(all, "showcase", "").map((x) => x.id)).toEqual(["out", "here"]);
  expect(pick(all, "forum", "").map((x) => x.id)).toEqual(["talk"]);
});
