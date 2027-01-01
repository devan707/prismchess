import { expect, test } from "bun:test";
import { mix, pick, tagsOf, takeTurns, type Entry, type Tag } from "@/lib/home-feed";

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

test("a selected featured game leads the mixed feed without appearing twice", () => {
  const selected = game("Featured"), fresh = game("Fresh", ["New"]);
  const ordered = takeTurns([selected], [fresh, selected], [selected, game("Signature", ["Signature"])]);
  const entries = mix(ordered, [{ kind: "chest", id: "chest" }]);
  expect(entries.map((x) => x.id)).toEqual(["Featured", "Fresh", "chest", "Signature"]);
  expect(pick(entries, "new", "").map((x) => x.id)).toEqual(["Fresh"]);
});

test("other things come between the games, and nothing gets lost", () => {
  const other = (id: string) => ({ kind: "chest", id }) as Entry;
  expect(mix([game("1"), game("2"), game("3")], [other("a"), other("b"), other("c")]).map((x) => x.id).join("")).toBe("12a3bc");
});

test("a filter shows only its own, and the search looks inside it", () => {
  const all = [game("Old", ["Signature"]), game("Hit", ["Popular"]), game("Both", ["Popular", "Signature"]), { kind: "chest", id: "chest" } as Entry];
  expect(pick(all, "popular", "").map((x) => x.id)).toEqual(["Hit", "Both"]);
  expect(pick(all, "signature", "bo").map((x) => x.id)).toEqual(["Both"]);
  expect(pick(all, undefined, "")).toHaveLength(4);
});
