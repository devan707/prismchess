import { beforeEach, expect, test } from "bun:test";
import { BUILTIN_GAMES, loadSavedGames, noteShared, saveSavedGame } from "../src/game/library";
import { aboutOf, answerFor, hostedGame, mineOf, mineWithBoard, noteAnswer, noteHosted } from "../src/lib/share-ask";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  Object.assign(globalThis, { localStorage: s, sessionStorage: s });
});
const board = (gone: number) => { const d = BUILTIN_GAMES.find((g) => g.id === "menagerie-8")!.build(); return { ...d, placements: d.placements.slice(gone) }; };

test("only a game they made themselves is theirs to share", () => {
  const g = { name: "Mine", design: board(2) };
  expect(mineOf({ id: "builtin:menagerie-8", ...g })).toBeNull();
  expect(mineOf({ id: "published:abc", ...g })).toBeNull();
  expect(mineOf({ id: "topic:abc", ...g })).toBeNull();
  expect(mineOf({ id: "draft:8x8:30", ...g })?.name).toBe("Mine");
  const saved = saveSavedGame("Mine", board(2), { description: "x", remixedFromId: "their-game" });
  expect(mineOf({ id: `saved:${saved.id}`, ...g })).toMatchObject({ savedId: saved.id, remixedFromId: "their-game" });
  expect(mineWithBoard(board(2))?.savedId).toBe(saved.id);
  expect(mineWithBoard(board(3))).toBeNull();
});

test("one Not now holds for that game, before and after it's saved or changed", () => {
  const draft = { name: "Mine", design: board(2) };
  expect(answerFor(draft)).toBeUndefined();
  noteAnswer(draft, "done");
  expect(answerFor({ ...draft, savedId: "a" })).toBe("done");
  noteAnswer({ ...draft, savedId: "a" }, "done");
  expect(answerFor({ name: "Mine", design: board(4), savedId: "a" })).toBe("done");
  expect(answerFor({ name: "Another", design: board(5), savedId: "b" })).toBeUndefined();
});

test("turning the box off leaves one more ask, and that one ends it", () => {
  const g = { name: "Mine", design: board(2), savedId: "a" };
  noteAnswer(g, "later");
  expect(answerFor(g)).toBe("later");
  noteAnswer(g, "done");
  expect(answerFor(g)).toBe("done");
});

test("a shared copy is remembered through later saves, and forgotten when it's gone", () => {
  const g = saveSavedGame("Mine", board(2), { description: "x" });
  noteShared(g.id, "shared-1");
  saveSavedGame("Mine", board(3), { description: "x", id: g.id });
  expect(loadSavedGames()[0].sharedId).toBe("shared-1");
  noteShared(g.id, undefined);
  expect(loadSavedGames()[0].sharedId).toBeUndefined();
});

test("an online game knows the game they brought to it, and nobody else's", () => {
  const match = { design_name: "Mine", design: board(2) };
  expect(hostedGame("m1", match)).toBeNull();
  noteHosted("m1", { name: "Mine", design: board(2) });
  expect(hostedGame("m1", match)?.name).toBe("Mine");
  expect(aboutOf({ design: board(0) })).toMatch(/^Chess on an 8×8 board with the .+ and .+\.$/);
  expect(aboutOf({ description: " My words ", design: board(0) })).toBe("My words");
});
