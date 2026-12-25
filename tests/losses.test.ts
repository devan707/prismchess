import { expect, test } from "bun:test";
import { BUILTIN_GAMES } from "../src/game/library";
import { allLegalMoves } from "../src/game/moves";
import { applyMove, initialStateFromDesign } from "../src/game/rules";
import type { GameState, Move } from "../src/game/types";
import { lookBack } from "../src/game/ai/look-back";
import { addReplies, moveCode, recall, repliesFrom, replyKey } from "../src/game/ai/losses";
import { DEFAULT_PLAYBOOK, normalizePlaybook, setActivePlaybookSnapshot } from "../src/game/ai/playbook";
import { levelFor, Thinker } from "../src/game/ai/think";

const start = initialStateFromDesign(BUILTIN_GAMES[0].build());
const go = (s: GameState, move: string): Move =>
  allLegalMoves(s).find(
    (m) => m.from && `${"abcdefgh"[m.from.c]}${m.from.r + 1}${"abcdefgh"[m.to.c]}${m.to.r + 1}` === move,
  )!;
function play(moves: string[]) {
  const states = [start],
    history: Move[] = [];
  for (const x of moves) {
    const m = go(states[states.length - 1], x);
    history.push(m);
    states.push(applyMove(states[states.length - 1], m));
  }
  return { states, history };
}
// Black falls for the quick queen mate.
const lost = play(["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"]);

test("after a loss it plays the better move in the same position, at every level", () => {
  const look = lookBack(start, lost.history, { nodes: 3000 });
  const replies = repliesFrom(start, lost.history, look, "b");
  expect(Object.keys(replies).length).toBe(3);
  const before = lost.states[5];
  const r = recall(replies, before)!;
  expect(r.bad).toBe(moveCode(go(before, "g8f6")));
  expect(moveCode(r.better)).not.toBe(r.bad!);
  setActivePlaybookSnapshot(normalizePlaybook({ ...DEFAULT_PLAYBOOK, replies }));
  for (const level of ["easy", "medium"] as const) {
    const m = new Thinker().choose(before, levelFor(before, level))!.move!;
    expect(moveCode(m)).toBe(moveCode(r.better));
  }
  const hard = { ...levelFor(before, "hard"), nodes: 3000 };
  expect(moveCode(new Thinker().choose(before, hard)!.move!)).not.toBe(r.bad!);
  setActivePlaybookSnapshot(null);
});

test("a memory only counts in the very same position", () => {
  const { states } = play(["g1f3", "g8f6"]);
  const back = play(["b1c3", "g8f6"]);
  expect(replyKey(states[2])).not.toBe(replyKey(back.states[2]));
  // The same position by another road is the same position.
  const a = play(["g1f3", "g8f6", "b1c3"]),
    b = play(["b1c3", "g8f6", "g1f3"]);
  expect(replyKey(a.states[3])).toBe(replyKey(b.states[3]));
  const replies = { [replyKey(states[1])]: moveCode(go(states[1], "g8f6")) };
  expect(recall(replies, states[1])).not.toBeNull();
  expect(recall(replies, states[2])).toBeNull();
  // A saved move that isn't allowed is ignored.
  expect(recall({ [replyKey(states[2])]: "0,0/7,7/normal" }, states[2])).toBeNull();
});

test("newer lessons replace older ones, and the memory stays small", () => {
  expect(addReplies({ a: "1", b: "2" }, { a: "3" })).toEqual({ b: "2", a: "3" });
  const many = Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [`k${i}`, "x"]));
  const kept = addReplies(many, { last: "y" });
  expect(Object.keys(kept).length).toBe(1000);
  expect(kept.last).toBe("y");
  expect(kept.k0).toBeUndefined();
});
