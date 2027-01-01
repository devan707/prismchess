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

test("two things that bring music don't silence each other when one closes", async () => {
  const p = await load();
  p.musicByItself(true);
  p.musicByItself(true);
  p.musicByItself(false);
  expect(p.soundPrefs().music.on).toBe(true);
  p.musicByItself(false);
  expect(p.soundPrefs().music.on).toBe(false);
});

test("only the music switch itself counts as the player's choice", async () => {
  const p = await in3D();
  expect(p.musicChosen()).toBe(false);
  p.saveSound("music", { volume: 0.5 });
  p.toggleSound();
  p.toggleSound();
  expect(p.musicChosen()).toBe(false);
  p.saveSound("music", { on: false });
  expect([p.musicChosen(), (await load()).musicChosen()]).toEqual([true, true]);
});

test("settings saved by an older version, with music off in them, stay silent", async () => {
  saved.set("play:sound", JSON.stringify({ effects: { on: true, volume: 0.7 }, music: { on: false, volume: 0.3 } }));
  const p = await in3D();
  expect(await heard(p)).toEqual([false, false, false]);
});

test("in a quest's pause menu the effects and the music switch separately", async () => {
  const p = await in3D(), on = () => [p.soundPrefs().effects.on, p.soundPrefs().music.on];
  p.flipSound("effects");
  expect(on()).toEqual([false, true]);
  p.flipSound("music");
  expect(on()).toEqual([false, false]);
  p.flipSound("effects");
  expect(on()).toEqual([true, false]);
  p.flipSound("music");
  expect(on()).toEqual([true, true]);
  // Leaving the music on in a quest doesn't bring it to the other games.
  saved.clear();
  const q = await in3D();
  q.flipSound("effects");
  expect(q.soundPrefs().music.on).toBe(true);
  q.musicByItself(false);
  expect(q.soundPrefs().music.on).toBe(false);
});
