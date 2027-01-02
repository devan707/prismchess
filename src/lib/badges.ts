import type { Design } from "@/game/types";
import bell from "@/assets/badges/bell.svg";
import krampus from "@/assets/badges/krampus.svg";
import bronzeLock from "@/assets/badges/bronze-lock.webp";
import silverLock from "@/assets/badges/silver-lock.webp";
import goldLock from "@/assets/badges/gold-lock.webp";
import bronzeWhistle from "@/assets/badges/bronze-whistle.webp";
import silverWhistle from "@/assets/badges/silver-whistle.webp";
import goldWhistle from "@/assets/badges/gold-whistle.webp";
import bronzeHalberd from "@/assets/badges/bronze-halberd.webp";
import silverHalberd from "@/assets/badges/silver-halberd.webp";
import goldHalberd from "@/assets/badges/gold-halberd.webp";
import bronzeCrown from "@/assets/badges/bronze-crown.webp";
import silverCrown from "@/assets/badges/silver-crown.webp";
import goldCrown from "@/assets/badges/gold-crown.webp";
import crystalCrown from "@/assets/badges/crystal-crown.webp";
import bronzePrisms from "@/assets/badges/bronze-prisms.webp";
import silverPrisms from "@/assets/badges/silver-prisms.webp";
import goldPrisms from "@/assets/badges/gold-prisms.webp";
import crystalPrisms from "@/assets/badges/crystal-prisms.webp";
import crystalChest from "@/assets/badges/crystal-chest.webp";
import goldChest from "@/assets/badges/gold-chest.webp";
import bronzeHelm from "@/assets/badges/bronze-helm.webp";
import bronzeKey from "@/assets/badges/bronze-key.webp";
import bronzeShield from "@/assets/badges/bronze-shield.webp";
import silverHelm from "@/assets/badges/silver-helm.webp";
import silverKey from "@/assets/badges/silver-key.webp";
import silverShield from "@/assets/badges/silver-shield.webp";
import goldHelm from "@/assets/badges/gold-helm.webp";
import goldKey from "@/assets/badges/gold-key.webp";
import goldShield from "@/assets/badges/gold-shield.webp";
import santa from "@/assets/badges/santa.svg";
import silverChest from "@/assets/badges/silver-chest.webp";
import woodChest from "@/assets/badges/wood-chest.webp";
import firstGame from "@/assets/badges/first-game.webp";
import firstWin from "@/assets/badges/first-win.webp";
import tenWins from "@/assets/badges/ten-wins.webp";
import fiftyWins from "@/assets/badges/fifty-wins.webp";
import streak from "@/assets/badges/long-win-streak.webp";
import pawnMate from "@/assets/badges/checkmate-with-a-pawn.webp";
import beatHard from "@/assets/badges/beat-hard-computer.webp";
import everySet from "@/assets/badges/tried-every-set.webp";
import firstPiece from "@/assets/badges/first-custom-piece.webp";
import firstShare from "@/assets/badges/made-a-game.webp";
import by10 from "@/assets/badges/game-played-by-others.webp";
import by100 from "@/assets/badges/played-by-100.webp";
import tenPieces from "@/assets/badges/ten-pieces.webp";
import firstSpell from "@/assets/badges/first-spell.webp";
import painted from "@/assets/badges/painted.webp";
import remixed from "@/assets/badges/remixed.webp";
import firstComment from "@/assets/badges/first-comment.webp";
import fiveReplies from "@/assets/badges/topic-five-replies.webp";
import friendInvited from "@/assets/badges/invited-a-friend.webp";
import bugFound from "@/assets/badges/found-a-bug.webp";
import early from "@/assets/badges/early-adopter.webp";
import quickMate from "@/assets/badges/quick-mate.webp";
import longHaul from "@/assets/badges/long-haul.webp";
import stalemate from "@/assets/badges/stalemate.webp";
import lightKeeper from "@/assets/badges/light-keeper.webp";

/** Something a player earned. It shows on their page.
 *  A new one is a line here plus a row in the `badges` table, under the same id. One that is
 *  given by itself also has a rule in `earned_badges` in the database, with the same goal. */
