import { expect, test } from "bun:test";
import { freshlyFeatured, goingOn, isFresh, mostLiked, peopleYouKnow, strongestFirst, toTryNext, type Match } from "../src/lib/home";
import { tabFor } from "../src/components/shell/BottomTabs";
import { releaseLine } from "../src/lib/version";

const match = (over: Record<string, unknown>) => ({
  id: "m", host_id: "me", guest_id: "sam", i_am: "host", host_color: "w", turn: "w", status: "active",
  result: null, design_name: "Menagerie", host: { username: "me", display_name: null }, guest: { username: "sam", display_name: "Sam" }, ...over,
}) as unknown as Match;
const friend = (id: string, status = "accepted") => ({ status, other: { id, username: id, display_name: null, avatar: null, avatar_url: null } });

test("games that wait on you come first, and finished ones stay out", () => {
  const list = goingOn([
    match({ id: "open", status: "open", guest_id: null, guest: null }),
    match({ id: "theirs", turn: "b" }),
    match({ id: "over", status: "finished", result: "w" }),
    match({ id: "yours, as black", i_am: "guest", turn: "b" }),
    match({ id: "stopped", status: "aborted" }),
  ]);
  expect(list.map((g) => g.m.id)).toEqual(["yours, as black", "theirs", "open"]);
  expect(list.map((g) => g.mine)).toEqual([true, false, false]);
});

test("people you know: one card each, with who won the last game", () => {
  const people = peopleYouKnow(
    [
      match({ id: "new", status: "finished", result: "w" }),
      match({ id: "old", status: "finished", result: "b" }),
      match({ id: "guest", status: "finished", result: "w", guest_id: "x", guest: null }),
      match({ id: "lost", status: "finished", result: "b", guest_id: "ann", guest: { username: "ann", display_name: null } }),
    ],
    [friend("sam"), friend("kim"), friend("asked", "pending")],
  );
  expect(people.map((p) => [p.name, p.matchId, p.line, p.friend])).toEqual([
    ["Sam", "new", "You won your last game", true],
    ["ann", "lost", "They won your last game", false],
    ["kim", null, "Friend", true],
  ]);
});

test("Home keeps friends' uploaded pictures and already-loaded usernames", () => {
  const sam = friend("sam"), kim = friend("kim");
  const picture = "https://example.test/sam.webp";
  const otherPicture = "https://example.test/kim.webp";
  const people = peopleYouKnow([match({ status: "finished" })], [
    { ...sam, other: { ...sam.other, avatar: "♞", avatar_url: picture } },
    { ...kim, other: { ...kim.other, avatar_url: otherPicture } },
  ]);
  expect(people.map((p) => [p.username, p.avatar_url, p.avatar])).toEqual([
    ["sam", picture, "♞"], ["kim", otherPicture, null],
  ]);
});

test("Home keeps an uploaded picture from a finished game even without a friendship", () => {
  const picture = "https://example.test/opponent.webp";
  const people = peopleYouKnow([match({ status: "finished", guest: { username: "sam", display_name: "Sam", avatar_url: picture } })], []);
  expect(people[0]).toMatchObject({ username: "sam", avatar_url: picture, friend: false });
  expect(peopleYouKnow([match({ status: "finished" })], [friend("sam")])[0]).toMatchObject({ avatar_url: null, avatar: null });
});

test("Menagerie leads until it's been played, and leads again when everything has", () => {
  expect(toTryNext([], [])).toMatchObject({ game: { id: "menagerie-8" }, isNew: true });
  const next = toTryNext(["builtin:menagerie-8"], ["Mini Chess"]);
  expect(next.isNew).toBe(true);
  expect(["menagerie-8", "mini-6", "classic-8"]).not.toContain(next.game.id);
  const all = ["mini-6", "knights-5", "menagerie-8", "grand-menagerie-12", "house-of-mirrors-8", "lone-king-8"].map((id) => `builtin:${id}`);
  expect(toTryNext(all, [])).toMatchObject({ game: { id: "menagerie-8" }, isNew: false });
});

test("popular counts new games too, and leaves out games nobody liked", () => {
  const g = (id: string, like_count: number) => ({ id, like_count });
  expect(mostLiked([g("a", 0), g("b", 2)], [g("c", 5), g("b", 2)]).map((x) => x.id)).toEqual(["c", "b"]);
});

test("only a game from the last two weeks is called new", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  expect(isFresh("2026-12-20T12:00:00Z", now)).toBe(true);
  expect(isFresh("2026-12-01T12:00:00Z", now)).toBe(false);
});

test("the release line has the number and the date", () => {
  expect(releaseLine({ number: "1.2", updated: "Dec 24" })).toBe("Version 1.2, updated Dec 24");
});

test("Community is the tab for games, pieces and the forum", () => {
  for (const page of ["/discover", "/pieces", "/pieces/a-piece", "/g/a-game", "/forum", "/forum/new", "/forum/123"]) expect(tabFor(page)).toBe("/discover");
  expect(tabFor("/pieces/new")).toBe("/create");
  expect(tabFor("/friends")).toBe("/more");
});

test("a shared game just featured gets the big card for two weeks, then gives it back", () => {
  const now = Date.parse("2026-12-26T00:00:00Z");
  const old = { id: "siege", created_at: "2026-06-01T00:00:00Z" };
  const special = { id: "special", created_at: "2026-12-25T18:00:00Z" };
  expect(freshlyFeatured([old, special], now)?.id).toBe("special");
  expect(freshlyFeatured([old], now)).toBeNull();
  expect(freshlyFeatured([old, special], now + 14 * 86_400_000)).toBeNull();
});

test("the strongest signature games lead, and none goes missing", () => {
  const names = ["Mini Chess", "Menagerie", "Grand Menagerie", "Krampus", "Castle Siege"];
  const order = strongestFirst(names.map((name) => ({ name }))).map((g) => g.name);
  expect(order).toEqual(["Menagerie", "Castle Siege", "Mini Chess", "Grand Menagerie", "Krampus"]);
});
