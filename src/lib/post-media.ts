/** Pictures and videos that go with a player's post. */
import { isOwnArtUrl } from "@/lib/art-url";

export const MOST_POST_PICTURES = 4;
/** The longest side, and how heavy one may be. */
export const POST_PICTURE_SIZE = 1600;

export interface PostPicture { src: string; alt: string }

/** Only pictures that went through our own check, never another web address. */
export const postPictures = (value: unknown): PostPicture[] =>
  Array.isArray(value)
    ? value.filter((p): p is PostPicture => !!p && isOwnArtUrl(p.src) && typeof p.alt === "string").slice(0, MOST_POST_PICTURES)
    : [];

export interface PostVideo { id: string; tall: boolean }
const YOUTUBE = /https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[\w=&%.-]*&)?v=|(shorts)\/|live\/))([\w-]{11})(?![\w-])[^\s]*/;

/** The first YouTube address, for an editor that keeps the video in its own field. */
export const firstVideoLink = (body: string): string => YOUTUBE.exec(body)?.[0] ?? "";

/** The first YouTube link in a post, and the words without it when it stands alone on a line. */
export function videoIn(body: string): { video: PostVideo | null; words: string } {
  const m = YOUTUBE.exec(body);
  if (!m) return { video: null, words: body };
  const start = m.index, end = start + m[0].length;
  const alone = /(^|\n)[ \t]*$/.test(body.slice(0, start)) && /^[ \t]*(\n|$)/.test(body.slice(end));
  return {
    video: { id: m[2], tall: m[1] === "shorts" },
    words: alone ? `${body.slice(0, start)}${body.slice(end)}`.replace(/\n{3,}/g, "\n\n").trim() : body,
  };
}
