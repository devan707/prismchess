/** The four beside the heart. All kind on purpose, and nobody can add their own.
 *  The database takes only these: forum_reactions. */
export const REACTIONS = [
  { code: "clap", face: "👏", name: "Well played" },
  { code: "fire", face: "🔥", name: "Great" },
  { code: "think", face: "🤔", name: "Hmm" },
  { code: "wow", face: "😮", name: "Wow" },
] as const;
export type ReactionCode = (typeof REACTIONS)[number]["code"];
export type ReactionCounts = Partial<Record<ReactionCode, number>>;

/** What a post carries: how many of each, and which are mine. */
export interface Reacted { reactions: ReactionCounts; mine: ReactionCode[] }

export const isReaction = (x: unknown): x is ReactionCode => REACTIONS.some((r) => r.code === x);

/** Only the four, only numbers, whatever the row holds. */
export function readCounts(raw: unknown): ReactionCounts {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(REACTIONS.flatMap(({ code }) => (typeof from[code] === "number" && from[code] > 0 ? [[code, from[code]]] : [])));
}

/** One tap: on, or off again. */
export function flip<T extends Reacted>(post: T, code: ReactionCode): T {
  const on = !post.mine.includes(code);
  const n = Math.max(0, (post.reactions[code] ?? 0) + (on ? 1 : -1));
  return { ...post, mine: on ? [...post.mine, code] : post.mine.filter((c) => c !== code), reactions: { ...post.reactions, [code]: n } };
}
