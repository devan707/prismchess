/**
 * A chess clock. Plain numbers and no timers, so it can be tested, and so a
 * phone that slept still shows the right time when it wakes.
 */
import type { Color } from "../types";

export interface ClockSetting {
  /** Minutes for each player. */
  minutes: number;
  /** Seconds added after each move. */
  increment: number;
}

export interface Clock {
  w: number;
  b: number;
  /** Whose time is running. */
  side: Color;
  /** When it started running, or null while it's stopped. */
  since: number | null;
}

export const newClock = (s: ClockSetting): Clock => ({
  w: s.minutes * 60_000,
  b: s.minutes * 60_000,
  side: "w",
  since: null,
});

export function timeLeft(c: Clock, color: Color, now: number): number {
  if (c.since === null || c.side !== color) return c[color];
  return Math.max(0, c[color] - Math.max(0, now - c.since));
}

/**
 * `mover` made a move. White's first move is free: the clock starts after it.
 * `spent` replaces the time on the wall, for a computer whose tab was asleep.
 */
export function pressClock(c: Clock, mover: Color, s: ClockSetting, now: number, spent?: number): Clock {
  const other: Color = mover === "w" ? "b" : "w";
  if (c.since === null) return { ...c, side: other, since: now };
  const left = spent === undefined ? timeLeft(c, mover, now) : Math.max(0, c[mover] - spent);
  return { ...c, [mover]: left + s.increment * 1000, side: other, since: now };
}

export function stopClock(c: Clock, now: number): Clock {
  if (c.since === null) return c;
  return { ...c, [c.side]: timeLeft(c, c.side, now), since: null };
}
