import { MAX_NEW } from "@/game/limits";
import { badgeOf } from "@/lib/badges";

/** Shards of light pay for everything the AI does for a player. The numbers are the same as in the
 *  database, in 20261231140000_shard_prices.sql, 20261231200000_weekly_chest.sql and 20270101030000_monthly_chest.sql. A test keeps them alike. */
export const SHARDS = {
  /** A new piece from the Wizard, alone or in a game he makes or changes. */
  newPiece: 12,
  /** A new game from him, without its new pieces. */
  game: 16,
  /** Each message that changes a piece or a game. */
  ask: 8,
  /** Two pictures to pick from, one that's changed or made in Black, or a game's cover. */
  drawing: 30,
  /** The coach's review of a game, and each question to him. */
  coach: 8,
  /** Training the computer up a level, or telling it how to play in your own words. */
  training: 8,
  /** A guide for new players, written for them. */
  guide: 8,
  /** One line about a game, or an emoji. */
  small: 1,
  /** A picture of their own, because it's checked before anyone else sees it. */
  picture: 1,
  /** What a chest holds to begin with. It fills up to that every week. */
  chest: 100,
  /** Days from the first use of a full chest until it's full again. */
  days: 7,
  /** We fill the community chest up to this on the 1st of each month. In between, only players fill it. */
  community: 10_000,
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
  /** This week's shards, and how many it fills back up to. */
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
  /** How many came in since the last look, because its week was over. */
  filled?: number;
  /** By when it's full again. Null while it's full: its week starts when they use some. */
  fills_at?: string | null;
  /** The community chest is low, so everybody gets the same part of it until it's fuller. */
  low?: boolean;
}

export const inChest = (c: Pick<Chest, "daily" | "extra">) => c.daily + c.extra;
export const count = (n: number) => n.toLocaleString("en-US");

/** What players gave on top of a full community chest. */
export const overflow = (shards: number) => Math.max(shards - SHARDS.community, 0);

/** "in 3 days". Nobody's clock matters for that, so the server can say it too. */
export function fillsIn(at: string, now = Date.now()): string {
  const hours = (Date.parse(at) - now) / 3_600_000;
  return hours < 1.5 ? "within the hour" : hours < 36 ? `in ${Math.round(hours)} hours` : `in ${Math.round(hours / 24)} days`;
}
/** "Thursday, January 7", for a page on the player's own screen. */
export const fullOn = (at: string, short = false) => new Date(at).toLocaleDateString("en-US", short ? { weekday: "short", month: "short", day: "numeric" } : { weekday: "long", month: "long", day: "numeric" });
/** When there's more, for someone who doesn't have enough. */
export const whenMore = (c: Pick<Chest, "fills_at">) => (c.fills_at ? `Your chest fills up ${fillsIn(c.fills_at)}.` : "");

/** Why he didn't do it, when shards or the day's limit are the reason. */
export const notNow = (why: "resting" | "empty" | "fixes" | undefined, visitor: boolean, chest: Pick<Chest, "fills_at"> | null | undefined, price: number) =>
  why === "fixes" ? "That was the last free try for today"
  : why === "resting" ? "The Wizard is resting until tomorrow"
  : why && visitor ? "The community chest is empty until players fill it, or we do on the 1st"
  : why && `The Wizard takes ${price} shards, and ${chest?.fills_at ? `your chest fills up ${fillsIn(chest.fills_at)}` : "you don't have enough"}`;

/** What an ask about a piece takes: for a new one, or for a change to the one that's there. */
export const pieceBase = (change: boolean) => (change ? SHARDS.ask : SHARDS.newPiece);
/** What an ask takes, next to the box, and when there's enough for one again. */
export const askLine = (c: Pick<Chest, "daily" | "extra" | "fills_at">, change: boolean) => {
  const n = inChest(c), price = pieceBase(change), what = change ? "A change" : "A new piece";
  return n >= price ? `${what} takes ${price} of your ${count(n)} shards.` : tooFew(what, price, n, c);
};
const tooFew = (what: string, price: number, n: number, c: Pick<Chest, "fills_at">) =>
  `${what} takes ${price} shards, and you have ${n || "none"} left. ${whenMore(c)}`.trim();

