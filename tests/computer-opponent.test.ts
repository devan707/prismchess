import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves } from "../src/game/moves";
import { initialStateFromDesign } from "../src/game/rules";
import { Brain } from "../src/game/ai/brain";
import { Rules } from "../src/game/ai/core";
import { Thinker, levelFor } from "../src/game/ai/think";

test("the computer's fast rules match the rulebook", () => {
  const run = Bun.spawnSync(["bun", `${import.meta.dir}/../src/game/ai/coreCheck.ts`, "3", "7"]);
  expect(run.stdout.toString()).toContain(" 0 differences");
  expect(run.exitCode).toBe(0);
});

for (const game of BUILTIN_GAMES) {
  test(`the fast engine plays ${game.name} at every level`, () => {
    const state = initialStateFromDesign(game.build());
    for (const level of ["easy", "medium", "hard"] as const) {
      const found = new Thinker().choose(state, { ...levelFor(state, level), ms: 100 });
      expect(found).not.toBeNull();
      expect(allLegalMoves(state)).toContainEqual(found!.move!);
    }
  });
}

test("a lesson about guarding squares never outweighs a pawn", () => {
  const state = initialStateFromDesign(BUILTIN_GAMES[0].build());
  const score = (guard: Record<string, number>) => {
    const brain = new Brain(new Rules(state.rows, state.cols, state));
    brain.coach({}, guard, 0);
    return brain.think(state, { ms: 1e6, depth: 1, exactRoot: true }).moves;
  };
  const plain = new Map(score({}).map((x) => [x.m, x.score]));
  const names = (rank: number) => Array.from("abcdefgh", (f) => [f + rank, 300]);
  for (const rank of [3, 4, 5, 6]) {
    const taught = score(Object.fromEntries(names(rank)));
    const shift = taught.map((x) => x.score - plain.get(x.m)!);
    expect(Math.max(...shift) - Math.min(...shift)).toBeLessThan(100);
  }
  // It still counts for something.
  const one = score({ e4: 300 });
  expect(one.some((x) => x.score !== plain.get(x.m))).toBe(true);
});