export interface Badge {
  id: string;
  name: string;
  /** The name inside a sentence: "Keep the jingle bell". */
  called: string;
  /** Where it's from or how to get it, under the name. */
  line: string;
  picture: string;
  /** Its part of the badges page. */
  group: BadgeGroup;
  /** What it counts and how much of it. From 5 up, the page shows how far along you are. */
  count?: BadgeCount;
  goal?: number;
  /** Rare ones also show beside the player's name. */
  byName?: boolean;
  /** Nobody can get it yet, so it shows only to who has it. Take this off when giving opens. */
  waits?: boolean;
  /** Only one of these can be had, so they count as one badge. */
  oneOf?: string;
}

export const BADGE_GROUPS = ["Playing", "Making", "Community", "Quests", "Limited", "Secret"] as const;
export type BadgeGroup = (typeof BADGE_GROUPS)[number];
/** What the database counts for them, in `badge_counts`. */
export type BadgeCount =
  | "games" | "wins" | "streak" | "pawn_mates" | "hard_wins" | "sets" | "pieces" | "spells" | "drawings" | "shared_games" | "people" | "remixes"
  | "comments" | "answers" | "friends" | "early" | "quick_mates" | "long_games" | "stalemates";

const CHRISTMAS = "Christmas 2026";
const xmas = { line: CHRISTMAS, group: "Limited", byName: true, oneOf: CHRISTMAS } as const;
const chest = { group: "Quests", byName: true } as const;
export const BADGES: Badge[] = [
  { id: "first-game", name: "First game", called: "the First game badge", line: "Finish a game", picture: firstGame, group: "Playing", count: "games", goal: 1 },
  { id: "first-win", name: "First win", called: "the First win badge", line: "Win a game", picture: firstWin, group: "Playing", count: "wins", goal: 1 },
  { id: "ten-wins", name: "10 wins", called: "the 10 wins badge", line: "Win 10 games", picture: tenWins, group: "Playing", count: "wins", goal: 10 },
  { id: "fifty-wins", name: "50 wins", called: "the 50 wins badge", line: "Win 50 games", picture: fiftyWins, group: "Playing", count: "wins", goal: 50 },
  { id: "long-win-streak", name: "5 in a row", called: "the 5 in a row badge", line: "Win 5 games straight", picture: streak, group: "Playing", count: "streak", goal: 5 },
  { id: "checkmate-with-a-pawn", name: "Pawn mate", called: "the Pawn mate badge", line: "Checkmate with a pawn", picture: pawnMate, group: "Playing", count: "pawn_mates", goal: 1 },
  { id: "beat-hard-computer", name: "Beat Hard", called: "the Beat Hard badge", line: "Beat the computer on Hard", picture: beatHard, group: "Playing", count: "hard_wins", goal: 1 },
  { id: "tried-every-set", name: "Every set", called: "the Every set badge", line: "Finish a game with every chess set", picture: everySet, group: "Playing", count: "sets" },
  { id: "first-custom-piece", name: "First piece", called: "the First piece badge", line: "Make your own piece", picture: firstPiece, group: "Making", count: "pieces", goal: 1 },
  { id: "first-spell", name: "First spell", called: "the First spell badge", line: "Save a piece the Wizard made", picture: firstSpell, group: "Making", count: "spells", goal: 1 },
  { id: "painted", name: "Painted", called: "the Painted badge", line: "Save a piece with a picture the Wizard drew", picture: painted, group: "Making", count: "drawings", goal: 1 },
  { id: "ten-pieces", name: "10 pieces", called: "the 10 pieces badge", line: "Make 10 pieces", picture: tenPieces, group: "Making", count: "pieces", goal: 10 },
  { id: "made-a-game", name: "First share", called: "the First share badge", line: "Share a game you made", picture: firstShare, group: "Making", count: "shared_games", goal: 1 },
  { id: "game-played-by-others", name: "Played by 10", called: "the Played by 10 badge", line: "10 people play your game", picture: by10, group: "Making", count: "people", goal: 10 },
  { id: "played-by-100", name: "Played by 100", called: "the Played by 100 badge", line: "100 people play your game", picture: by100, group: "Making", count: "people", goal: 100 },
  { id: "remixed", name: "Remixed", called: "the Remixed badge", line: "Someone remixes your work", picture: remixed, group: "Making", count: "remixes", goal: 1 },
  { id: "first-comment", name: "First comment", called: "the First comment badge", line: "Leave a comment", picture: firstComment, group: "Community", count: "comments", goal: 1 },
  { id: "topic-five-replies", name: "5 replies", called: "the 5 replies badge", line: "Start a thread that gets 5 replies", picture: fiveReplies, group: "Community", count: "answers", goal: 5 },
  { id: "invited-a-friend", name: "Friend invited", called: "the Friend invited badge", line: "Play a friend you invited", picture: friendInvited, group: "Community", count: "friends", goal: 1 },
  { id: "found-a-bug", name: "Bug found", called: "the Bug found badge", line: "Report a bug that we fix", picture: bugFound, group: "Community" },
  { id: "light-keeper", name: "Light keeper", called: "the Light keeper badge", line: "Give to the community chest", picture: lightKeeper, group: "Community" },
  // Won in Chess Quests, one for each level. See src/quests/quests.ts. A new level only adds a line and a row.
  { id: "the-escape-easy", name: "Bronze key", called: "the bronze key", line: "The Escape, Easy", picture: bronzeKey, ...chest },
  { id: "the-escape-normal", name: "Silver key", called: "the silver key", line: "The Escape, Medium", picture: silverKey, ...chest },
  { id: "the-escape-hard", name: "Gold key", called: "the gold key", line: "The Escape, Hard", picture: goldKey, ...chest },
  { id: "the-road-easy", name: "Bronze shield", called: "the bronze shield", line: "The Road, Easy", picture: bronzeShield, ...chest },
  { id: "the-road-normal", name: "Silver shield", called: "the silver shield", line: "The Road, Medium", picture: silverShield, ...chest },
  { id: "the-road-hard", name: "Gold shield", called: "the gold shield", line: "The Road, Hard", picture: goldShield, ...chest },
  { id: "the-gate-easy", name: "Bronze helm", called: "the bronze helm", line: "The Gate, Easy", picture: bronzeHelm, ...chest },
  { id: "the-gate-normal", name: "Silver helm", called: "the silver helm", line: "The Gate, Medium", picture: silverHelm, ...chest },
  { id: "the-gate-hard", name: "Gold helm", called: "the gold helm", line: "The Gate, Hard", picture: goldHelm, ...chest },
  { id: "dungeon-raid-easy", name: "Wood chest", called: "the wood chest", line: "Dungeon Raid, Easy", picture: woodChest, ...chest },
  { id: "dungeon-raid-normal", name: "Silver chest", called: "the silver chest", line: "Dungeon Raid, Medium", picture: silverChest, ...chest },
  { id: "dungeon-raid-hard", name: "Gold chest", called: "the gold chest", line: "Dungeon Raid, Hard", picture: goldChest, ...chest },
  { id: "dungeon-raid-impossible", name: "Crystal chest", called: "the crystal chest", line: "Dungeon Raid, Impossible", picture: crystalChest, ...chest },
  { id: "the-locked-hall-easy", name: "Bronze lock", called: "the bronze lock", line: "The Locked Hall, Easy", picture: bronzeLock, ...chest },
  { id: "the-locked-hall-normal", name: "Silver lock", called: "the silver lock", line: "The Locked Hall, Medium", picture: silverLock, ...chest },
  { id: "the-locked-hall-hard", name: "Gold lock", called: "the gold lock", line: "The Locked Hall, Hard", picture: goldLock, ...chest },
  { id: "the-courtyard-easy", name: "Bronze whistle", called: "the bronze whistle", line: "The Courtyard, Easy", picture: bronzeWhistle, ...chest },
  { id: "the-courtyard-normal", name: "Silver whistle", called: "the silver whistle", line: "The Courtyard, Medium", picture: silverWhistle, ...chest },
  { id: "the-courtyard-hard", name: "Gold whistle", called: "the gold whistle", line: "The Courtyard, Hard", picture: goldWhistle, ...chest },
  { id: "the-doorkeepers-easy", name: "Bronze halberd", called: "the bronze halberd", line: "The Doorkeepers, Easy", picture: bronzeHalberd, ...chest },
  { id: "the-doorkeepers-normal", name: "Silver halberd", called: "the silver halberd", line: "The Doorkeepers, Medium", picture: silverHalberd, ...chest },
  { id: "the-doorkeepers-hard", name: "Gold halberd", called: "the gold halberd", line: "The Doorkeepers, Hard", picture: goldHalberd, ...chest },
  { id: "the-throne-room-easy", name: "Bronze crown", called: "the bronze crown", line: "The Throne Room, Easy", picture: bronzeCrown, ...chest },
  { id: "the-throne-room-normal", name: "Silver crown", called: "the silver crown", line: "The Throne Room, Medium", picture: silverCrown, ...chest },
  { id: "the-throne-room-hard", name: "Gold crown", called: "the gold crown", line: "The Throne Room, Hard", picture: goldCrown, ...chest },
  { id: "the-throne-room-impossible", name: "Crystal crown", called: "the crystal crown", line: "The Throne Room, Impossible", picture: crystalCrown, ...chest },
  { id: "the-roof-easy", name: "Bronze prisms", called: "the bronze prisms", line: "The Roof, Easy", picture: bronzePrisms, ...chest },
  { id: "the-roof-normal", name: "Silver prisms", called: "the silver prisms", line: "The Roof, Medium", picture: silverPrisms, ...chest },
  { id: "the-roof-hard", name: "Gold prisms", called: "the gold prisms", line: "The Roof, Hard", picture: goldPrisms, ...chest },
  { id: "the-roof-impossible", name: "Crystal prisms", called: "the crystal prisms", line: "The Roof, Impossible", picture: crystalPrisms, ...chest },
  { id: "christmas-2026-santa", name: "Santa", called: "Santa", picture: santa, ...xmas },
  { id: "christmas-2026-krampus", name: "Krampus", called: "Krampus", picture: krampus, ...xmas },
  { id: "christmas-2026-bell", name: "Jingle bell", called: "the jingle bell", picture: bell, ...xmas },
  { id: "early-adopter", name: "Joined in 2026", called: "the Joined in 2026 badge", line: "One of the first players", picture: early, group: "Limited", count: "early", goal: 1 },
  // Nobody sees these before they have them.
  { id: "quick-mate", name: "Quick mate", called: "the Quick mate badge", line: "Checkmate within 10 moves", picture: quickMate, group: "Secret", count: "quick_mates", goal: 1 },
  { id: "long-haul", name: "Long haul", called: "the Long haul badge", line: "Finish a game of 100 moves", picture: longHaul, group: "Secret", count: "long_games", goal: 1 },
  { id: "stalemate", name: "Stalemate", called: "the Stalemate badge", line: "End a game in stalemate", picture: stalemate, group: "Secret", count: "stalemates", goal: 1 },
];

