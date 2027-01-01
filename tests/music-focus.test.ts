import { expect, test } from "bun:test";
import { claimScore, hasScore, onScoreChange } from "../src/audio/focus";

test("a scene takes music ownership and gives it back when it closes", () => {
  expect(hasScore()).toBe(false);
  const release = claimScore();
  expect(hasScore()).toBe(true);
  release();
  expect(hasScore()).toBe(false);
});
test("an outgoing scene cannot release the next level's music ownership", () => {
  const first = claimScore(), next = claimScore();
  first();
  first();
  expect(hasScore()).toBe(true);
  next();
  expect(hasScore()).toBe(false);
});
test("the shared player is notified on handoff, but not after unsubscribing", () => {
  let changes = 0;
  const off = onScoreChange(() => changes++);
  const release = claimScore();
  expect(changes).toBe(1);
  release();
  expect(changes).toBe(2);
  off();
  const other = claimScore();
  other();
  expect(changes).toBe(2);
});