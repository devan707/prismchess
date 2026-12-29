import { badgeOf } from "@/lib/badges";

/** Shards of light pay for everything the AI does for a player. The numbers are the same as in the
 *  database, in 20261228220000_shards.sql. A test keeps them alike. */
export const SHARDS = {
  /** Asking the Wizard. */
  ask: 4,
  /** Two pictures to pick from, one that's changed or made in Black, or a game's cover. */
  drawing: 15,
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

/** Our thank you to everybody who joined before the New Year. It comes with the Early adopter badge. */
export const EARLY = { badge: "early-adopter", shards: 100, until: Date.UTC(2027, 0, 1, 8) } as const;
/** For the first piece or game of the Wizard's that they share with everyone. */
export const FIRST_SHARE = { what: "wizard-share", shards: 100 } as const;
/** For a friend who joined from their link and finished a game. The friend gets the same. */
export const FRIEND = { shards: 100, month: 10 } as const;
export const FRIEND_LINE = `When someone new joins from your link and finishes a game, you both get ${FRIEND.shards} shards.`;
/** For every badge that has no number of its own above, once each. */
export const BADGE_SHARDS = 25;
export const shardsFor = (badge: string) => badge === EARLY.badge ? EARLY.shards : RAID_SHARDS.find((r) => r.badge === badge)?.shards ?? BADGE_SHARDS;
/** For reaching a level, once each: 50 for level 2, and 50 more for each one after. */
export const LEVEL_STEP = 50;
export const levelShards = (level: number) => LEVEL_STEP * (level - 1);
/** With fewer than a drawing takes, a player sees how to get more. */
export const runsLow = (c: Pick<Chest, "daily" | "extra">) => inChest(c) < SHARDS.drawing;

/** Where shards came from, once it's told. */
const CAME: Record<string, string> = {
  credits: "For the free drawings you had left",
  [EARLY.badge]: "Thank you for being here early",
  [FIRST_SHARE.what]: "For sharing what the Wizard made you",
  "friend-joined": "For your first game here",
  ...Object.fromEntries(RAID_SHARDS.map((r) => [r.badge, "You won them in Dungeon Raid"])),
};

/** When he got it wrong: free tries to put it right for each ask, and in a day. */
export const FIXES = { each: 2, day: 6 } as const;
/** The same for a picture: one free redraw for each that's paid for. In the database it's in 20261230040000_free_redraw.sql. */
export const REDRAWS = { each: 1, day: 3 } as const;

export interface Chest {
  /** Today's shards, and how many it fills back up to. */
  daily: number;
  size: number;
  /** Bonus shards, won or given. They sit on top, have no limit, and stay until they're used. */
  extra: number;
  /** What's in the community chest. */
  community: number;
  /** New since the last look, and said once. */
  won: { what: string; shards: number }[];
  /** They haven't shared anything of the Wizard's yet, so the first time brings shards. */
  to_share?: boolean;
  /** How many came in just now, for a new day. */
  filled?: number;
  /** The community chest is low, so everybody gets the same part of it until it's fuller. */
  low?: boolean;
}

export const inChest = (c: Pick<Chest, "daily" | "extra">) => c.daily + c.extra;
export const count = (n: number) => n.toLocaleString("en-US");

/** What players gave on top of a full community chest. */
export const overflow = (shards: number) => Math.max(shards - SHARDS.monday, 0);

/** Why he didn't do it, when shards or the day's limit are the reason. */
export const notNow = (why: "resting" | "empty" | "fixes" | undefined, visitor: boolean, community?: number) =>
  why === "fixes" ? "That was the last free try for today"
  : why === "resting" ? "The Wizard is resting until tomorrow"
  : why && (visitor || !community) ? "The community chest is empty until Monday"
  : why && `The Wizard takes ${SHARDS.ask} shards, and your chest fills up tomorrow`;

/** What an ask takes, next to the box, and when there's enough for one again. */
export const askLine = (c: Pick<Chest, "daily" | "extra" | "community">) => {
  const n = c.daily + c.extra;
  return n >= SHARDS.ask ? `An ask takes ${SHARDS.ask} of your ${count(n)} shards.`
    : `An ask takes ${SHARDS.ask} shards, and you have ${n || "none"} left. ${c.community ? "Your chest fills up tomorrow." : "The community chest is empty until Monday."}`;
};

/** Why the coach or a guide has to wait. */
export const helpNotNow = (price: number, c: Pick<Chest, "community">) =>
  `That takes ${price} ${price === 1 ? "shard" : "shards"}. ${c.community ? "Your chest fills up tomorrow." : "The community chest is empty until Monday."}`;

export const THEY_STAY = "They stay until you use them.";
/** What to say about shards that came since the last time. */
export function shardNews(won: Chest["won"]): { got: string; why: string } | null {
  const sum = won.reduce((n, w) => n + w.shards, 0);
  if (!sum) return null;
  const badges = won.flatMap((w) => (CAME[w.what] ? [] : badgeOf(w.what) ?? [])), levels = won.flatMap((w) => (w.what.startsWith("level:") ? [+w.what.slice(6)] : []));
  // What they did for it. A few at once are one short line.
  const earned = [
    badges.length > 1 ? `${badges.length} badges` : badges[0]?.called,
    levels.length > 1 ? `levels ${Math.min(...levels)} to ${Math.max(...levels)}` : levels[0] && `level ${levels[0]}`,
  ].filter(Boolean).join(" and ");
  const other = won.filter((w) => CAME[w.what] || !(badgeOf(w.what) || w.what.startsWith("level:")));
  const all = [...new Set([...(earned ? [`For ${earned}`] : []), ...other.map((w) => (w.what.startsWith("friend:") ? "A friend joined from your link and played" : w.what.startsWith("gift:") ? "For your gift to the community chest" : CAME[w.what]) ?? "A reward for you")])];
  return { got: `+${count(sum)} bonus shards`, why: `${all.join(". ")}. ${THEY_STAY}` };
}
/** The chest filled up again today, and who from: the chest that everybody shares. */
export const fillLine = (c: Pick<Chest, "filled" | "daily" | "size" | "low">) =>
  c.filled ? { got: `+${count(c.filled)} daily shards`, why: `From the community chest. ${c.daily >= c.size ? "Yours is full again." : c.low ? "It's low, so everyone gets the same." : "Yours filled up a little."}` } : null;

/** What takes shards, in one list for every place that says it. */
export const PRICES = [
  { what: "Ask the Wizard for a piece or a game", n: SHARDS.ask },
  { what: "Have a picture or a cover drawn, or a picture changed", n: SHARDS.drawing },
  { what: "Ask the coach about a game", n: SHARDS.coach },
  { what: "Have a game's guide written again", n: SHARDS.guide },
  { what: "Have a line or an emoji picked for you", n: SHARDS.small },
  { what: "Use a picture of your own", n: SHARDS.picture },
] as const;
export const FREE = "Playing, building by hand, the Wizard's ready answers, saving and sharing are free.";
/** What gives shards. A new reward is one more line. */
export const SHARD_REWARDS = [
  { what: `Your chest fills back up to ${SHARDS.chest} every day`, line: "Whatever you used the day before comes back." },
  { what: "Share your first piece or game from the Wizard", n: FIRST_SHARE.shards, line: "Once" },
  { what: "Bring a friend", n: FRIEND.shards, line: `They join from your link and finish a game. They get ${FRIEND.shards} too. Up to ${FRIEND.month} friends a month.` },
  ...(Date.now() < EARLY.until ? [{ what: "Join before 2027", n: EARLY.shards, line: "Our thank you for being here early" }] : []),
  { what: "Reach a new level", line: `+${levelShards(2)} for level 2, +${levelShards(3)} for level 3, and ${LEVEL_STEP} more each time` },
  { what: "Earn a badge", n: BADGE_SHARDS, line: "Once for each badge" },
  ...RAID_SHARDS.map((r) => ({ what: `Win Dungeon Raid on ${r.level}`, n: r.shards, line: "Once" })),
];
