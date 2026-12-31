import { count, SHARDS } from "@/lib/shards";

/** Giving to the community chest. The numbers are the same as in the database, in
 *  20261230021000_giving_slider.sql. A test keeps them alike. Call it giving or support, never a donation:
 *  payment services keep that word for charities. */
export const GIFT = {
  /** In dollars. */
  least: 5,
  most: 500,
  picks: [5, 15, 25, 50],
  /** The one that's picked to begin with. */
  first: 15,
} as const;

/** Shards for a dollar, by how much the gift is. */
const RATES = [{ from: 5, shards: 200 }, { from: 15, shards: 300 }, { from: 25, shards: 350 }, { from: 50, shards: 400 }] as const;
/** All the shards that a gift brings, before the slider splits them. */
export const shardsFor = (dollars: number) => dollars * ([...RATES].reverse().find((r) => dollars >= r.from) ?? RATES[0]).shards;

/** The slider's three stops, and how many of a hundred shards are the player's own. */
export const SPLITS = [
  { keep: 80, name: "Mostly for me" },
  { keep: 50, name: "Half and half" },
  { keep: 20, name: "Mostly for everyone" },
] as const;
export type Keep = (typeof SPLITS)[number]["keep"];
export const isKeep = (n: unknown): n is Keep => SPLITS.some((s) => s.keep === n);

/** The light around a player's picture, by the shards they gave to everybody, paid or earned. */
export const LIGHTS = [
  { from: 500, name: "A soft glow" },
  { from: 3_000, name: "A brighter glow" },
  { from: 25_000, name: "The full light" },
] as const;
/** 0 for none, up to 3. */
export type Light = 0 | 1 | 2 | 3;
export const lightFor = (given: number) => LIGHTS.filter((l) => given >= l.from).length as Light;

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

/** What a chest of this size does from then on, in the words that every page uses. */
export const chestLine = (holds: number) => `It fills up to ${holds} every week, while the community chest has enough.`;

export type Often = "once" | "weekly";

/** What a gift brings each time it's paid. `before` is what they've given so far, in dollars, and `light` in shards. */
export function broughtBy(dollars: number, keep: Keep, before = 0, light = 0) {
  const all = shardsFor(dollars), mine = (all * keep) / 100, everybody = all - mine;
  const chest = chestFor(before + dollars), after = light + everybody;
  return { all, mine, everybody, chest, grows: chest.holds > chestFor(before).holds, light: lightFor(after), brighter: lightFor(after) > lightFor(light), after };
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
  /** Shards they gave to everybody, paid or earned. */
  light: number;
  weekly: Weekly | null;
}
/** One gift that has come in, for the thank you. */
export interface Thanks { cents: number; weekly: boolean; everybody: number; mine: number; chest: ChestId; holds: number; grew: boolean; light: number; brighter: boolean }
