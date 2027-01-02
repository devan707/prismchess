/**
 * The trained opponent that ships with a game.
 *
 * The maker trains it and sends it along when they share the game. Every
 * player starts from it. What a player trains, or what the computer learns from
 * losing to them, is their own copy and stays on their device.
 */
import { normalizeLearned, type Learned } from "./learned";
import type { Replies } from "./losses";
import { BUILTIN_OPPONENTS } from "./official-builtin";
import { cleanFace, cleanName, cleanStyle, type PlayStyle } from "./style";
import type { Training } from "./training";

export interface Official {
  /** The board it was trained on. On a changed board it no longer counts. */
  board: string;
  learned: Learned | null;
  /** What its maker calls it. */
  name?: string;
  /** Its picture. */
  face?: string;
  /** How it likes to play. Somebody else's own words stay with them. */
  style?: PlayStyle;
  proof: Training["proof"];
  /** Practice games it took. */
  games: number;
  replies: Replies;
  losses: number;
}

const PREFIX = "menagerie.ai.official.v1:";
const MOST_REPLIES = 500;

/** Anything from the network or the device goes through here, so odd numbers can't get in. */
export function cleanOfficial(x: unknown): Official | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Partial<Official>;
  if (typeof o.board !== "string" || o.board.length > 20) return null;
  const count = (v: unknown, most: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(most, Math.round(v))) : 0;
  const replies = Object.entries(o.replies ?? {})
    .filter(([k, v]) => /^[0-9a-z]{1,14}$/.test(k) && typeof v === "string" && v.length <= 160)
    .slice(-MOST_REPLIES);
  const style = cleanStyle(o.style);
  const name = cleanName(o.name), face = cleanFace(o.face);
  const out: Official = {
    board: o.board,
    ...(name ? { name } : {}),
    ...(face ? { face } : {}),
    learned: normalizeLearned(o.learned),
    ...(style ? { style: { id: style.id, learned: style.learned, ...(style.says ? { says: style.says } : {}) } } : {}),
    proof: o.proof ? { score: count(o.proof.score, 100), games: count(o.proof.games, 1e6) } : null,
    games: count(o.games, 1e7),
    replies: Object.fromEntries(replies),
    losses: count(o.losses, 1e6),
  };
  return name || face || out.learned || replies.length || (style && style.id !== "even") ? out : null;
}

/** What would ship with a game, from what was trained on this device. Null when there's nothing to ship. */
export const officialFrom = (t: Training, came?: Official | null): Official | null =>
  cleanOfficial({ ...t, learned: t.learned ?? (came?.board === t.board ? came.learned : null), style: t.style ?? (came?.board === t.board ? came.style : undefined), name: t.name ?? came?.name, face: t.face ?? came?.face, games: t.sides.w + t.sides.b + t.sides.d });

export function keepOfficial(id: string, o: Official | null): void {
  if (typeof window === "undefined") return;
  try {
    if (o) window.localStorage.setItem(PREFIX + id, JSON.stringify(o));
    else window.localStorage.removeItem(PREFIX + id);
  } catch {
    /* storage is blocked, so it's fetched again next time */
  }
}

/** The opponent that came with a game, as far as this device knows. */
export function officialFor(id: string): Official | null {
  if (BUILTIN_OPPONENTS[id]) return cleanOfficial(BUILTIN_OPPONENTS[id]);
  if (typeof window === "undefined") return null;
  try {
    return cleanOfficial(JSON.parse(window.localStorage.getItem(PREFIX + id) ?? "null"));
  } catch {
    return null;
  }
}
