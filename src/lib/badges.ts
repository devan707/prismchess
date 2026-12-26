import type { Design } from "@/game/types";
import bell from "@/assets/badges/bell.svg";
import krampus from "@/assets/badges/krampus.svg";
import goldChest from "@/assets/badges/gold-chest.webp";
import santa from "@/assets/badges/santa.svg";
import silverChest from "@/assets/badges/silver-chest.webp";
import woodChest from "@/assets/badges/wood-chest.webp";

/** Something a player earned. It shows on their page and by their name in the forum.
 *  A new one is a line here plus a row in the `badges` table, under the same id. */
export interface Badge {
  id: string;
  name: string;
  /** The name inside a sentence: "Keep the jingle bell". */
  called: string;
  /** Where it's from, under the name. */
  line: string;
  picture: string;
}

const CHRISTMAS = "Christmas 2026";
export const BADGES: Badge[] = [
  { id: "christmas-2026-santa", name: "Santa", called: "Santa", line: CHRISTMAS, picture: santa },
  { id: "christmas-2026-krampus", name: "Krampus", called: "Krampus", line: CHRISTMAS, picture: krampus },
  { id: "christmas-2026-bell", name: "Jingle bell", called: "the jingle bell", line: CHRISTMAS, picture: bell },
  // Won in Chess Quests, one for each level. See src/quests/quests.ts. A new level only adds a line and a row.
  { id: "dungeon-raid-easy", name: "Wood chest", called: "the wood chest", line: "Dungeon Raid, Easy", picture: woodChest },
  { id: "dungeon-raid-normal", name: "Silver chest", called: "the silver chest", line: "Dungeon Raid, Medium", picture: silverChest },
  { id: "dungeon-raid-hard", name: "Gold chest", called: "the gold chest", line: "Dungeon Raid, Hard", picture: goldChest },
];

/** The badges behind these ids, without any this version doesn't know. */
export const badgesOf = (ids: readonly string[] | undefined): Badge[] =>
  (ids ?? []).flatMap((id) => BADGES.find((b) => b.id === id) ?? []);

export const badgeOf = (id: string | null | undefined): Badge | null => BADGES.find((b) => b.id === id) ?? null;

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
