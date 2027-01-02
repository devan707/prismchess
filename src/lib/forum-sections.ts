import { DARK_PRISM_CATEGORY, HELP_CATEGORY, SHOWCASE_CATEGORY, UPDATES_CATEGORY, type PlayerSection } from "@/lib/updates";

/** The forum's topics. Every thread is in one. The database has the same rule, see forum_section(). */
export const FORUM_SECTIONS = [
  { value: "general", label: "General", line: "Chess and anything else" },
  { value: SHOWCASE_CATEGORY, label: "Showcase", line: "Games and pieces to try" },
  { value: "moments", label: "Game moments", line: "Boards from your games" },
  { value: HELP_CATEGORY, label: "Help", line: "Questions, answered first" },
  { value: DARK_PRISM_CATEGORY, label: "Dark Prism", line: "Quests and what's next" },
  { value: UPDATES_CATEGORY, label: "Updates", line: "News from Prism Chess" },
] as const;
export type ForumSection = (typeof FORUM_SECTIONS)[number]["value"];

/** A board from someone's game has a topic of its own, so it doesn't bury the talk. */
export const sectionOf = (t: { category?: string | null; board?: unknown }): ForumSection =>
  FORUM_SECTIONS.find((s) => s.value === t.category)?.value ?? (t.board ? "moments" : "general");
export const sectionLabel = (s: string) => FORUM_SECTIONS.find((x) => x.value === s)?.label ?? "General";

/** What a new thread started from this topic says about where it goes. General and Game moments need no word for it. */
export const startIn = (s?: string): { section?: PlayerSection; add?: "board" } =>
  s === "moments" ? { add: "board" } : s === HELP_CATEGORY || s === DARK_PRISM_CATEGORY || s === SHOWCASE_CATEGORY ? { section: s } : {};

export const FORUM_SORTS = [
  { value: "active", label: "Latest activity" },
  { value: "new", label: "Newest threads" },
  { value: "replies", label: "Most replies" },
  { value: "open", label: "No replies yet" },
] as const;
export type ForumSort = (typeof FORUM_SORTS)[number]["value"];

/** What each topic has in it. A topic nobody posted in isn't there. */
export type SectionCounts = Partial<Record<string, { threads: number; replies: number; last: string }>>;
