import { beforeEach, expect, test } from "bun:test";
import { addUp, countIt, recordsOf } from "@/quests/records";
import { choose, printOf, type Mark } from "@/quests/saves";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
});

const game = (moves: number, at: number, over = false) => ({ past: Array(moves).fill(1), level: "easy", over, at });
const mark = (save: ReturnType<typeof game>, at: number, user = "ann"): Mark => ({ user, at, print: printOf(save) });

test("a game begun elsewhere goes on here, and one begun here goes to the account", () => {
  expect(choose("ann", null, null, { at: 50, save: game(8, 50) })).toBe("take");
  expect(choose("ann", game(0, 99), null, { at: 50, save: game(8, 50) })).toBe("take"); // opened here, not begun
  expect(choose("ann", game(4, 10), null, null)).toBe("give");
  expect(choose("ann", null, null, null)).toBe("same");
});

test("whichever side went on since they last agreed is the one that counts", () => {
  const then = game(4, 10), agreed = mark(then, 20);
  expect(choose("ann", then, agreed, { at: 20, save: then })).toBe("same");
  expect(choose("ann", { ...then, at: 90 }, agreed, { at: 20, save: then })).toBe("same"); // only opened again
  expect(choose("ann", game(6, 30), agreed, { at: 20, save: then })).toBe("give");
  expect(choose("ann", game(6, 30, true), agreed, { at: 20, save: then })).toBe("give"); // finished here
  expect(choose("ann", then, agreed, { at: 40, save: game(9, 40) })).toBe("take");
});

test("when both went on, the one played last does", () => {
  const agreed = mark(game(4, 10), 20);
  expect(choose("ann", game(6, 70), agreed, { at: 40, save: game(9, 40) })).toBe("give");
  expect(choose("ann", game(6, 30), agreed, { at: 40, save: game(9, 40) })).toBe("take");
});

test("somebody else's game on a shared device doesn't end up on your account", () => {
  const hers = game(4, 10), agreed = mark(hers, 20, "ann");
  expect(choose("ben", hers, agreed, null)).toBe("drop");
  expect(choose("ben", hers, agreed, { at: 5, save: game(2, 5) })).toBe("take");
});

test("the order things are written in makes no difference", () => {
  expect(printOf({ past: [{ p: 1, to: 2 }], level: "easy" })).toBe(printOf({ level: "easy", past: [{ to: 2, p: 1 }] }));
  expect(printOf(game(4, 1))).not.toBe(printOf(game(5, 1)));
});

test("tries and wins add up, and the fewest turns and best time stay", () => {
  countIt("the-road", "hard", { tries: 1 });
  countIt("the-road", "hard", { wins: 1, turns: 50, ms: 90_000 });
  countIt("the-road", "hard", { tries: 1 });
  countIt("the-road", "hard", { wins: 1, turns: 42, ms: 120_000 });
  expect(recordsOf("the-road", null)).toEqual({ hard: { tries: 2, wins: 2, turns: 42, ms: 90_000 } });
  expect(recordsOf("the-gate", null)).toEqual({});
  expect(addUp({ tries: 1, wins: 0, turns: null, ms: null }, { tries: 0, wins: 1, turns: 9, ms: null })).toEqual({ tries: 1, wins: 1, turns: 9, ms: null });
});

test("records from the account add to what waits here, and only for their player", () => {
  kept.set("pc:questRecords", JSON.stringify({ user: "ann", known: { "the-road-easy": { tries: 5, wins: 2, turns: 30, ms: 1000 } }, waiting: { "the-road-easy": { tries: 1, wins: 0, turns: null, ms: null } } }));
  expect(recordsOf("the-road", "ann").easy).toEqual({ tries: 6, wins: 2, turns: 30, ms: 1000 });
  expect(recordsOf("the-road", "ben").easy).toEqual({ tries: 1, wins: 0, turns: null, ms: null });
});
