import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { leaveUnfinished, type Unfinished } from "@/lib/after-sign-in";
import type { ForumViewer } from "@/lib/forum-viewer";
import { pageOf, postKey, type Counts, type Post } from "@/lib/post";
import type { MyGame } from "@/lib/share-ask";
import { builtinCounts, likePost, mySocial, readPost } from "@/lib/post.functions";

/** What every card shares: who is looking, what they liked, and numbers that changed since
 *  the page loaded. One copy, so a heart tapped on one card is red on all of them. */
interface State {
  /** Null while we find out. "setup" has an account but hasn't agreed to the terms yet. */
  viewer: ForumViewer | null;
  likes: ReadonlySet<string>;
  /** Newer than what a card was given. */
  counts: ReadonlyMap<string, Partial<Counts>>;
  ours: Record<string, Counts> | null;
  /** What lies over the page. */
  sheet: Post | null;
  /** The comment they opened it to answer. */
  answering: { id: string; name: string } | null;
  /** A game to rate over the page, for where there is no end box: a quest, and after signing in. */
  rating: { post: Post; prisms: number } | null;
  sharing: Sharing | null;
  /** A game they made, on its way to everyone. */
  mine: MyGame | null;
  join: Omit<Unfinished, "at" | "path" | "y"> | null;
}
export interface Sharing {
  name: string;
  /** Its page. */
  path: string;
  text?: string;
  image?: string;
  /** What to put in the forum. Left out for what can't go there. */
  post?: Post;
  /** They put it out just now, so people may answer. */
  fresh?: boolean;
}

const START: State = { viewer: null, likes: new Set(), counts: new Map(), ours: null, sheet: null, answering: null, rating: null, sharing: null, mine: null, join: null };
let state = START;
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useSocial = () => useSyncExternalStore(subscribe, () => state, () => START);

// ── Who is looking ──────────────────────────────────────────────────────────
let who: string | null = null;
let finding: Promise<void> | null = null;

async function find() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  who = user?.id ?? null;
  if (!user || user.is_anonymous) return set({ viewer: "visitor", likes: new Set() });
  const mine = await mySocial();
  set({ viewer: mine.ready ? "player" : "setup", likes: new Set(mine.likes) });
}
/** Finds out once. After a failure, the next tap tries again. */
export function findOut(): Promise<void> {
  finding ??= find().catch(() => { finding = null; });
  return finding;
}
let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  supabase.auth.onAuthStateChange((_e, session) => {
    if ((session?.user.id ?? null) === who) return;
    finding = null;
    set({ viewer: null, likes: new Set() });
    // Not inside this call: the sign-in service waits for it.
    setTimeout(() => void findOut(), 0);
  });
}
/** Whoever is looking just finished setting up their account. */
export function setUpDone() { finding = null; void findOut(); }

/** Who is looking at the page, and what they liked. */
export function useViewer(): ForumViewer | null {
  useEffect(() => { void findOut().then(watch); }, []);
  return useSocial().viewer;
}

// ── Numbers ─────────────────────────────────────────────────────────────────
let askedOurs = 0;
function loadOurs() {
  if (Date.now() - askedOurs < 60_000) return;
  askedOurs = Date.now();
  builtinCounts().then((ours) => set({ ours })).catch(() => { askedOurs = 0; });
}
export function setCounts(post: Pick<Post, "kind" | "id">, now: Partial<Counts>) {
  const key = postKey(post);
  set({ counts: new Map(state.counts).set(key, { ...state.counts.get(key), ...now }) });
}

export const NONE: Counts = { likes: 0, comments: 0, plays: 0 };
/** `given` is what the page already knows. Our own games keep theirs here. */
export function usePost(post: Pick<Post, "kind" | "id">, given?: Counts): Counts & { liked: boolean } {
  const { likes, counts, ours } = useSocial();
  useViewer();
  const isOurs = post.kind === "builtin";
  useEffect(() => { if (isOurs) loadOurs(); }, [isOurs]);
  const key = postKey(post);
  return { ...NONE, ...(isOurs ? ours?.[post.id] : null), ...given, ...counts.get(key), liked: likes.has(key) };
}

