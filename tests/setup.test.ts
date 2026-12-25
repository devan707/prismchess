import { expect, test } from "bun:test";
import { suggestFreeUsername, suggestUsername } from "../src/lib/chess-names";
import { isReservedUsername } from "../src/lib/legal";
import { setupProblem, validUsername } from "../src/lib/setup-check";
import { reminderFits } from "../src/lib/get-started";

const ready = { displayName: "Violet Knight", username: "violet_knight_204", status: "ok" as const, consentGiven: false, isOldEnough: true, agree: true };

test("setup needs both the age and the terms box", () => {
  expect(setupProblem(ready)).toBeNull();
  expect(setupProblem({ ...ready, isOldEnough: false })).toContain("13");
  expect(setupProblem({ ...ready, agree: false })).toContain("Terms");
  expect(setupProblem({ ...ready, isOldEnough: false, agree: false })).not.toBeNull();
});

test("answers from the sign-up form aren't asked twice", () => {
  expect(setupProblem({ ...ready, consentGiven: true, isOldEnough: false, agree: false })).toBeNull();
});

test("setup needs a name that can be used", () => {
  expect(setupProblem({ ...ready, displayName: "  " })).not.toBeNull();
  expect(setupProblem({ ...ready, username: "Me!" })).not.toBeNull();
  expect(setupProblem({ ...ready, username: "admin", status: "idle" })).not.toBeNull();
  expect(setupProblem({ ...ready, status: "taken" })).not.toBeNull();
  // A slow or failed check never holds anyone up. The server has the last word.
  expect(setupProblem({ ...ready, status: "checking" })).toBeNull();
  expect(setupProblem({ ...ready, status: "idle" })).toBeNull();
});

test("every name we suggest can be used", () => {
  for (let i = 0; i < 2000; i++) {
    const name = suggestUsername();
    expect(validUsername(name) && !isReservedUsername(name)).toBe(true);
  }
});

test("a taken name gets one that's free", async () => {
  let asked = 0;
  const name = await suggestFreeUsername(async () => ++asked === 3);
  expect(asked).toBe(3);
  expect(validUsername(name)).toBe(true);
});

test("the notifications question comes once", () => {
  const p = { ready: true, picture: false, games: 5, pieces: 0, posts: 0, closed: [] as string[] };
  expect(reminderFits("your-move", p)).toBe(true);
  expect(reminderFits("your-move", { ...p, closed: ["your-move"] })).toBe(false);
});
