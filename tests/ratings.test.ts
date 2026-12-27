import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { BUILTIN_GAMES } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import { countsOf } from "@/components/social/SocialRow";
import { spotOf, toComeBackFor, wantsAnswer } from "@/lib/come-back";
import { askAfter, canRate, scoreOf, WHY } from "@/lib/rating";
import { QUESTS } from "@/quests/quests";

test("players rate shared games, our own and quests, but not normal chess or a piece", () => {
  expect(canRate({ kind: "game", id: "abc" })).toBe(true);
  expect(canRate({ kind: "piece", id: "abc" })).toBe(false);
  for (const g of BUILTIN_GAMES) expect(canRate({ kind: "builtin", id: g.id })).toBe(g.id !== STANDARD_ID);
  for (const q of QUESTS) expect(canRate({ kind: "builtin", id: q.id })).toBe(true);
  // One of ours that isn't a game, such as a map.
  expect(canRate({ kind: "builtin", id: "dark-prism" })).toBe(false);
});

test("a good rating asks for something everyone can read, a low one asks quietly", () => {
  expect([1, 2, 3, 4, 5].map((n) => askAfter(n).quiet)).toEqual([true, true, false, false, false]);
  expect(askAfter(5).question).toBe("What was your favorite moment?");
  expect(askAfter(1).question).toBe("What went wrong?");
});

test("a score waits for five ratings", () => {
  expect(scoreOf({ count: 0, sum: 0 })).toBeNull();
  expect(scoreOf({ count: 4, sum: 4 })).toBeNull();
  expect(scoreOf({ count: 5, sum: 25 })).toBe("5.0");
  expect(scoreOf({ count: 7, sum: 30 })).toBe("4.3");
});

test("the reasons are the same in the database", () => {
  const sql = readFileSync("supabase/migrations/20261228050000_game_ratings.sql", "utf8");
  const listed = /why IN \(([^)]+)\)/.exec(sql)![1].match(/\w+/g);
  expect(listed).toEqual(Object.keys(WHY));
});

test("a private note leads to the notes, and nobody is asked to answer it", () => {
  expect(spotOf("made_note")).toBe("notes");
  expect(wantsAnswer("made_note")).toBe(false);
  expect(wantsAnswer("game_comment")).toBe(true);
  const n = (kind: string, at: string) => ({ id: kind, kind, title: "", body: "", link: "/g/x", read_at: null, created_at: at }) as never;
  expect(toComeBackFor([n("made_rated", "2027-01-02"), n("game_comment", "2027-01-01")])?.kind).toBe("game_comment");
});

test("every list of shared games brings the score its cards show", () => {
  for (const file of ["social", "feed", "player-page"]) {
    const cards = readFileSync(`src/lib/${file}.functions.ts`, "utf8").split("\n").filter((l) => l.includes("play_count") && l.includes("cover_url") && l.includes('"id, '));
    expect(cards.length).toBeGreaterThan(0);
    for (const line of cards) expect(line).toContain("rating_count, rating_sum");
  }
  const row = { like_count: 1, comment_count: 2, play_count: 3 };
  expect(countsOf({ ...row, rating_count: 6, rating_sum: 27 })).toEqual({ likes: 1, comments: 2, plays: 3, score: { count: 6, sum: 27 } });
  // A piece isn't rated, so its card never shows a score.
  expect(scoreOf(countsOf(row).score!)).toBeNull();
});
