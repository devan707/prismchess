import { postPictures, videoIn } from "@/lib/post-media";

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

/** Founding makers: for the first 60 days a game from elsewhere goes straight into the feed. Staff start it. */
export interface Special { starts_at: string; ends_at: string }
export const SPECIAL_DAYS = 60;
export const ENOUGH_LIKES = 5;
export const specialOn = (s: Special | null | undefined, now = Date.now()) => !!s && Date.parse(s.starts_at) <= now && now < Date.parse(s.ends_at);

interface Shown { stage?: string | null; is_featured?: boolean | null; created_at?: string | null; like_count?: number | null; pictures?: unknown; body?: string | null }
export const hasMedia = (t: Pick<Shown, "pictures" | "body">) => postPictures(t.pictures).length > 0 || !!videoIn(t.body ?? "").video;

/** The one rule for which posts are in the feed for everyone. Showcase itself always has all of them.
 *  A game from elsewhere and an idea get in with something to play here, with enough likes, or when the
 *  team picks them. During the special a picture or a video is enough, and those posts keep their place. */
export function inFeed(t: Shares & Shown, special: Special | null = null, now = Date.now()): boolean {
  if (!t.stage || t.stage === "here" || t.is_featured || playableHere(t) || (t.like_count ?? 0) >= ENOUGH_LIKES) return true;
  const founding = !!special && Date.parse(special.starts_at) <= now && Date.parse(t.created_at ?? "") < Date.parse(special.ends_at);
  return founding && hasMedia(t);
}

export const chipsOf = (t: { stage: string | null; playable: boolean; test_question: string | null }): string[] => {
  if (!t.stage) return [];
  const own = STAGES.find((s) => s.stage === t.stage)?.chip;
  return [...new Set([t.playable ? STAGES[0].chip : null, t.stage === "here" ? null : own, t.test_question ? "Wants testers" : null])].filter((x): x is string => !!x);
};
