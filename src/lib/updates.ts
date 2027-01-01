import { isOwnArtUrl } from "@/lib/art-url";

/** The kinds of post the team makes in the forum's Updates section. */
export const UPDATES_CATEGORY = "updates";
/** The forum section about the realm. Players can start topics in it, see check_forum_post in the database. */
export const DARK_PRISM_CATEGORY = "dark-prism";

/** Where players ask questions that others may have too. They can start topics in it as well. */
export const HELP_CATEGORY = "help";
/** Where anyone shows a chess game or piece they made, here or anywhere else. See src/lib/showcase.ts. */
export const SHOWCASE_CATEGORY = "showcase";
/** The sections a player can start a topic in, besides Discussions. */
export const PLAYER_SECTIONS = [DARK_PRISM_CATEGORY, HELP_CATEGORY, SHOWCASE_CATEGORY] as const;
export type PlayerSection = (typeof PLAYER_SECTIONS)[number];
export const playerSection = (s: unknown): PlayerSection | undefined => PLAYER_SECTIONS.find((x) => x === s);

export const UPDATE_KINDS = [
  { value: "update", label: "What's new" },
  { value: "asked", label: "You asked, we made it" },
  { value: "spotlight", label: "Spotlight" },
  { value: "question", label: "Question" },
] as const;

export type UpdateKind = (typeof UPDATE_KINDS)[number]["value"];

export const updateLabel = (kind: string | null | undefined): string | null =>
  UPDATE_KINDS.find((k) => k.value === kind)?.label ?? null;

/** A picture in an update. Files live in this site's own public/updates folder. */
export interface UpdatePicture {
  src: string;
  alt: string;
}

export const MAX_PICTURES = 6;
export const PICTURE_SRC = /^\/updates\/(?!.*\.\.)[A-Za-z0-9._/-]+\.(?:png|jpe?g|webp|gif)$/;
/** Team pictures can be a file we shipped, or one uploaded through our own picture check. */
export const updatePictureSrc = (src: string): boolean => PICTURE_SRC.test(src) || isOwnArtUrl(src);

export function readPictures(value: unknown): UpdatePicture[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (p): p is UpdatePicture =>
      !!p && typeof p.src === "string" && updatePictureSrc(p.src) && typeof p.alt === "string",
  );
}
