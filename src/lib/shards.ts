/** Shards of light pay for everything the AI does for a player. The numbers are the same as in the
 *  database, in 20261228220000_shards.sql. A test keeps them alike. */
export const SHARDS = {
  /** Asking the Wizard. */
  ask: 4,
  /** Two pictures to pick from. */
  drawing: 80,
  /** The coach's review of a game, and each question to him. */
  coach: 4,
  /** A guide for new players, written for them. */
  guide: 4,
  /** One line about a game, or an emoji. */
  small: 1,
  /** A picture of their own, because it's checked before anyone else sees it. */
  picture: 1,
  /** What a chest holds to begin with. */
  chest: 100,
  /** The community chest is filled up to this every Monday. */
  monday: 10_000,
} as const;

/** What a won raid brings, once for each level. */
export const RAID_SHARDS = [
  { badge: "dungeon-raid-easy", level: "Easy", shards: 100 },
  { badge: "dungeon-raid-normal", level: "Medium", shards: 150 },
  { badge: "dungeon-raid-hard", level: "Hard", shards: 250 },
  { badge: "dungeon-raid-impossible", level: "Impossible", shards: 500 },
] as const;

export interface Chest {
  /** Today's shards, and how many it fills back up to. */
  daily: number;
  size: number;
  /** Won or given. They stay until they're used. */
  extra: number;
  /** What's in the community chest. */
  community: number;
  /** New since the last look, and said once. */
  won: { what: string; shards: number }[];
}

export const inChest = (c: Chest) => c.daily + c.extra;
export const count = (n: number) => n.toLocaleString("en-US");

/** Why he didn't do it, when shards or the day's limit are the reason. */
export const notNow = (why: "resting" | "empty" | undefined, visitor: boolean, community?: number) =>
  why === "resting" ? "The Wizard is resting until tomorrow"
  : why && (visitor || !community) ? "The community chest is empty until Monday"
  : why && `The Wizard takes ${SHARDS.ask} shards, and your chest fills up tomorrow`;

/** Why the coach or a guide has to wait. */
export const helpNotNow = (price: number, c: Pick<Chest, "community">) =>
  `That takes ${price} ${price === 1 ? "shard" : "shards"}. ${c.community ? "Your chest fills up tomorrow." : "The community chest is empty until Monday."}`;

/** What to say about shards that came since the last time. */
export function wonLine(won: Chest["won"]): { title: string; line: string } | null {
  const sum = won.reduce((n, w) => n + w.shards, 0);
  if (!sum) return null;
  const old = won.some((w) => w.what === "credits"), raid = won.some((w) => w.what !== "credits");
  return {
    title: `${count(sum)} extra shards are in your chest`,
    line: `${raid && old ? "For Dungeon Raid, and for the free drawings you had left." : raid ? "You won them in Dungeon Raid." : "They take the place of the free drawings you had left."} They stay until you use them.`,
  };
}
