import { expect, test } from "bun:test";
import { looksIn, takingTurns } from "../src/looks/strip";

test("a line of its own in an update becomes a strip of looks, and isn't read as words", () => {
  expect(looksIn("New looks!\n\n[looks: vehicles, dragons-and-myths]\n\nHave fun")).toEqual({ groups: ["vehicles", "dragons-and-myths"], words: "New looks!\n\nHave fun" });
  for (const not of ["No looks here", "See [looks: vehicles] in the middle"]) expect(looksIn(not)).toEqual({ groups: [], words: not });
});

test("the strip takes one of each group in turn, and no more than it's told", () => {
  const all = ["a1", "a2", "a3", "b1"].map((id) => ({ id, group: id[0]! }));
  expect(takingTurns(all, ["b", "a"], 2).map((l) => l.id)).toEqual(["b1", "a1", "a2"]);
});
