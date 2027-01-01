import { expect, test } from "bun:test";
import { isChessMusicScreen } from "../src/audio/music-screen";

test("the shared player is allowed on ordinary chess screens", () => {
  expect(isChessMusicScreen("/play")).toBe(true);
  expect(isChessMusicScreen("/play/")).toBe(true);
  expect(isChessMusicScreen("/multiplayer/match-123")).toBe(true);
});
test("maps, stories and all nine Dark Prism levels never revive shared chess music", () => {
  for (const path of ["/", "/index", "/lobby", "/realms/dark-prism", ...["the-escape", "the-road", "the-gate", "dungeon-raid", "the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"].map(id => `/quests/${id}`)]) {
    expect(isChessMusicScreen(path)).toBe(false);
  }
});