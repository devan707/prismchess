import { beforeEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { anyWaitingPick, badgeOf, BADGES, badgesOf, giftFor, GIFTS, setWaitingPick, waitingPick, wasPlayed } from "../src/lib/badges";
import { BUILTIN_GAMES } from "../src/game/library";
import type { Placement } from "../src/game/types";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
});

const on = (...ids: string[]) => ({ placements: ids.map((pieceId, c): Placement => ({ color: "w", pieceId, r: 0, c })) });
const christmas = on("K", "u:snowman", "u:bell-horse");
const gift = GIFTS[0];
const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

test("the Christmas game brings its present from Dec 25 to Jan 1, on the player's own calendar", () => {
  expect(giftFor(christmas, day(2026, 12, 24, 23))).toBeNull();
  expect(giftFor(christmas, day(2026, 12, 25, 0))?.id).toBe("christmas-2026");
  expect(giftFor(christmas, day(2027, 1, 1, 23))?.id).toBe("christmas-2026");
  expect(giftFor(christmas, day(2027, 1, 2, 0))).toBeNull();
  expect(giftFor(christmas, day(2027, 12, 25))).toBeNull();
});

test("no other game brings it, not even one that borrows a single piece", () => {
  const now = day(2026, 12, 25);
  for (const g of BUILTIN_GAMES) expect(giftFor(g.build(), now)).toBeNull();
  expect(giftFor(on("K", "u:snowman"), now)).toBeNull();
  expect(giftFor(on("K", "u:bell-horse"), now)).toBeNull();
  expect(giftFor({} as never, now)).toBeNull();
});

test("won, lost and drawn count, giving up at once doesn't", () => {
  for (const reason of ["checkmate", "stalemate", "timeout", null]) expect(wasPlayed(4, reason)).toBe(true);
  expect(wasPlayed(0, "timeout")).toBe(false);
  expect(wasPlayed(9, "resign")).toBe(false);
  expect(wasPlayed(10, "resign")).toBe(true);
});

test("a visitor's pick waits on the device, can change, and is forgotten once kept", () => {
  expect(anyWaitingPick()).toBeNull();
  setWaitingPick(gift, "christmas-2026-santa");
  setWaitingPick(gift, "christmas-2026-bell");
  expect(waitingPick(gift)?.name).toBe("Jingle bell");
  expect(anyWaitingPick()?.badge.id).toBe("christmas-2026-bell");
  setWaitingPick(gift, null);
  expect(anyWaitingPick()).toBeNull();
});

test("a pick that isn't one of the present's badges is ignored", () => {
  setWaitingPick(gift, "founding-player");
  expect(waitingPick(gift)).toBeNull();
});

test("a browser that stores nothing says so instead of losing the pick quietly", () => {
  (globalThis as any).localStorage = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  expect(setWaitingPick(gift, "christmas-2026-santa")).toBe(false);
  expect(waitingPick(gift)).toBeNull();
});

test("a badge this version doesn't know is left out", () => {
  expect(badgesOf(["from-the-future", "christmas-2026-krampus"]).map((b) => b.name)).toEqual(["Krampus"]);
  expect(badgesOf(undefined)).toEqual([]);
  expect(badgeOf("nope")).toBeNull();
});

test("the game and the database list the same badges", () => {
  const sql = readFileSync("supabase/migrations/20261225190000_badges.sql", "utf8");
  const rows = [...sql.matchAll(/^ {2}\('([\w-]+)',\s+'([\w-]+)',/gm)].map((m) => [m[1], m[2]]);
  expect(rows).toEqual(GIFTS.flatMap((g) => g.badges.map((b) => [b, g.id])));
  expect(BADGES.map((b) => b.id)).toEqual(expect.arrayContaining(rows.map(([id]) => id)));
});
