import { expect, test } from "bun:test";
import { storyMusicGain } from "../src/audio/story-volume";

test("Music off silences story scores even with effects at full volume", () => {
  expect(storyMusicGain({ music: { on: false, volume: 0.3 }, effects: { on: true, volume: 1 } })).toBe(0);
});
test("music loudness follows only the music slider", () => {
  const music = { on: true, volume: 0.15 };
  expect(storyMusicGain({ music, effects: { on: true, volume: 1 } })).toBeCloseTo(0.4);
  expect(storyMusicGain({ music, effects: { on: false, volume: 0 } })).toBeCloseTo(0.4);
});