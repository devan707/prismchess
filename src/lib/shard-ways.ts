import { badgeOf, badgePage, progressOf, type Badge, type BadgeCount } from "@/lib/badges";
import { wayTo } from "@/lib/badge-way";
import { toNext } from "@/lib/levels";
import { FIRST_SHARE, FRIEND, levelShards, SHARDS, shardsFor } from "@/lib/shards";
import { chestId, LEVEL_NAMES, levelsOf, QUESTS, type Level } from "@/quests/quests";
import { closedBy } from "@/quests/realms";

/** What we know of a player when their shards run low. */
export interface Stand {
  points: number;
  level: number;
  badges: readonly string[];
  counts: Partial<Record<BadgeCount, number>>;
  /** How many chess sets there are. */
  sets: number;
  /** They haven't shared anything of the Wizard's yet. */
  toShare?: boolean;
  /** Shards they have left. */
  shards: number;
}
/** One way to more shards: what to do, what it brings, and where a tap goes. */
export interface Way {
  kind: "level" | "badge" | "quest" | "friend" | "share";
  what: string;
  line?: string;
  shards: number;
  /** Where it happens. A friend gets a link instead. */
  to?: string;
  search?: Record<string, string>;
  badge?: Badge;
  /** About how many minutes it takes. Only for the order. */
  minutes: number;
}

/** Minutes for one of each. What others have to do for them isn't here, and neither is what takes shards. */
const EACH: Partial<Record<BadgeCount, number>> = { comments: 1, pieces: 4, games: 5, shared_games: 6, sets: 6, wins: 8, streak: 9, pawn_mates: 15, hard_wins: 30 };
const QUEST: Record<Level, number> = { easy: 14, normal: 25, hard: 45, impossible: 90 };

function closestLevel({ points, level }: Stand): Way[] {
  const next = toNext(points, level);
  if (!next?.left) return [];
  // A day's play and one shared piece are about 30 points, so a long way takes days.
  return [{ kind: "level", what: `${next.left.toLocaleString("en-US")} ${next.left === 1 ? "point" : "points"} to level ${next.next}`, line: "See what gives points", shards: levelShards(next.next), to: "/points", search: { show: "points" }, minutes: next.left <= 30 ? next.left : next.left * 10 }];
}

function closestBadge({ badges, counts, sets }: Stand, sharing: boolean): Way[] {
  return badgePage(badges).flatMap(({ badge, have }): Way[] => {
    // Sharing something is there already.
    if (sharing && badge.count === "shared_games") return [];
    const each = !have && badge.group !== "Secret" && badge.count && EACH[badge.count];
    if (!each) return [];
    const { done, goal } = progressOf(badge, counts, sets)!;
    // Wins in a row start over, so the ones from before don't count.
    const left = badge.count === "streak" ? goal : goal - done;
    if (left <= 0) return [];
    return [{ kind: "badge", what: badge.line, line: goal > 1 && done > 0 && badge.count !== "streak" ? `${done} of ${goal} so far` : `${badge.name} badge`, shards: shardsFor(badge.id), to: wayTo(badge)?.to, badge, minutes: each * left }];
  }).sort(quickest).slice(0, 1);
}

/** The next level of Dungeon Raid, because it brings the most, and then of the others that are open to them. */
function nextQuest({ badges }: Stand): Way[] {
  const won = (q: string, l: Level) => badges.includes(chestId(q, l));
  const begun = QUESTS.filter((q) => levelsOf(q.id).some((l) => won(q.id, l))).map((q) => q.id);
  const all = QUESTS.filter((q) => !closedBy(q.id, begun)).flatMap((q): Way[] => {
    const level = levelsOf(q.id).find((l) => !won(q.id, l));
    if (!level) return [];
    const id = chestId(q.id, level);
    return [{ kind: "quest", what: `Win ${q.name} on ${LEVEL_NAMES[level]}`, line: "Once", shards: shardsFor(id), to: `/quests/${q.id}`, badge: badgeOf(id) ?? undefined, minutes: QUEST[level] }];
  });
  return all.sort((a, b) => b.shards / b.minutes - a.shards / a.minutes).slice(0, 1);
}

const quickest = (a: Way, b: Way) => a.minutes - b.minutes || b.shards - a.shards;

/** The quickest ways for this player to get more, one of a kind. */
export function waysToMore(me: Stand, n = 3): Way[] {
  // Something of his to share, or enough left to ask him for it.
  const made = (me.counts.spells ?? 0) > 0, share = !!me.toShare && (made || me.shards >= SHARDS.newPiece);
  return [
    ...closestLevel(me), ...closestBadge(me, share), ...nextQuest(me),
    { kind: "friend" as const, what: "Bring a friend", line: `You both get ${FRIEND.shards} once they finish a game`, shards: FRIEND.shards, minutes: 20 },
    ...(share ? [{ kind: "share" as const, what: made ? "Share a piece the Wizard made you" : "Make a piece with the Wizard and share it", line: "The first time", shards: FIRST_SHARE.shards, to: "/create", minutes: made ? 2 : 6 }] : []),
  ].sort(quickest).slice(0, n);
}
