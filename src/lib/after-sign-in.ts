import type { Post } from "@/lib/post";

/** What someone was about to do when they were asked to sign in. */
export interface Unfinished {
  act: "like" | "comment" | "share" | "rate";
  post: Post;
  /** The rating they tapped. */
  prisms?: number;
  /** The page they were on, and how far down. */
  path: string;
  y: number;
  at: number;
}

const KEY = "pc:unfinished";
/** After an hour it's no longer what they were doing. */
const HOUR = 3_600_000;

export function leaveUnfinished(u: Omit<Unfinished, "at">, now = Date.now()) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...u, at: now })); } catch { /* storage blocked */ }
}

export function forgetUnfinished() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

/** What to pick up on this page, once. Nothing on any other page, where it would only surprise. */
export function pickUp(pathname: string, now = Date.now()): Unfinished | null {
  try {
    const u = JSON.parse(localStorage.getItem(KEY) ?? "null") as Unfinished | null;
    if (!u?.post?.id || typeof u.path !== "string") return null;
    if (now - u.at > HOUR) { forgetUnfinished(); return null; }
    if (u.path.split(/[?#]/)[0] !== pathname) return null;
    forgetUnfinished();
    return u;
  } catch {
    return null;
  }
}

// ── Comments somebody is still writing ──────────────────────────────────────
const DRAFTS = "pc:commentDrafts";
export interface CommentDraft { text: string; replyTo?: { id: string; name: string } | null; at: number }

function drafts(): Record<string, CommentDraft> {
  try { return (JSON.parse(localStorage.getItem(DRAFTS) ?? "{}") as Record<string, CommentDraft>) ?? {}; } catch { return {}; }
}

/** Kept for a week, so signing in, a call or a closed tab costs nobody their words. */
export function draftFor(key: string, now = Date.now()): CommentDraft | null {
  const d = drafts()[key];
  return d && typeof d.text === "string" && now - d.at < 7 * 24 * HOUR ? d : null;
}

export function keepDraft(key: string, draft: Omit<CommentDraft, "at"> | null, now = Date.now()) {
  const all = drafts();
  delete all[key];
  const rest = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 9);
  const next = draft?.text.trim() ? [[key, { ...draft, at: now }] as const, ...rest] : rest;
  try { localStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries(next))); } catch { /* storage blocked */ }
}
