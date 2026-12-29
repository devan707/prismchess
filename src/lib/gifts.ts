import { count, SHARDS } from "@/lib/shards";

/** Giving to the community chest. The numbers are the same as in the database, in
 *  20261230010000_giving.sql. A test keeps them alike. Call it giving or support, never a donation:
 *  payment services keep that word for charities. */
export const GIFT = {
  /** In dollars. */
  least: 5,
  most: 500,
  picks: [5, 15, 25, 50],
  /** The one that's picked to begin with. */
  first: 15,
  /** What a dollar puts into the community chest. */
  perDollar: 100,
  /** Every this many dollars bring one chestful of bonus shards. */
  chestful: 5,
  /** A weekly gift brings this many times the bonus. */
  weekly: 2,
} as const;

/** What a player's own chest holds for good, by all they have given together. */
export const CHESTS = [
  { id: "wood", name: "Wood chest", from: 0, holds: SHARDS.chest },
  { id: "silver", name: "Silver chest", from: 15, holds: 150 },
  { id: "gold", name: "Gold chest", from: 25, holds: 250 },
  { id: "crystal", name: "Crystal chest", from: 50, holds: 500 },
] as const;
export type ChestId = (typeof CHESTS)[number]["id"];

export const chestFor = (dollars: number) => [...CHESTS].reverse().find((c) => dollars >= c.from) ?? CHESTS[0];
/** The one with this size, for the picture of a player's own chest. */
export const chestOfSize = (size: number) => [...CHESTS].reverse().find((c) => size >= c.holds) ?? CHESTS[0];

export type Often = "once" | "weekly";

/** What a gift brings. `before` is what they've given so far, and `starts` is for the first week. */
export function broughtBy(dollars: number, often: Often, before = 0, starts = true) {
  const chest = chestFor(before + dollars);
  const chestfuls = Math.floor(dollars / GIFT.chestful) * (often === "weekly" ? GIFT.weekly : 1) + (often === "weekly" && starts ? 1 : 0);
  return { everybody: dollars * GIFT.perDollar, chest, grows: chest.holds > chestFor(before).holds, chestfuls, bonus: chestfuls * chest.holds };
}

export const drawings = (shards: number) => Math.floor(shards / SHARDS.drawing);
export const dollars = (cents: number) => (cents % 100 ? `$${(cents / 100).toFixed(2)}` : `$${count(cents / 100)}`);

/** Whole dollars out of what somebody typed, or null when it's no amount we take. */
export function readAmount(text: string): number | null {
  const n = /^\s*\$?\s*(\d{1,3}(?:,?\d{3})?)(?:\.0{0,2})?\s*$/.exec(text)?.[1]?.replace(",", "");
  return n && +n >= GIFT.least && +n <= GIFT.most ? +n : null;
}

/** "Tuesday", for the day a weekly gift is charged. */
export const weekday = (at: Date | string) => new Date(at).toLocaleDateString("en-US", { weekday: "long" });
export const day = (at: Date | string) => new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric" });

export interface Weekly { cents: number; state: "active" | "failing"; next_at: string | null }
export interface Giving {
  /** Whether anyone can give now. `test` is for staff, with test cards and no real money. */
  on: boolean;
  test: boolean;
  /** Nobody is signed in with an account of their own. */
  visitor: boolean;
  /** In cents, all of it together. */
  given: number;
  weekly: Weekly | null;
}
/** One gift that has come in, for the thank you. */
export interface Thanks { cents: number; weekly: boolean; shards: number; bonus: number; chose: boolean; chest: ChestId; holds: number; grew: boolean }
