import { expect, test } from "bun:test";
import { allLegalMoves } from "../src/game/moves";
import { BUILTIN_GAMES } from "../src/game/library";
import { applyMove, gameStatus, initialStateFromDesign, isOver } from "../src/game/rules";
import { takeBack } from "../src/game/takeBack";

/** The same moves every time. */
function dice(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test("on one device, take back undoes one whole turn in every built-in game", () => {
  let twoSteps = 0;
  for (const g of BUILTIN_GAMES) {
    const roll = dice(g.id.length * 7919);
    const start = initialStateFromDesign(g.build());
    let state = start;
    let turnBegan = start;
    for (let i = 0; i < 80 && !isOver(gameStatus(state)); i++) {
      const all = allLegalMoves(state);
      if (!all.length) break;
      // The pieces that may step twice, whenever they can move.
      const stepper = all.filter((m) => ["H", "G", "L"].includes(m.piece.id));
      const moves = stepper.length ? stepper : all;
      if (!state.pendingHand) turnBegan = state;
      else twoSteps++;
      state = applyMove(state, moves[Math.floor(roll() * moves.length)]);
      const back = takeBack(state, start, "either");
      expect([g.id, i, back.history.length, back.turn]).toEqual([g.id, i, turnBegan.history.length, turnBegan.turn]);
      expect(back.board).toEqual(turnBegan.board);
    }
  }
  expect(twoSteps).toBeGreaterThan(0);
});

test("against the computer, take back still goes to the player's own turn", () => {
  const start = initialStateFromDesign(BUILTIN_GAMES[0].build());
  let state = start;
  for (let i = 0; i < 4; i++) state = applyMove(state, allLegalMoves(state)[0]);
  expect(takeBack(state, start, "w").history.length).toBe(2);
  expect(takeBack(state, start, "b").history.length).toBe(3);
});
