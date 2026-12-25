import { afterAll, beforeEach, expect, test } from "bun:test";

/** Each case starts like a fresh page: same saved settings, new copy of the module. */
const saved = new Map<string, string>();
const before = { window: globalThis.window, localStorage: globalThis.localStorage };
Object.assign(globalThis, {
  window: globalThis,
  localStorage: {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  },
});
afterAll(() => void Object.assign(globalThis, before));
beforeEach(() => saved.clear());

let page = 0;
const load = () => import(`../src/audio/prefs.ts?page=${page++}`) as Promise<typeof import("../src/audio/prefs")>;
/** Is there music in a 3D game: now, in the next game, and after a reload? */
async function heard(p: typeof import("../src/audio/prefs")) {
  const now = p.soundPrefs().music.on;
  p.musicByItself(false);
  p.musicByItself(true);
  const next = p.soundPrefs().music.on;
  const again = await load();
  again.musicByItself(true);
  return [now, next, again.soundPrefs().music.on];
}
async function in3D() {
  const p = await load();
  p.musicByItself(true);
  return p;
}

test("music starts by itself in 3D, and only there", async () => {
  const p = await load();
  expect(p.soundPrefs().music.on).toBe(false);
  p.musicByItself(true);
  expect(await heard(p)).toEqual([true, true, true]);
});

test("the music switch alone keeps it silent", async () => {
  const p = await in3D();
  p.saveSound("music", { on: false });
  expect(await heard(p)).toEqual([false, false, false]);
  expect(p.soundPrefs().effects.on).toBe(true);
});

test("the sound switch alone keeps it silent, and brings it back", async () => {
  const p = await in3D();
  p.saveSound("effects", { on: false });
  expect(await heard(p)).toEqual([false, false, false]);
  p.saveSound("effects", { on: true });
  expect(await heard(p)).toEqual([true, true, true]);
});

test("sound off silences music that was switched on by hand", async () => {
  const p = await in3D();
  p.saveSound("music", { on: true });
  p.saveSound("effects", { on: false });
  expect(await heard(p)).toEqual([false, false, false]);
});

test("moving a volume slider never starts the music", async () => {
  const p = await in3D();
  p.saveSound("effects", { on: false });
  p.saveSound("effects", { volume: 0.8 });
  p.saveSound("music", { volume: 0.8 });
  expect(await heard(p)).toEqual([false, false, false]);
});

test("music can still be played with the sound off, when asked for", async () => {
  const p = await in3D();
  p.saveSound("effects", { on: false });
  p.saveSound("music", { on: true });
  expect(await heard(p)).toEqual([true, true, true]);
  expect(p.soundPrefs().effects.on).toBe(false);
  p.saveSound("music", { on: false });
  p.saveSound("effects", { on: true });
  expect(await heard(p)).toEqual([false, false, false]);
});

test("one tap silences everything, and another brings back what was on", async () => {
  const p = await in3D();
  const both = () => [p.soundPrefs().effects.on, p.soundPrefs().music.on];
  p.toggleSound();
  expect(both()).toEqual([false, false]);
  expect(await heard(p)).toEqual([false, false, false]);
  p.toggleSound();
  expect(both()).toEqual([true, true]);
  // Music switched off in the options stays off.
  p.saveSound("music", { on: false });
  p.toggleSound();
  p.toggleSound();
  expect(both()).toEqual([true, false]);
  // Only music.
  p.saveSound("effects", { on: false });
  p.saveSound("music", { on: true });
  p.toggleSound();
  expect(both()).toEqual([false, false]);
  p.toggleSound();
  expect(both()).toEqual([false, true]);
});
