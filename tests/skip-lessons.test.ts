import { afterAll, beforeEach, expect, test } from "bun:test";
import { loadFirstPiece, newFirstPiece, skipLessons } from "@/lib/first-piece";
import { build, plainLine, waysFrom } from "@/game/sentences";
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
  expect(loadPieceDraft("new")).toMatchObject({ name: "Owl", lines: waysFrom(options), look: { from: "library", id: "animals/owl" } });
});

test("a new piece already in the builder is never replaced", () => {
  skipLessons({ ...newFirstPiece(), name: "First" });
  skipLessons({ ...newFirstPiece(), name: "Second" });
  expect(loadPieceDraft("new")?.name).toBe("First");
});

test("a piece left unsaved in the older builder still opens, with everything it had", () => {
  const older = {
    name: "Old", description: "", emoji: "", iconMode: "library", options: NORMAL_MOVES.N, overrideEnabled: false, overridePts: 3, abilityRequest: "", start: "N",
    ranged: { enabled: true, timing: "replace", options: [{ direction: "any-diag", minDistance: 2, maxDistance: 3 }] },
    power: { does: "freeze", reach: "near", every: 5 }, promotes: ["Q", "R"],
  };
  localStorage.setItem("piece-draft:new", JSON.stringify(older));
  const d = loadPieceDraft("new")!;
  expect(d).toMatchObject({ name: "Old", structure: false, needs: [], from: "N" });
  expect(d.lines.map((l) => plainLine(l))).toEqual([
    "It jumps 2 squares and 1 to the side.",
    "Instead of moving, it hits one enemy, diagonally, 2 to 3 squares away, every turn.",
    "Instead of moving, it freezes an enemy for 2 turns, up to 3 squares away, every 5 turns.",
    "When it reaches the far end, it turns into a Queen or a Rook.",
  ]);
  expect(build(d.lines, false)).toMatchObject({ promotes: ["Q", "R"], abilities: [older.power] });
  localStorage.setItem("piece-draft:new", "{\"lines\":3}");
  expect(loadPieceDraft("new")).toBeNull();
});