/** The badges behind these ids, without any this version doesn't know. */
export const badgesOf = (ids: readonly string[] | undefined): Badge[] =>
  (ids ?? []).flatMap((id) => BADGES.find((b) => b.id === id) ?? []);

/** What shows beside a player's name: the badge they feature, then their newest rare ones. */
export function nameBadges(ids: readonly string[] | undefined, featured?: string | null, most = 3): Badge[] {
  const all = badgesOf(ids).reverse();
  const first = all.find((b) => b.id === featured);
  return [...(first ? [first] : []), ...all.filter((b) => b.byName && b !== first)].slice(0, most);
}

/** The one badge where there's room for one, such as beside the board. */
export const shownBadge = (ids: readonly string[] | undefined, featured?: string | null): Badge | null => nameBadges(ids, featured, 1)[0] ?? null;

export const badgeOf = (id: string | null | undefined): Badge | null => BADGES.find((b) => b.id === id) ?? null;

/** What the badges page shows this player: everything there is, without the limited ones they
 *  can't get any more. Christmas is one badge, whichever of the three they picked. */
export function badgePage(mine: readonly string[], now = new Date()): { badge: Badge; have: boolean }[] {
  const day = dayOf(now);
  const open = (b: Badge) => !b.oneOf || GIFTS.some((g) => g.badges[0] === b.id && day >= g.from && day <= g.to);
  return BADGES.flatMap((badge): { badge: Badge; have: boolean }[] => {
    if (mine.includes(badge.id)) return [{ badge, have: true }];
    if (badge.waits) return [];
    if (badge.oneOf && BADGES.some((b) => b.oneOf === badge.oneOf && mine.includes(b.id))) return [];
    if (badge.group === "Limited" && !(badge.oneOf && open(badge))) return [];
    return [{ badge, have: false }];
  });
}