// ── What people do ──────────────────────────────────────────────────────────
export const openComments = (post: Post, answering: State["answering"] = null) => set({ sheet: post, answering });
export const closeComments = () => set({ sheet: null, answering: null });
/** Over the page, with the rating they tapped. */
export async function openRating(post: Post, prisms: number) {
  if (await canAct("rate", post, prisms)) set({ rating: { post, prisms } });
}
export const closeRating = () => set({ rating: null });
export const openShareMine = (mine: MyGame) => set({ mine });
export const closeShareMine = () => set({ mine: null });
export function openShare(sharing: Sharing) {
  set({ sharing });
  // What the page didn't know: the game's own cover, and for one on the board the name its link carries.
  const { post, image } = sharing;
  if (post?.kind !== "game" || (image && post.slug !== post.id)) return;
  readPost({ data: { kind: "game", id: post.id } }).then((r) => {
    if (r && state.sharing === sharing) set({ sharing: { ...sharing, post: r.post, path: pageOf(r.post), image: image ?? r.cover ?? undefined } });
  }).catch(() => { /* the id opens the page too */ });
}
export const closeShare = () => set({ sharing: null });
export const closeJoin = () => set({ join: null });

/** True when they can go ahead. Otherwise asks them to sign in first. */
export async function canAct(act: Unfinished["act"], post: Post, prisms?: number): Promise<boolean> {
  if (!state.viewer || state.viewer === "setup") { finding = state.viewer ? null : finding; await findOut(); }
  if (state.viewer === "player") return true;
  if (!state.viewer) toast.error("Couldn't reach the game. Check your connection and try again.");
  else set({ join: { act, post, prisms } });
  return false;
}

/** Remembers where they were, and gives the page to come back to after signing in. A game that's
 *  over isn't there anymore, so from its board that's the game's own page. */
export function comeBackTo(u: Omit<Unfinished, "at" | "path" | "y">): string {
  const { pathname, search } = window.location;
  const board = /^\/(play|multiplayer\/.+)$/.test(pathname);
  const path = board ? pageOf(u.post) : pathname + search;
  leaveUnfinished({ ...u, path, y: board ? 0 : window.scrollY });
  return path;
}

const TOLD = "pc:likesTold";
/** The first few times, says where a like is kept. */
function sayWhereItIs() {
  let told = 0;
  try { told = Number(localStorage.getItem(TOLD)) || 0; if (told < 2) localStorage.setItem(TOLD, String(told + 1)); } catch { return; }
  if (told < 2) {
    toast("Kept in your liked list", { action: { label: "See it", onClick: () => window.dispatchEvent(new Event("pc:liked-list")) } });
  }
}

const saving = new Set<string>();
/** The heart. Shows at once, and goes back if it didn't work. */
export async function like(post: Post, given: Counts, on?: boolean): Promise<boolean> {
  if (!(await canAct("like", post))) return false;
  const key = postKey(post);
  const was = state.likes.has(key);
  const want = on ?? !was;
  if (want === was) return true;
  if (saving.has(key)) return false; // a double tap
  saving.add(key);
  const before = state.counts.get(key)?.likes ?? (post.kind === "builtin" ? state.ours?.[post.id]?.likes : undefined) ?? given.likes;
  const put = (liked: boolean, likes: number) => {
    const all = new Set(state.likes);
    if (liked) all.add(key); else all.delete(key);
    set({ likes: all });
    setCounts(post, { likes });
  };
  put(want, Math.max(0, before + (want ? 1 : -1)));
  try {
    const now = await likePost({ data: { post: { kind: post.kind, id: post.id }, on: want } });
    put(now.liked, now.likes);
    if (want) sayWhereItIs();
    return true;
  } catch (e) {
    put(was, before);
    toast.error(e instanceof Error && e.message ? e.message : "That didn't work. Try again.");
    return false;
  } finally {
    saving.delete(key);
  }
}
