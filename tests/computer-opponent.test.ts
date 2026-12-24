import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves } from "../src/game/moves";
import { initialStateFromDesign } from "../src/game/rules";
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