/** How far along a badge is. Null for one that can't be counted. `sets` is how many chess sets there are. */
export function progressOf(badge: Badge, counts: Partial<Record<BadgeCount, number>>, sets: number): { done: number; goal: number } | null {
  if (!badge.count) return null;
  const goal = badge.count === "sets" ? sets : badge.goal ?? 1;
  return { done: Math.min(counts[badge.count] ?? 0, goal), goal };
}

/** The one to go for: the furthest along of those already begun, or else the first that's left. */
export function closestBadge(page: { badge: Badge; have: boolean }[], counts: Partial<Record<BadgeCount, number>>, sets: number): Badge | null {
  const left = page.filter((x) => !x.have && x.badge.count && x.badge.group !== "Secret").map(({ badge }) => {
    const p = progressOf(badge, counts, sets)!;
    return { badge, part: p.done / p.goal };
  });
  return left.length ? left.reduce((best, x) => (x.part > best.part ? x : best)).badge : null;
}

/** A present for finishing a game in its days. The player keeps one of its badges.
 *  `claim_badge` in the database has the final say on which badges and when. */
export interface Gift {
  id: string;
  /** First and last day on the player's own calendar. */
  from: string;
  to: string;
  badges: string[];
  /** What the present says it's for. */
  line: string;
  /** Pieces that stand on the board in its game, and together in no other. That way a saved
   *  copy, an online game and a challenge count without anything stored on them. */
  pieces: string[];
}

