import { describe, expect, test } from "bun:test";
import { lastBackOut } from "../src/lib/back-out";
import { canPutBack, stateOf, type Match } from "../src/lib/home";
import {
  beforeStart, cameDown, COUNTDOWN_MS, isOldNews, READY_GRACE_MS, READY_MS, readyLeft, readyUntil, startsIn, tooLate,
} from "../src/lib/ready-step";
import { liveTimeRemaining, type MatchSnapshot } from "../src/hooks/useMultiplayerGame";

const now = Date.parse("2026-12-25T20:00:00Z");
const at = (ms: number) => new Date(now + ms).toISOString();

describe("the 2 minutes to tap Ready", () => {
  test("only in the lobby: a friend's game waits", () => {
    expect(Date.parse(readyUntil("public", now)!)).toBe(now + READY_MS);
    expect(readyUntil("link", now)).toBeNull();
    expect(readyLeft({ status: "ready_check", expires_at: null }, now)).toBeNull();
    expect(tooLate({ status: "ready_check", expires_at: null }, now + 1e12)).toBe(false);
  });
  test("they count down, and a tap at the very end still counts", () => {
    const m = { status: "ready_check", expires_at: at(READY_MS) };
    expect(readyLeft(m, now + 30_000)).toBe(90_000);
    expect(readyLeft(m, now + READY_MS + 1)).toBe(0);
    expect(tooLate(m, now + READY_MS + READY_GRACE_MS - 1)).toBe(false);
    expect(tooLate(m, now + READY_MS + READY_GRACE_MS)).toBe(true);
  });
  test("an open challenge has its own time, which isn't this one", () => {
    expect(tooLate({ status: "open", expires_at: at(-1e6) }, now)).toBe(false);
    expect(readyLeft({ status: "open", expires_at: at(1e6) }, now)).toBeNull();
  });
  test("a friend who joined long ago is asked again", () => {
    expect(isOldNews({ status: "ready_check", expires_at: null, updated_at: at(-60_000) }, now)).toBe(false);
    expect(isOldNews({ status: "ready_check", expires_at: null, updated_at: at(-3 * 3600_000) }, now)).toBe(true);
    expect(isOldNews({ status: "ready_check", expires_at: at(1000), updated_at: at(-3 * 3600_000) }, now)).toBe(false);
  });
});

describe("the countdown to the first move", () => {
  const m = { status: "active", last_clock_update_at: at(COUNTDOWN_MS) };
  test("goes from five to one, then the game is on", () => {
    expect([0, 1000, 4001, 4999].map((t) => startsIn(m, 0, now + t))).toEqual([5, 4, 1, 1]);
    expect(startsIn(m, 0, now + COUNTDOWN_MS)).toBeNull();
    expect(startsIn(m, 1, now)).toBeNull();
    expect(startsIn(m, 0, now - 60_000)).toBe(5); // a phone whose clock is behind
  });
  test("the clock doesn't run during it, and nobody gains time", () => {
    const g = { ...m, turn: "w", white_time_ms: 600_000, black_time_ms: 600_000 } as MatchSnapshot;
    expect(liveTimeRemaining(g, "w", now)).toBe(600_000);
    expect(liveTimeRemaining(g, "w", now + COUNTDOWN_MS + 2_000)).toBe(598_000);
  });
  test("a move before it's over is refused", () => {
    expect(beforeStart(now + 4_000, now)).toBe(true);
    expect(beforeStart(now + 500, now)).toBe(false);
    expect(beforeStart(now - 1, now)).toBe(false);
  });
});

describe("a challenge that came off the list", () => {
  const row = (over: object) => ({
    id: "x", i_am: "host", status: "aborted", visibility: "public", expires_at: at(-1000), finished_at: at(-1000),
    host_color: "w", ready_w: false, ready_b: true, turn: "w", ...over,
  }) as unknown as Match;
  test("only its host can put it back, for a day", () => {
    expect(canPutBack(row({}), now)).toBe(true);
    expect(canPutBack(row({ i_am: "guest" }), now)).toBe(false);
    expect(canPutBack(row({}), now + 90_000_000)).toBe(false);
  });
  test("other games that never started can't go back up", () => {
    expect(cameDown(row({ expires_at: null }))).toBe(false);
    expect(cameDown(row({ visibility: "link" }))).toBe(false);
    expect(cameDown(row({ status: "finished" }))).toBe(false);
  });
  test("Your games says whose tap it is", () => {
    expect(stateOf(row({ status: "ready_check" }))).toEqual({ order: 0, line: "Tap Ready to start", mine: true });
    expect(stateOf(row({ status: "ready_check", i_am: "guest" }))?.mine).toBe(false);
  });
  test("once it's back up, an older back out is no longer news", () => {
    const note = (what: string, ms: number) => ({ kind: "system", actor_id: "a", payload: { what, guest: "g" }, created_at: at(ms) });
    expect(lastBackOut([note("back_out", 0)])).not.toBeNull();
    expect(lastBackOut([note("too_late", 1000), note("back_out", 0), note("put_back", 2000)])).toBeNull();
  });
});
