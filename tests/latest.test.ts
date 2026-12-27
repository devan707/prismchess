import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import type { FeedItem } from "../src/lib/feed.functions";
import { asLine, newestFew, type LatestThing } from "../src/lib/latest";

const game = (id: string) => ({ kind: "game" as const, id, slug: id, name: id });
const thing = (kind: LatestThing["kind"], id: string, about?: string): LatestThing => ({
  kind, id, at: "", title: id, line: "", count: 0, by: null, face: null, post: about ? game(about) : null, cover: null, piece: null,
});
const ids = (list: LatestThing[]) => newestFew(list).map((x) => x.id);

test("Latest is the three newest, in the feed's order", () => {
  expect(ids([thing("comment", "c", "g1"), thing("topic", "t"), thing("piece", "p", "p1"), thing("comment", "d", "g2")])).toEqual(["c", "t", "p"]);
  expect(ids([thing("topic", "t")])).toEqual(["t"]);
  expect(ids([])).toEqual([]);
});

test("a game with both a comment and a topic shows once, as the newer of the two", () => {
  expect(ids([thing("comment", "c", "check"), thing("topic", "same game", "check"), thing("topic", "t"), thing("piece", "p", "p1")])).toEqual(["c", "t", "p"]);
});

test("three new pieces leave the last place to the newest topic", () => {
  const pieces = ["a", "b", "c", "d"].map((x) => thing("piece", x, x));
  expect(ids([...pieces, thing("topic", "t"), thing("topic", "older")])).toEqual(["a", "b", "t"]);
  expect(ids(pieces)).toEqual(["a", "b", "c"]);
});

test("a card of the feed becomes one line, and new games are left to their own row", () => {
  const author = { id: "1", username: "sam", display_name: "Sam" };
  const said = asLine({ kind: "comments", at: "x", id: "c:1", card: { post: game("g"), line: "", by: null, cover: "pic", piece: null }, comments: [{ id: "1", body: "Nice\n\nboard", at: "x", author, maker: false, answer: false }] } as unknown as FeedItem);
  expect(said).toMatchObject({ kind: "comment", title: "g", line: "Sam: Nice board", count: 1, cover: "pic" });
  const p = { id: "p", slug: "p", name: "Overlord", description: "Moves like a queen", def: {}, image_url: null, author };
  expect(asLine({ kind: "pieces", at: "x", id: "p:p", pieces: [p] } as unknown as FeedItem)).toMatchObject({ title: "Overlord", by: "Sam", count: 1 });
  expect(asLine({ kind: "pieces", at: "x", id: "p:p", pieces: [p, p, p] } as unknown as FeedItem)).toMatchObject({ title: "Overlord and 2 more", count: 3 });
  expect(asLine({ kind: "games", at: "x", id: "g:1", games: [] } as unknown as FeedItem)).toBeNull();
});

test("Home shows it to newcomers and to players who come back", () => {
  const home = readFileSync(new URL("../src/routes/index.tsx", import.meta.url), "utf8");
  expect(home.match(/<Latest \/>/g)).toHaveLength(2);
});