export const GIFTS: Gift[] = [
  {
    id: "christmas-2026",
    from: "2026-12-25",
    to: "2027-01-01",
    badges: ["christmas-2026-santa", "christmas-2026-krampus", "christmas-2026-bell"],
    line: "For finishing the Christmas game.",
    pieces: ["u:snowman", "u:bell-horse"],
  },
];

const dayOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The present this game brings today, or null. */
export function giftFor(design: Pick<Design, "placements">, now = new Date()): Gift | null {
  const day = dayOf(now);
  const onBoard = new Set((design.placements ?? []).map((p) => p.pieceId));
  return GIFTS.find((g) => day >= g.from && day <= g.to && g.pieces.every((id) => onBoard.has(id))) ?? null;
}

/** Won, lost and drawn all count. Giving up right away doesn't. */
export const wasPlayed = (moves: number, reason: string | null | undefined): boolean =>
  moves > 0 && (reason !== "resign" || moves >= 10);

// What someone without an account picked waits on their device until they have one.
const KEY = (gift: string) => `pc:badge:${gift}`;

export function waitingPick(gift: Gift): Badge | null {
  try {
    const id = localStorage.getItem(KEY(gift.id));
    return id && gift.badges.includes(id) ? badgeOf(id) : null;
  } catch {
    return null;
  }
}

/** False when this browser won't store anything, so nothing is promised that can't be kept. */
export function setWaitingPick(gift: Gift, badge: string | null): boolean {
  try {
    if (badge) localStorage.setItem(KEY(gift.id), badge);
    else localStorage.removeItem(KEY(gift.id));
    return true;
  } catch {
    return false;
  }
}

/** The first pick waiting on this device, whatever it was for. */
export function anyWaitingPick(): { gift: Gift; badge: Badge } | null {
  for (const gift of GIFTS) {
    const badge = waitingPick(gift);
    if (badge) return { gift, badge };
  }
  return null;
}
