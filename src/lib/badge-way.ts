import type { Badge, BadgeGroup } from "@/lib/badges";
import { QUESTS } from "@/quests/quests";

const WAY: Partial<Record<BadgeGroup, { to: string; label: string }>> = {
  Playing: { to: "/lobby", label: "Play a game" },
  Making: { to: "/create", label: "Make something" },
  Community: { to: "/discover", label: "Open Community" },
  Quests: { to: "/lobby", label: "Play a quest" },
  Limited: { to: "/lobby", label: "Play a game" },
  Secret: { to: "/lobby", label: "Play a game" },
};

/** Where to go for a badge. */
export function wayTo(badge: Badge): { to: string; label: string } | undefined {
  if (badge.id === "found-a-bug") return { to: "/help", label: "Report a bug" };
  const quest = badge.group === "Quests" ? QUESTS.find((q) => badge.id.startsWith(`${q.id}-`)) : undefined;
  return quest ? { to: `/quests/${quest.id}`, label: `Play ${quest.name}` } : WAY[badge.group];
}
