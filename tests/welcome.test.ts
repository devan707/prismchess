import { afterAll, beforeEach, expect, test } from "bun:test";
import { finishedFirstGame, noteFinished } from "../src/lib/recent-games";
import { hasPlayedBefore, markTutorialSeen } from "../src/lib/tutorial-state";
import { readFileSync, statSync } from "node:fs";

const kept = new Map<string, string>();
const store = {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => void kept.set(k, String(v)),
  removeItem: (k: string) => void kept.delete(k),
};
const before = ["localStorage", "sessionStorage", "window"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
// Other tests look at whether there is a window.
afterAll(() => before.forEach(([k, was]) => { if (was) Object.defineProperty(globalThis, k, was); else delete (globalThis as Record<string, unknown>)[k]; }));
beforeEach(() => {
  kept.clear();
  Object.assign(globalThis, { localStorage: store, sessionStorage: store, window: globalThis.window ?? globalThis });
});

test("the letter waits for a first finished game", () => {
  expect(finishedFirstGame()).toBe(false);
  markTutorialSeen("builtin:menagerie-8"); // read the rules, played nothing
  expect(hasPlayedBefore()).toBe(true);
  expect(finishedFirstGame()).toBe(false);
  noteFinished();
  expect(finishedFirstGame()).toBe(true);
});

test("a box closed before that game doesn't hold the letter back", () => {
  store.setItem("pc:boxClosed", "1");
  noteFinished();
  expect(store.getItem("pc:boxClosed")).toBeNull();
  store.setItem("pc:boxClosed", "1"); // closed after it
  noteFinished();
  expect(store.getItem("pc:boxClosed")).toBe("1");
});

test("someone who had finished games before this isn't greeted as new", () => {
  store.setItem("pc:finishedGame", "1");
  noteFinished();
  expect(finishedFirstGame()).toBe(false);
});

test("the letter's words are the ones that were there", () => {
  const letter = readFileSync(new URL("../src/components/intro/Intro.tsx", import.meta.url), "utf8").replace(/\s+/g, " ");
  for (const line of ["You're one of the first people here. Thanks for showing up early.", "If you make something interesting, share it.", "the best things this app does next will come from you."]) expect(letter).toContain(line);
});

test("the welcome clip stays light enough for a phone", () => {
  expect(statSync(new URL("../src/assets/welcome/clip.mp4", import.meta.url)).size).toBeLessThan(1_200_000);
  expect(statSync(new URL("../src/assets/welcome/clip.webp", import.meta.url)).size).toBeLessThan(60_000);
});
