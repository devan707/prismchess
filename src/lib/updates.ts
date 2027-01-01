/** The kinds of post the team makes in the forum's Updates section. */
export const UPDATES_CATEGORY = "updates";
/** The forum section about the realm. Players can start topics in it, see check_forum_post in the database. */
export const DARK_PRISM_CATEGORY = "dark-prism";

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

export function readPictures(value: unknown): UpdatePicture[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (p): p is UpdatePicture =>
      !!p && typeof p.src === "string" && PICTURE_SRC.test(p.src) && typeof p.alt === "string",
  );
}
