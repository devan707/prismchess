import { afterAll, expect, test } from "bun:test";
import { startMapScore } from "../src/audio/map-score";
import { flipSound, saveSound } from "../src/audio/prefs";

const originalDocument = globalThis.document;
const gains: number[] = [], sources: { loop: boolean; stopped: boolean }[] = [];
const visibility = new Set<() => void>();
const makeSong: typeof import("../src/audio/tape").tapeOf = (_url, volume, options) => {
  const source = { loop: !!options?.loop, stopped: false };
  sources.push(source); gains.push(volume);
  return { play: () => Promise.resolve(), setVolume: (v) => { gains.push(v); }, fade: () => { gains.push(0); }, pause() {}, end: () => { source.stopped = true; } };
};
Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: false, addEventListener(_event: string, fn: () => void) { visibility.add(fn); }, removeEventListener(_event: string, fn: () => void) { visibility.delete(fn); } } });
afterAll(() => {
  Object.defineProperty(globalThis, "document", { configurable: true, value: originalDocument });
});
const decoded = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
test("map has a looping score and independent music controls", async () => {
  saveSound("music", { on: true, volume: 0.3 });
  const stop = startMapScore("map", makeSong);
  await decoded();
  expect(sources.at(-1)?.loop).toBe(true);
  expect(gains.at(-1)).toBe(0.5);
  flipSound("effects");
  expect(gains.at(-1)).toBe(0.5);
  saveSound("music", { on: false });
  expect(gains.at(-1)).toBe(0);
  stop();
  expect(visibility.size).toBe(0);
});
test("leaving fades and cannot revive map music through a setting change", async () => {
  const stop = startMapScore("map", makeSong);
  await decoded();
  stop();
  expect(gains.at(-1)).toBe(0);
  const before = gains.length;
  saveSound("music", { on: true });
  expect(gains.length).toBe(before);
  await Bun.sleep(340);
  expect(sources.at(-1)?.stopped).toBe(true);
});