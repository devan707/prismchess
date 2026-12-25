import { afterAll, beforeEach, expect, test } from "bun:test";
import { draftId, oldDraftId } from "../src/game/design";
import {
  copyLessons,
  keepDraftLessons,
  loadPlaybook,
  resetPlaybook,
  savePlaybook,
  DEFAULT_PLAYBOOK,
} from "../src/game/ai/playbook";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Design, PieceDef } from "../src/game/types";

const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
(globalThis as Record<string, unknown>).window = { localStorage, sessionStorage: localStorage };
beforeEach(() => store.clear());
afterAll(() => void delete (globalThis as Record<string, unknown>).window);

const V3 = "menagerie.ai.playbook.v3:";
const classic = () => BUILTIN_GAMES[0].build();
const leaper = (dr: number): PieceDef => ({
  id: "u:one",
  name: "One",
  glyph: "o",
  movement: { leaps: [{ dr, dc: 1 }] },
});
const withPiece = (def: PieceDef): Design => {
  const d = classic();
  return {
    ...d,
    customPieces: [def],
    placements: d.placements.map((p) => (p.pieceId === "N" ? { ...p, pieceId: def.id } : p)),
  };
};
const taught = (id: string, x: number) => ({
  ...DEFAULT_PLAYBOOK,
  pieceValueMultipliers: { [id]: x },
});

test("two games never share a memory, and small edits don't lose one", () => {
  const a = classic(),
    b = withPiece(leaper(2));
  expect(oldDraftId(a)).toBe(oldDraftId(b));
  expect(draftId(a)).not.toBe(draftId(b));
  expect(draftId(b)).not.toBe(draftId(withPiece(leaper(3))));
  // Shuffled, moved, renamed and repainted: still the same game.
  const moved = {
    ...a,
    placements: [...a.placements]
      .reverse()
      .map((p) => (p.pieceId === "P" && p.c === 0 && p.color === "w" ? { ...p, r: 2 } : p)),
  };
  expect(draftId(moved)).toBe(draftId(a));
  expect(draftId(withPiece({ ...leaper(2), name: "Two", glyph: "t" }))).toBe(draftId(b));
  // An extra custom piece in the drawer that isn't on the board changes nothing.
  expect(draftId({ ...a, customPieces: [leaper(2)] })).toBe(draftId(a));
});

test("old shared lessons go to the first game they fit, once, and aren't deleted", () => {
  const plain = classic(),
    custom = withPiece(leaper(2));
  const old = oldDraftId(custom);
  store.set(V3 + old, JSON.stringify(taught("u:one", 1.4)));
  const ids = (d: Design) => new Set(d.placements.map((p) => p.pieceId));
  keepDraftLessons(old, draftId(plain), ids(plain));
  expect(loadPlaybook(draftId(plain)).pieceValueMultipliers).toEqual({});
  keepDraftLessons(old, draftId(custom), ids(custom));
  expect(loadPlaybook(draftId(custom)).pieceValueMultipliers).toEqual({ "u:one": 1.4 });
  const other = withPiece(leaper(3));
  keepDraftLessons(old, draftId(other), ids(other));
  expect(loadPlaybook(draftId(other)).pieceValueMultipliers).toEqual({});
  expect(store.has(V3 + old)).toBe(true);
  // Told to forget, it doesn't come back.
  resetPlaybook(draftId(custom));
  keepDraftLessons(old, draftId(custom), ids(custom));
  expect(loadPlaybook(draftId(custom)).pieceValueMultipliers).toEqual({});
});

test("saving a board keeps its lessons, and never overwrites others", () => {
  savePlaybook(taught("R", 1.2), "draft:x");
  copyLessons("draft:x", "saved:1");
  expect(loadPlaybook("saved:1").pieceValueMultipliers).toEqual({ R: 1.2 });
  savePlaybook(taught("R", 2), "saved:2");
  copyLessons("draft:x", "saved:2");
  expect(loadPlaybook("saved:2").pieceValueMultipliers).toEqual({ R: 2 });
});

test("the oldest lessons go to one game, not every game", () => {
  store.set(
    "menagerie.ai.playbook.v1",
    JSON.stringify({ ...DEFAULT_PLAYBOOK, squareDefenseBonuses: { e4: 50 } }),
  );
  expect(loadPlaybook("builtin:first").squareDefenseBonuses).toEqual({ e4: 50 });
  expect(loadPlaybook("builtin:second").squareDefenseBonuses).toEqual({});
});
