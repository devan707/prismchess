import hallCover from "@/assets/quests/the-locked-hall.webp";
import courtyardCover from "@/assets/quests/the-courtyard.webp";
import doorkeepersCover from "@/assets/quests/the-doorkeepers.webp";
import throneCover from "@/assets/quests/the-throne-room.webp";
import roofCover from "@/assets/quests/the-roof.webp";
import cover from "@/assets/quests/dungeon-raid.webp";
import escapeCover from "@/assets/quests/the-escape.webp";
import gateCover from "@/assets/quests/the-gate.webp";
import roadCover from "@/assets/quests/the-road.webp";
import { badgeOf, type Badge } from "@/lib/badges";
import type { Sharing } from "@/lib/social-store";

// Chess Quests: one player against the computer, with a story and a chest to win on each level.
// A new one is a drawing in frame/dungeons.js, an entry here, and its badges.

/** "normal" is Medium on the screen. The id stays, because raids and badges are kept under it. */
export const LEVELS = ["easy", "normal", "hard", "impossible"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Record<Level, string> = { easy: "Easy", normal: "Medium", hard: "Hard", impossible: "Impossible" };

export interface Quest {
  id: string;
  name: string;
  /** One or two short sentences for its card. */
  line: string;
  cover: string;
  /** What there is to win on each level, in one word. */
  prize: string;
  /** The picture for a shared link, name included. */
  share: string;
  /** The levels it has, easiest first. Easy, Medium and Hard when it doesn't say. */
  levels?: readonly Level[];
  /** It has story cards (frame/tales.js): always, or only for somebody who has won the quest named here. */
  tale?: true | string;
}

export const QUESTS: Quest[] = [
  {
    id: "the-escape",
    name: "The Escape",
    line: "You wake up in a cell. Get your sword, free the Princess and get out.",
    cover: escapeCover,
    prize: "key",
    share: "/covers/the-escape.jpg",
    tale: true,
  },
  {
    id: "the-road",
    name: "The Road",
    line: "The hounds are on your trail. Keep to the torchlight, and get everyone across the river.",
    cover: roadCover,
    prize: "shield",
    share: "/covers/the-road.jpg",
    tale: true,
  },
  {
    id: "the-gate",
    name: "The Gate",
    line: "The dead guard the way into the mountain, and they won't stay down.",
    cover: gateCover,
    prize: "helm",
    share: "/covers/the-gate.jpg",
    tale: true,
  },
  {
    id: "dungeon-raid",
    name: "Dungeon Raid",
    line: "Three heroes, one treasure. Steal it from the Lich King and get out alive.",
    cover,
    prize: "chest",
    share: "/covers/dungeon-raid.jpg",
    levels: LEVELS,
    // It was here before the story was, so it stays as it is for everybody who came straight to it.
    tale: "the-gate",
  },
  {
    id: "the-locked-hall",
    name: "The Locked Hall",
    line: "Get all four of you up to the doors, and bring the key.",
    cover: hallCover,
    prize: "lock",
    share: "/covers/the-locked-hall.jpg",
  },
  {
    id: "the-courtyard",
    name: "The Courtyard",
    line: "The Houndmaster stands behind his iron gate. Two hold it open, a third goes in.",
    cover: courtyardCover,
    prize: "whistle",
    share: "/covers/the-courtyard.jpg",
  },
  {
    id: "the-doorkeepers",
    name: "The Doorkeepers",
    line: "Two dead guards hold the throne room doors. Strike them both down.",
    cover: doorkeepersCover,
    prize: "halberd",
    share: "/covers/the-doorkeepers.jpg",
  },
  {
    id: "the-throne-room",
    name: "The Throne Room",
    line: "Bring the king and queen back to their thrones before the sun goes down.",
    cover: throneCover,
    prize: "crown",
    share: "/covers/the-throne-room.jpg",
    levels: LEVELS,
  },
  {
    id: "the-roof",
    name: "The Roof",
    line: "The sorcerer has the Dark Prism, and a storm is coming.",
    cover: roofCover,
    prize: "prisms",
    share: "/covers/the-roof.jpg",
    levels: LEVELS,
  },
];

export const questOf = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id);
/** The levels a quest has, easiest first. Not every quest has Impossible. */
export const levelsOf = (quest: string): readonly Level[] => questOf(quest)?.levels ?? ["easy", "normal", "hard"];

