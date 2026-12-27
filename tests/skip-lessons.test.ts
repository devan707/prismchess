import { afterAll, beforeEach, expect, test } from "bun:test";
import { loadFirstPiece, newFirstPiece, skipLessons } from "@/lib/first-piece";
import { NORMAL_MOVES } from "@/game/templates";
import { loadPieceDraft } from "@/lib/piece-draft";

const before = globalThis.localStorage;
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
});
afterAll(() => { (globalThis as any).localStorage = before; });

test("skipping right away is remembered, and leaves the piece builder empty", () => {
  skipLessons(newFirstPiece());
  expect(loadFirstPiece()?.skipped).toBe(true);
  expect(loadPieceDraft("new")).toBeNull();
});

test("skipping halfway takes the piece along to the builder", () => {
  const options = [...NORMAL_MOVES.N, ...NORMAL_MOVES.B];
  skipLessons({ ...newFirstPiece(), step: 2, options, look: { from: "library", id: "animals/owl" }, name: "Owl" });
  expect(loadPieceDraft("new")).toMatchObject({ name: "Owl", options, look: { from: "library", id: "animals/owl" } });
});

test("a new piece already in the builder is never replaced", () => {
  skipLessons({ ...newFirstPiece(), name: "First" });
  skipLessons({ ...newFirstPiece(), name: "Second" });
  expect(loadPieceDraft("new")?.name).toBe("First");
});
