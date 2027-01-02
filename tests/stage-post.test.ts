import { expect, test } from "bun:test";
import { stageIn, stageWords } from "../src/lib/stage-post";

test("a stage post uses saved bests and the game's difficulty name", () => {
  const words = stageWords("the-escape", "normal", { turns: 24, ms: 240000 });
  expect(words.result).toBe("My best on The Escape (Medium): 24 turns · 4:00.");
  expect(stageIn(`Can you beat it?\n\n${words.marker}`).stage?.level).toBe("normal");
  expect(stageIn(`Can you beat it?\n\n${words.marker}`).words).toBe("Can you beat it?");
});
test("an unverified or nonexistent stage cannot get a saved-best post", () => {
  expect(() => stageWords("the-escape", "normal", { turns: null, ms: null })).toThrow(
    "save a record first",
  );
  expect(() => stageWords("not-a-stage", "normal", { turns: 2, ms: null })).toThrow();
  expect(stageIn("[stage:not-a-stage:normal]").stage).toBeNull();
});
