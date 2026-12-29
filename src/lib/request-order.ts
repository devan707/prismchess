export interface Waiting { kind?: string | null; level: number; created_at: string }

/** Which of the players' requests comes first: something broken before every idea, whoever sent it. Then ideas
 *  from higher levels, and what has waited longest. */
export const firstToAnswer = (a: Waiting, b: Waiting) =>
  +(b.kind === "bug") - +(a.kind === "bug") || (a.kind === "bug" ? 0 : b.level - a.level) || a.created_at.localeCompare(b.created_at);
