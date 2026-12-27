import { BUILTIN_GAMES } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import type { Post } from "@/lib/post";
import { questOf } from "@/quests/quests";

/** Whether people rate this: a game someone shared, one of ours, or a quest. Not normal chess,
 *  which nobody here made, and not a piece. */
export const canRate = (p: Pick<Post, "kind" | "id">): boolean =>
  p.kind === "game" || (p.kind === "builtin" && p.id !== STANDARD_ID && (BUILTIN_GAMES.some((g) => g.id === p.id) || !!questOf(p.id)));

/** What went wrong, for one or two prisms. The same ids are in the database. */
export const WHY = { broken: "Something didn't work", unclear: "Hard to follow", hard: "Too hard", taste: "Not for me" } as const;
export type Why = keyof typeof WHY;
export const NOTE_LENGTH = 500;

/** What to ask after a rating. A good or middling one is worth telling everyone about, a low
 *  one is only for whoever can do something about it. */
export function askAfter(prisms: number): { question: string; hint: string; quiet: boolean } {
  if (prisms >= 4) return { question: "What was your favorite moment?", hint: "Tell the others about it", quiet: false };
  if (prisms === 3) return { question: "What would make it better?", hint: "An idea, or a rule you'd change", quiet: false };
  return { question: "What went wrong?", hint: "Say more, if you like", quiet: true };
}

/** A score says something once enough people gave one. Until then a game is new, not bad. */
export const ENOUGH = 5;
export interface Score { count: number; sum: number }
export const scoreOf = (s: Score): string | null => (s.count >= ENOUGH ? (Math.round((s.sum / s.count) * 10) / 10).toFixed(1) : null);
