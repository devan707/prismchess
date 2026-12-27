import { afterAll, beforeEach, expect, test } from "bun:test";
import { firstGame, loadFirstPiece, newFirstPiece, pieceDef, saveFirstPiece } from "@/lib/first-piece";
import { movesInWords } from "@/game/explain";
import { NORMAL_MOVES } from "@/game/templates";
import { reminderFits } from "@/lib/get-started";
import { keepFirstPiece } from "@/lib/keep-first-piece";

const before = globalThis.localStorage;
const store = new Map<string, string>();
let sent = 0;
const save = async () => { sent++; };
const player = async () => ({ id: "me" });
beforeEach(() => {
  store.clear();
  sent = 0;
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
});
afterAll(() => { (globalThis as any).localStorage = before; });

test("the piece from the lessons goes to the account once", async () => {
  saveFirstPiece({ ...newFirstPiece(), step: 4 });
  expect(await Promise.all([keepFirstPiece(save, player), keepFirstPiece(save, player)])).toEqual([true, true]);
  expect(await keepFirstPiece(save, player)).toBe(false);
  expect(sent).toBe(1);
  expect(loadFirstPiece()?.kept).toBe(true);
});

test("a piece that isn't finished stays here", async () => {
  saveFirstPiece({ ...newFirstPiece(), step: 3 });
  expect(await keepFirstPiece(save, player)).toBe(false);
  expect(sent).toBe(0);
});

test("without an account it waits, and goes when there is one", async () => {
  saveFirstPiece({ ...newFirstPiece(), step: 4 });
  expect(await keepFirstPiece(save, async () => null)).toBe(false);
  expect(await keepFirstPiece(save, player)).toBe(true);
});

test("when saving fails it goes the next time", async () => {
  saveFirstPiece({ ...newFirstPiece(), step: 4 });
  await expect(keepFirstPiece(async () => { throw new Error("offline"); }, player)).rejects.toThrow("offline");
  expect(await keepFirstPiece(save, player)).toBe(true);
});

test("starting the lessons over makes a new piece, which goes too", async () => {
  saveFirstPiece({ ...newFirstPiece(), step: 4 });
  await keepFirstPiece(async () => { saveFirstPiece(newFirstPiece()); }, player);
  expect(loadFirstPiece()?.kept).toBeUndefined();
});

test("saving it needs no written summary, and it's the piece in the game", () => {
  const f = { ...newFirstPiece(), options: [...NORMAL_MOVES.N, ...NORMAL_MOVES.B] };
  expect(movesInWords(pieceDef(f))).toBeTruthy();
  expect(firstGame(f).design.customPieces[0]).toEqual(pieceDef(f));
});

test("the first piece from the builder still gets its next step", () => {
  const p = { picture: false, games: 1, pieces: 2, posts: 0, closed: [] } as any;
  expect(reminderFits("first-piece", p)).toBe(false);
  saveFirstPiece({ ...newFirstPiece(), step: 4, kept: true });
  expect(reminderFits("first-piece", p)).toBe(true);
});
