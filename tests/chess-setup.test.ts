import { expect, test } from "bun:test";
import { cleanSetup, DEFAULT_SETUP, isElsewhere, parseTimeControl, timeControlOf, withOpponent, withUsualClock } from "../src/lib/chess-setup";
import { isStandardChess, standardDesign } from "../src/game/standard";
import { BUILTIN_GAMES } from "../src/game/library";

test("a time control reads back the way it was written", () => {
  for (const s of [{ minutes: 10, increment: 0 }, { minutes: 3, increment: 2 }, { minutes: 180, increment: 60 }, { minutes: null, increment: 0 }])
    expect(parseTimeControl(timeControlOf(s))).toEqual(s);
  expect(timeControlOf({ minutes: 10, increment: 0 })).toBe("10min");
  expect(timeControlOf({ minutes: 10, increment: 5 })).toBe("10min+5s");
  for (const bad of ["0min", "181min", "10min+61s", "10min+", "10", "", "3days"]) expect(parseTimeControl(bad)).toBeNull();
});

test("saved choices that make no sense fall back", () => {
  expect(cleanSetup(null)).toEqual(DEFAULT_SETUP);
  expect(cleanSetup({ opponent: "cat", level: 9, color: "red", minutes: "x", increment: -4 })).toEqual(DEFAULT_SETUP);
  expect(cleanSetup({ minutes: 999, increment: 999 })).toMatchObject({ minutes: 180, increment: 60 });
  expect(cleanSetup({ minutes: null, increment: 5 })).toMatchObject({ minutes: null, increment: 0 });
});

test("a variant has no clock against the computer until the player picks one", () => {
  const vs = (opponent: "computer" | "friend" | "online", more = {}) => cleanSetup({ opponent, ...more });
  expect(withUsualClock(vs("computer"), "variant").minutes).toBeNull();
  expect(withUsualClock(vs("friend"), "variant").minutes).toBe(10);
  expect(withUsualClock(vs("computer", { minutes: 5, timed: true }), "variant").minutes).toBe(5);
  expect(withUsualClock(vs("friend", { minutes: null, timed: true }), "variant").minutes).toBeNull();
  expect(withUsualClock(vs("computer"), "chess").minutes).toBe(10);
});

test("only the normal game counts as normal chess", () => {
  expect(isStandardChess(standardDesign())).toBe(true);
  for (const g of BUILTIN_GAMES) expect([g.id, isStandardChess(g.build())]).toEqual([g.id, g.id === "classic-8"]);
  const d = standardDesign();
  expect(isStandardChess({ ...d, placements: d.placements.slice(1) })).toBe(false);
  expect(isStandardChess({ ...d, reserves: { w: { X: 1 }, b: {} } })).toBe(false);
  expect(isStandardChess({ ...d, customPieces: [{ id: "N", name: "Fake", glyph: "N" } as never] })).toBe(false);
  expect(isStandardChess(null)).toBe(false);
});

test("on one device there is no clock until the player picks one, in normal chess too", () => {
  for (const kind of ["chess", "variant"] as const) {
    const usual = withUsualClock(cleanSetup(null), kind);
    const same = withOpponent(usual, "same", kind);
    expect(same).toMatchObject({ opponent: "same", minutes: null, increment: 0 });
    expect(withOpponent(same, "computer", kind)).toEqual(usual);
    expect(withOpponent(same, "friend", kind).minutes).toBe(10);
    const picked = withOpponent({ ...usual, minutes: 3, increment: 2, timed: true }, "same", kind);
    expect(picked).toMatchObject({ minutes: 3, increment: 2 });
  }
  expect(cleanSetup({ opponent: "same", turnBoard: true })).toMatchObject({ opponent: "same", turnBoard: true });
  expect(cleanSetup({ turnBoard: "yes" })).not.toHaveProperty("turnBoard");
  expect((["computer", "same", "friend", "online"] as const).filter(isElsewhere)).toEqual(["friend", "online"]);
});
