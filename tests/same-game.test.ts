import { expect, test } from "bun:test";
import { sameGame, type PlayedMove } from "../src/lib/same-game";

const mv = (s: string): PlayedMove => {
  const at = (q: string) => ({ c: "abcdefghijkl".indexOf(q[0]), r: Number(q.slice(1)) - 1 });
  const [from, to] = s.split("-");
  return { from: at(from), to: at(to) };
};
const live = "e2-e4 e7-e5 g1-f3 b8-c6 f1-b5 a7-a6 b5-a4 g8-f6 d2-d3 f8-c5".split(" ");
const game = live.map(mv);
const list = (ms: string[]) => ms.map((m, i) => `${i + 1}. (${i % 2 ? "B" : "W"}) Pawn ${m.replace("-", "→")}`).join("\n");

test("the same moves are spotted, however they are written", () => {
  expect(sameGame(list(live), game)).toBe(true);
  expect(sameGame(live.join(" "), game)).toBe(true);
  expect(sameGame(live.map((m) => m.replace("-", "")).join(","), game)).toBe(true);
  expect(sameGame("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. d3 Bc5", game)).toBe(true);
});

test("one or two changed or added moves don't hide it", () => {
  expect(sameGame(list(live.map((m, i) => (i === 3 ? "h7-h6" : m))), game)).toBe(true);
  expect(sameGame(list([...live, "c2-c3", "e8-g8"]), game)).toBe(true);
});

test("another game is left alone, also one with the same start", () => {
  const other = "d2-d4 d7-d5 c2-c4 e7-e6 b1-c3 g8-f6 c1-g5 f8-e7 e2-e3 b8-d7".split(" ");
  expect(sameGame(list(other), game)).toBe(false);
  expect(sameGame(list([...live.slice(0, 6), ..."b5-c6 d7-c6 d2-d4 e5-d4 d1-d4 d8-d4".split(" ")]), game)).toBe(false);
  expect(sameGame("Why did you leave the wizard on c6?", game)).toBe(false);
  expect(sameGame("", game)).toBe(false);
});

test("a game that has barely started isn't compared", () => {
  expect(sameGame(list(live), game.slice(0, 5))).toBe(false);
});