export const chestId = (quest: string, level: Level) => `${quest}-${level}`;
export const chestOf = (quest: string, level: Level): Badge => badgeOf(chestId(quest, level))!;

/** The levels of this quest behind these badge ids. */
export const levelsWon = (quest: string, badges: readonly string[]): Level[] =>
  levelsOf(quest).filter((l) => badges.includes(chestId(quest, l)));

const wonHere = (quest: string) => `pc:won:${quest}`;
/** A win counts for the story right away on this device, whatever becomes of its badge. */
export function rememberWon(quest: string, level: Level) {
  try {
    const before = (localStorage.getItem(wonHere(quest)) ?? "").split(",");
    localStorage.setItem(wonHere(quest), [...new Set([...before, level])].filter(Boolean).join());
  } catch { /* storage blocked */ }
}
/** The badge ids this device saw being won, for when the account can't be reached. */
export function badgesHere(): string[] {
  try {
    return QUESTS.flatMap((q) => {
      const levels = (localStorage.getItem(wonHere(q.id)) ?? "").split(",");
      return levelsOf(q.id).filter((l) => levels.includes(l)).map((l) => chestId(q.id, l));
    });
  } catch { return []; }
}
/** Does this player get the quest's story cards? */
export function taleTold(quest: Quest, badges: readonly string[]): boolean {
  if (typeof quest.tale !== "string") return !!quest.tale;
  if (levelsWon(quest.tale, badges).length) return true;
  try { return !!localStorage.getItem(wonHere(quest.tale)); } catch { return false; }
}

/** What the share box shows for a quest, or for a level somebody just won. It has no post, so the
 *  box leaves the forum out. */
export const sharingOf = (q: Quest, won?: Level): Sharing => ({
  name: q.name,
  path: `/quests/${q.id}`,
  image: q.share,
  text: won ? `I won ${chestOf(q.id, won).called} in ${q.name} on Prism Chess. Can you?` : undefined,
});

// ── The raid somebody is in, kept on this device by the quest's page ────────
export const savedAt = (quest: string) => `pc:quest:${quest}`;

/** A finished attempt still counts as having played, unlike merely opening a level. */
export function hasPlayedQuest(quest: string): boolean {
  try {
    const save = JSON.parse(localStorage.getItem(savedAt(quest)) ?? "null");
    return Array.isArray(save?.past) && save.past.length > 0;
  } catch { return false; }
}

/** The level of a kept raid. Hard became Impossible when an easier Hard came, so a raid begun before
 *  that (nothing under `v`) goes on as Impossible: the same enemies and the same clock. The page does this too. */
function levelSaved(quest: string, s: { level?: Level; v?: number }): Level | null {
  const has = levelsOf(quest);
  if (s.level === "hard" && !s.v && has.includes("impossible")) return "impossible";
  return s.level && has.includes(s.level) ? s.level : null;
}

/** The raid to carry on with: its level and the turn it's on. Null for one that hasn't begun or is over. */
export function underway(quest: string): { level: Level; turn: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(savedAt(quest)) ?? "null");
    if (!Array.isArray(s?.past) || !s.past.length || s.over) return null;
    const level = levelSaved(quest, s);
    return level && { level, turn: Math.floor(s.past.length / 2) + 1 };
  } catch {
    return null;
  }
}

/** Dungeon Raid was a private game first. A raid begun there carries on here. */
export function bringOldRaid(quest: string) {
  try {
    if (quest !== "dungeon-raid" || localStorage.getItem(savedAt(quest))) return;
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("pc:own:")) continue;
      const raid = JSON.parse(localStorage.getItem(key) ?? "null")?.["dungeon-raid-1"];
      if (typeof raid === "string") return localStorage.setItem(savedAt(quest), raid);
    }
  } catch { /* storage blocked, or not ours */ }
}