/** The same for a game, without its new pieces. */
export const gameBase = (change: boolean) => (change ? SHARDS.ask : SHARDS.game);
/** How many new pieces these shards pay for. */
export const roomForNew = (have: number, change: boolean) => Math.min(MAX_NEW, Math.max(0, Math.floor((have - gameBase(change)) / SHARDS.newPiece)));
/** The same next to the box for a game. How many new pieces he'll make isn't known yet, so it says what each one takes. */
export const gameAskLine = (c: Pick<Chest, "daily" | "extra" | "fills_at">, change: boolean) => {
  const n = inChest(c), price = gameBase(change), what = change ? "A change" : "A new game", room = roomForNew(n, change);
  if (n < price) return tooFew(what, price, n, c);
  const each = `${what} takes ${price} shards, and each new piece ${SHARDS.newPiece} more.`;
  return `${each} ${room === MAX_NEW ? `You have ${count(n)}.` : room ? `Your ${n} are enough for ${room} new ${room === 1 ? "piece" : "pieces"}.` : `Your ${n} aren't enough for a new piece.`}`;
};

/** Why the coach or a guide has to wait. */
export const helpNotNow = (price: number, c: Pick<Chest, "fills_at">) =>
  `That takes ${price} ${price === 1 ? "shard" : "shards"}. ${whenMore(c)}`.trim();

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
/** The chest filled up again, and who from: the chest that everybody shares. */
export const fillLine = (c: Pick<Chest, "filled" | "daily" | "size" | "low">) =>
  c.filled ? { got: `+${count(c.filled)} shards`, why: `From the community chest. ${c.daily >= c.size ? "Yours is full again." : c.low ? "It's low, so everyone gets the same part for now." : "Yours filled up a little."}` } : null;

/** What takes shards, in one list for every place that says it. */
export const PRICES = [
  { what: "Have the Wizard make a new piece", n: SHARDS.newPiece },
  { what: "Have him make a new game", n: SHARDS.game, line: "Plus the new pieces he makes for it" },
  { what: "Each new piece in a game", n: SHARDS.newPiece },
  { what: "Have him change a piece or a game", n: SHARDS.ask, line: "Each time you ask" },
  { what: "Have a picture or a cover drawn", n: SHARDS.drawing, line: "Or a picture changed" },
  { what: "Ask the coach about a game", n: SHARDS.coach },
  { what: "Train your computer opponent up a level", n: SHARDS.training, line: "You get them back if it can't get better" },
  { what: "Each message that tells it how to play", n: SHARDS.training },
  { what: "Have a game's guide written again", n: SHARDS.guide },
  { what: "Have a line or an emoji picked for you", n: SHARDS.small },
  { what: "Use a picture of your own", n: SHARDS.picture },
] as const;
export const FREE = "Playing, building by hand, the Wizard's ready answers, saving and sharing are free.";
/** What gives shards. A new reward is one more line. */
export const SHARD_REWARDS = [
  { what: "Your chest fills back up to the top every week", line: `${SHARDS.days} days after you first use some` },
  { what: "Share your first piece or game from the Wizard", n: FIRST_SHARE.shards, line: "Once" },
  { what: "Bring a friend", n: FRIEND.shards, line: `They join from your link and finish a game. They get ${FRIEND.shards} too. Up to ${FRIEND.month} friends a month.` },
  ...(Date.now() < EARLY.until ? [{ what: "Join before 2027", n: EARLY.shards, line: "Our thank you for being here early" }] : []),
  { what: "Reach a new level", line: `+${levelShards(2)} for level 2, +${levelShards(3)} for level 3, and ${LEVEL_STEP} more each time` },
  { what: "Earn a badge", n: BADGE_SHARDS, line: "Once for each badge" },
  ...RAID_SHARDS.map((r) => ({ what: `Win Dungeon Raid on ${r.level}`, n: r.shards, line: "Once" })),
];
