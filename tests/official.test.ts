import { afterAll, beforeEach, expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Design } from "../src/game/types";
import { cleanOfficial, keepOfficial, officialFrom, type Official } from "../src/game/ai/official";
import { BUILTIN_OPPONENTS } from "../src/game/ai/official-builtin";
import { initialStateFromDesign } from "../src/game/rules";
import { replyKey } from "../src/game/ai/losses";
import {
  boardCode,
  copyTraining,
  forgetPractice,
  freshTraining,
  learnedFor,
  loadTraining,
  opponentInWords,
  saveTraining,
} from "../src/game/ai/training";

const store = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
(globalThis as Record<string, unknown>).window = { localStorage, sessionStorage: localStorage };
beforeEach(() => store.clear());
afterAll(() => void delete (globalThis as Record<string, unknown>).window);

const design = BUILTIN_GAMES[2].build() as Design;
const board = boardCode(design);
const official = (n: number): Official => ({
  board,
  learned: { worth: { N: n }, judgement: {} },
  proof: { score: 60, games: 100 },
  games: 900,
  replies: { abc: "1,1/2,2/normal", both: "official" },
  losses: 2,
});

test("a player starts from the game's opponent, and their own copy comes first", () => {
  keepOfficial("published:x", official(1.2));
  expect(learnedFor("published:x", design).learned?.worth.N).toBe(1.2);
  const t = loadTraining("published:x", design);
  expect(t.learned).toBeNull();
  saveTraining("published:x", { ...t, replies: { both: "mine" }, losses: 1 });
  expect(learnedFor("published:x", design)).toEqual({
    learned: official(1.2).learned,
    replies: { abc: "1,1/2,2/normal", both: "mine" },
    losses: 1,
  });
  saveTraining("published:x", { ...t, learned: { worth: { N: 0.8 }, judgement: {} } });
  expect(learnedFor("published:x", design).learned?.worth.N).toBe(0.8);
  // A newer official opponent doesn't touch a copy a player trained.
  keepOfficial("published:x", official(1.5));
  expect(learnedFor("published:x", design).learned?.worth.N).toBe(0.8);
  forgetPractice("published:x");
  expect(learnedFor("published:x", design).learned?.worth.N).toBe(1.5);
});

test("an opponent trained on another board isn't used", () => {
  keepOfficial("published:x", { ...official(1.2), board: "other" });
  expect(learnedFor("published:x", design).learned).toBeNull();
});

test("odd numbers from outside can't get in", () => {
  const bad = cleanOfficial({
    board,
    learned: { worth: { N: 900, Q: "x", K: Infinity }, judgement: { mobility: -5, hack: 3 } },
    games: -4,
    losses: "many",
    replies: { "<script>": "x", ok1: "1,1/2,2/normal", ok2: 7, ok3: "y".repeat(500) },
  })!;
  expect(bad.learned).toEqual({ worth: { N: 2 }, judgement: { mobility: 0 } });
  expect([bad.games, bad.losses]).toEqual([0, 0]);
  expect(bad.replies).toEqual({ ok1: "1,1/2,2/normal" });
  for (const x of [null, 3, "x", {}, { board: "y".repeat(99) }, { board }])
    expect(cleanOfficial(x)).toBeNull();
});

test("training goes along when a game is saved or shared, and nothing is shipped untrained", () => {
  const t = freshTraining(board);
  expect(officialFrom(t)).toBeNull();
  saveTraining("draft:1", {
    ...t,
    learned: { worth: { N: 1.1 }, judgement: {} },
    sides: { w: 5, b: 4, d: 1 },
  });
  copyTraining("draft:1", "saved:1");
  expect(learnedFor("saved:1", design).learned?.worth.N).toBe(1.1);
  expect(officialFrom(loadTraining("saved:1", design))).toMatchObject({
    games: 10,
    learned: { worth: { N: 1.1 } },
  });
  expect(opponentInWords(loadTraining("saved:1", design), null)).toContain("You trained it");
  expect(opponentInWords(freshTraining(board), official(1))).toBe("Ready to play. It comes trained for this game.");
});

test("saving over a game keeps what it learned since", () => {
  const t = freshTraining(board);
  const worth = (N: number) => ({ worth: { N }, judgement: {} });
  const reply = { "1:1": "1,1/2,2/normal" };
  saveTraining("draft:2", { ...t, learned: worth(1.1), speed: { games: 50, seconds: 9 } });
  saveTraining("saved:2", {
    ...t,
    learned: worth(1.3),
    speed: { games: 400, seconds: 90 },
    replies: reply,
    losses: 2,
  });
  copyTraining("draft:2", "saved:2");
  expect(loadTraining("saved:2", design)).toMatchObject({
    learned: worth(1.3),
    replies: reply,
    losses: 2,
  });
  // More practice in the builder wins, and the lost games still count.
  saveTraining("draft:2", { ...t, learned: worth(1.5), speed: { games: 900, seconds: 99 } });
  copyTraining("draft:2", "saved:2");
  expect(loadTraining("saved:2", design)).toMatchObject({
    learned: worth(1.5),
    replies: reply,
    losses: 2,
  });
});

test("the opponents that come with the built-in games fit their boards", () => {
  for (const [id, o] of Object.entries(BUILTIN_OPPONENTS)) {
    const g = BUILTIN_GAMES.find((x) => `builtin:${x.id}` === id)!;
    expect(g).toBeDefined();
    expect(o.board).toBe(boardCode(g.build()));
    expect(cleanOfficial(o)).toEqual(o);
  }
});

// Postgres hands a design back with its fields sorted by length, then by letter.
const fromDatabase = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(fromDatabase)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1))
            .map(([k, x]) => [k, fromDatabase(x)]),
        )
      : v;

test("a shared game is the same board after a trip through the database", () => {
  const custom: Design = {
    ...design,
    reserves: { w: { U: 2, N: 1 }, b: { U: 2, N: 1 } },
    customPieces: [
      {
        id: "u:x",
        name: "X",
        glyph: "x",
        movement: { slides: [{ dr: 1, dc: 0, max: 3 }], leaps: [] },
      },
    ],
  } as unknown as Design;
  for (const d of [custom, ...BUILTIN_GAMES.map((g) => g.build() as Design)]) {
    const back = fromDatabase(JSON.parse(JSON.stringify(d))) as Design;
    expect(boardCode(back)).toBe(boardCode(d));
    expect(replyKey(initialStateFromDesign(back))).toBe(replyKey(initialStateFromDesign(d)));
  }
});
