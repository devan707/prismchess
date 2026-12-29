import { beforeEach, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { SOUNDS } from "../src/audio/sounds";
import { addNews, BUSY, giftComing, join, noNews, onNews, seen, shardsLine, waitForGift, waitingFor } from "../src/components/rewards/news";
import { THEY_STAY } from "../src/lib/shards";

beforeEach(seen);

test("what a player won waits until its screen has been up, and only for them", () => {
  let told = 0;
  const off = onNews(() => told++);
  addNews({ ...noNews("a"), badges: ["first-win"] });
  addNews({ ...noNews("a"), badges: ["first-win", "made-a-game"], won: [{ what: "first-win", shards: 25 }], size: 100 });
  expect(waitingFor("a")).toMatchObject({ badges: ["first-win", "made-a-game"], size: 100 });
  expect(waitingFor("b")).toBeNull();
  addNews({ ...noNews("b"), badges: ["ten-wins"] });
  expect(waitingFor("a")).toBeNull();
  seen();
  expect(waitingFor("b")).toBeNull();
  off();
  expect(told).toBe(3);
});

test("two new levels in a row are one", () => {
  const up = (from: number, to: number) => ({ ...noNews("a"), level: { from, to, points: to * 100 } });
  expect(join(up(2, 3), up(3, 5)).level).toEqual({ from: 2, to: 5, points: 500 });
  expect(join(up(2, 3), noNews("a")).level).toEqual({ from: 2, to: 3, points: 300 });
});

test("the shards only say what for when it isn't right above them", () => {
  const won = [{ what: "first-win", shards: 25 }], level = { from: 3, to: 4, points: 150 };
  expect(shardsLine(noNews("a"))).toBeNull();
  expect(shardsLine({ ...noNews("a"), badges: ["first-win"], won })).toEqual({ got: 25, why: THEY_STAY });
  expect(shardsLine({ ...noNews("a"), level, won: [{ what: "level:4", shards: 150 }] })).toEqual({ got: 150, why: THEY_STAY });
  expect(shardsLine({ ...noNews("a"), level, badges: ["first-win"], won: [...won, { what: "level:4", shards: 150 }] })).toEqual({ got: 175, why: `For the First win badge and level 4. ${THEY_STAY}` });
  expect(shardsLine({ ...noNews("a"), badges: ["first-win"], won: [...won, { what: "level:2", shards: 50 }] })!.why).toContain("level 2");
});

test("everything waits while a gift is on its way", () => {
  const one = waitForGift(), two = waitForGift();
  one(); one();
  expect(giftComing()).toBe(true);
  two();
  expect(giftComing()).toBe(false);
});

test("nothing big comes over a game", () => {
  for (const p of ["/play", "/play/abc", "/quests/the-gate", "/multiplayer/x", "/auth"]) expect(BUSY.test(p)).toBe(true);
  for (const p of ["/", "/badges", "/multiplayer", "/create", "/give"]) expect(BUSY.test(p)).toBe(false);
});

test("every reward sound has its file", () => {
  const names = Object.keys(SOUNDS).filter((n) => n.startsWith("reward-"));
  expect(names).toHaveLength(8);
  for (const n of names) expect(existsSync(`src/assets/sfx/${n}.mp3`)).toBe(true);
});

test("what somebody keeps of a gift goes into their own chest, on the same screen", () => {
  const news = { ...noNews("me"), gift: { everybody: 2250, light: 2250 }, won: [{ what: "gift:1", shards: 2250 }], size: 150 };
  expect(shardsLine(news)).toEqual({ got: 2250, why: "For your gift to the community chest. They stay until you use them." });
});
