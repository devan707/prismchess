/** Showcase: games and pieces on Prism Chess, games on other sites, and ideas that aren't a game yet. */
export const STAGES = [
  { stage: "here", label: "On Prism Chess", chip: "Playable here" },
  { stage: "elsewhere", label: "On another site", chip: "On another site" },
  { stage: "idea", label: "Rules or a prototype", chip: "Still an idea" },
] as const;
export type Stage = (typeof STAGES)[number]["stage"];

/** What a Showcase post has besides its words. Everything is null in the other sections. */
export interface ShowcaseBits {
  stage: string | null;
  outside_url: string | null;
  made_by: string | null;
  missing_rule: string | null;
  test_question: string | null;
  adaptation_note: string | null;
}
interface Shares { shared_game_id?: string | null; shared_piece_id?: string | null; shared_builtin_id?: string | null; shared_design_name?: string | null }

/** There's something in it that can be played here. */
export const playableHere = (t: Shares) => !!(t.shared_game_id || t.shared_piece_id || t.shared_builtin_id || t.shared_design_name);

/** A game from elsewhere and an idea reach the Community feed once there's something to play here, even one
 *  piece of it. Or when the team features them. Every other post is in the feed as always. */
export const inFeed = (t: Shares & { stage?: string | null; is_featured?: boolean | null }) =>
  !t.stage || t.stage === "here" || !!t.is_featured || playableHere(t);

export const chipsOf = (t: { stage: string | null; playable: boolean; test_question: string | null }): string[] => {
  if (!t.stage) return [];
  const own = STAGES.find((s) => s.stage === t.stage)?.chip;
  return [...new Set([t.playable ? STAGES[0].chip : null, t.stage === "here" ? null : own, t.test_question ? "Wants testers" : null])].filter((x): x is string => !!x);
};
