import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { BADGES } from "../src/lib/badges";
import { wayTo } from "../src/lib/badge-way";
import { waysToMore, type Stand } from "../src/lib/shard-ways";

const NEW: Stand = { points: 0, level: 1, badges: [], counts: {}, sets: 6, toShare: true, shards: 0 };
const kinds = (s: Partial<Stand>) => waysToMore({ ...NEW, ...s }).map((w) => w.kind);

test("three ways, one of a kind, each with what it brings and a place to go", () => {
  for (const s of [NEW, { ...NEW, points: 38, level: 2, badges: ["first-comment", "first-game"], counts: { wins: 8, games: 20, comments: 3 } }]) {
    const ways = waysToMore(s);
    expect(ways).toHaveLength(3);
    expect(new Set(ways.map((w) => w.kind)).size).toBe(3);
    for (const w of ways) { expect(w.shards).toBeGreaterThan(0); expect(!!w.to || w.kind === "friend").toBe(true); }
    expect(ways.map((w) => w.minutes)).toEqual(ways.map((w) => w.minutes).sort((a, b) => a - b));
  }
});

test("the next level says how far it is and what it brings", () => {
  const w = waysToMore({ ...NEW, points: 38, level: 2 }).find((x) => x.kind === "level")!;
  expect([w.what, w.shards]).toEqual(["12 points to level 3", 100]);
  expect(waysToMore({ ...NEW, points: 49, level: 2 })[0].what).toBe("1 point to level 3");
  // Days away, so it isn't among the quickest.
  expect(kinds({ points: 710, level: 6 })).not.toContain("level");
  expect(waysToMore({ ...NEW, points: 9000, level: 10 })).toHaveLength(3);
});

test("a badge that takes shards, or what other people do, isn't a quick way", () => {
  const easy = BADGES.filter((b) => b.group !== "Secret" && b.count && ["comments", "pieces", "games", "shared_games"].includes(b.count)).map((b) => b.id);
  const w = waysToMore({ ...NEW, badges: easy, counts: { comments: 1, pieces: 12, games: 40, wins: 0, shared_games: 1, spells: 0, drawings: 0, people: 9 } }, 9).find((x) => x.kind === "badge")!;
  expect(w.badge!.id).toBe("first-win");
  const next = waysToMore({ ...NEW, badges: [...easy, "first-win", "ten-wins"], counts: { wins: 49, streak: 4, sets: 1 } }, 9).find((x) => x.kind === "badge")!;
  expect([next.what, next.line, next.shards]).toEqual(["Win 50 games", "49 of 50 so far", 25]);
});

test("the raid level they haven't won, and never a quest that's still closed", () => {
  const quest = (badges: string[]) => waysToMore({ ...NEW, badges }, 9).find((x) => x.kind === "quest");
  expect([quest([])!.what, quest([])!.shards]).toEqual(["Win Dungeon Raid on Easy", 100]);
  expect(quest(["dungeon-raid-easy"])!.what).toBe("Win Dungeon Raid on Medium");
  const raid = ["easy", "normal", "hard", "impossible"].map((l) => `dungeon-raid-${l}`);
  expect(quest(raid)!.what).toBe("Win The Escape on Easy");
  expect(quest([...raid, "the-escape-easy", "the-escape-normal", "the-escape-hard"])!.what).toBe("Win The Road on Easy");
  expect(quest(BADGES.map((b) => b.id))).toBeUndefined();
});

test("sharing comes up when there's something to share, or enough left to ask him for it", () => {
  expect(kinds({ counts: { spells: 1 } })).toContain("share");
  expect(waysToMore({ ...NEW, shards: 3 }, 9).map((w) => w.kind)).not.toContain("share");
  expect(waysToMore({ ...NEW, shards: 12 }, 9).map((w) => w.kind)).toContain("share");
  expect(waysToMore({ ...NEW, toShare: false, counts: { spells: 1 } }, 9).map((w) => w.kind)).not.toContain("share");
});

test("every place a tap goes to is a page of the game", () => {
  for (const b of BADGES) { const to = wayTo(b)?.to; if (to && !to.startsWith("/quests/")) expect(existsSync(`src/routes${to}.tsx`)).toBe(true); }
  for (const to of ["/create", "/_authenticated/points"]) expect(existsSync(`src/routes${to}.tsx`)).toBe(true);
});
