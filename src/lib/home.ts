import { BUILTIN_GAMES, type GameType } from "@/game/library";
import { isFormer } from "@/lib/former";
import { STANDARD_ID } from "@/game/standard";
import { cameDown } from "@/lib/ready-step";
import type { listMyMatches } from "@/lib/multiplayer.functions";

export type Match = Awaited<ReturnType<typeof listMyMatches>>[number];
type Name = { username: string; display_name: string | null } | null;

export const nameOf = (p: Name) => p?.display_name || p?.username || null;
export const opponentOf = (m: Match): Name => (m.i_am === "host" ? m.guest : m.host) as Name;
const myColor = (m: Match) => (m.i_am === "host" ? m.host_color : m.host_color === "w" ? "b" : "w");

/** Whether it's this player's tap that starts the game. */
export const myTap = (m: Match) => !(myColor(m) === "w" ? m.ready_w : m.ready_b);

/** Their challenge came off the list because they never tapped Ready. For a day, it's still
 *  among their games, one tap away from the lobby. */
export const canPutBack = (m: Match, now = Date.now()) =>
  m.i_am === "host" && cameDown(m) && !!m.finished_at && now - Date.parse(m.finished_at) < 86_400_000;

/** What a game needs from its player, most pressing first. Null for one that's over. */
export function stateOf(m: Match): { order: number; line: string; mine: boolean } | null {
  if (m.status === "ready_check") return myTap(m) ? { order: 0, line: "Tap Ready to start", mine: true } : { order: 2, line: "About to start", mine: false };
  if (m.status === "active") {
    return m.turn === myColor(m) ? { order: 1, line: "Your move", mine: true } : { order: 2, line: "Their move", mine: false };
  }
  // Tapping it shows the link again.
  if (m.status === "open") return { order: 3, line: "Waiting for a player", mine: false };
  if (canPutBack(m)) return { order: 4, line: "Put it back up", mine: false };
  return null;
}

/** Our strongest games lead the signature row, where the ones after the second are a swipe away.
 *  The rest keep their order. */
export function strongestFirst<T extends { name: string }>(games: T[]): T[] {
  const lead = [/^menagerie$/i, /^castle siege$/i];
  const rank = (g: T) => { const i = lead.findIndex((r) => r.test(g.name.trim())); return i < 0 ? lead.length : i; };
  return [...games].sort((a, b) => rank(a) - rank(b));
}

/** How long a shared game we feature keeps the big card on Home. */
const SPOTLIGHT_DAYS = 14;

/** The newest shared game among the featured ones, while it's new: a holiday special takes
 *  the big card, and gives it back by itself. */
export const freshlyFeatured = <T extends { created_at: string }>(featured: T[], now = Date.now()): T | null =>
  featured
    .filter((g) => now - Date.parse(g.created_at) < SPOTLIGHT_DAYS * 86_400_000)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] ?? null;

/** Games still going, the ones that wait on you first. */
export const goingOn = (matches: Match[]) =>
  matches
    .flatMap((m) => { const s = stateOf(m); return s ? [{ m, ...s }] : []; })
    .sort((a, b) => a.order - b.order);

export interface Person {
  id: string;
  name: string;
  avatar: string | null;
  /** The picture they uploaded. */
  avatar_url?: string | null;
  username: string | null;
  friend: boolean;
  line: string;
  /** Their last finished game with you, to offer it again. */
  matchId: string | null;
}

/** Everyone you finished a game with, newest first, then the rest of your friends. */
export function peopleYouKnow(
  matches: Match[],
  friends: { status: string; other: { id: string; username: string; display_name: string | null; avatar: string | null; avatar_url?: string | null } }[],
): Person[] {
  const pals = new Map(friends.filter((f) => f.status === "accepted").map((f) => [f.other.id, f.other]));
  const out = new Map<string, Person>();
  for (const m of matches) {
    const id = m.i_am === "host" ? m.guest_id : m.host_id;
    const name = nameOf(opponentOf(m));
    // Someone who played by link without an account has no name to show.
    if (m.status !== "finished" || !id || !name || out.has(id) || isFormer(id)) continue;
    const opponent = m.i_am === "host" ? m.guest : m.host;
    out.set(id, {
      id, name, friend: pals.has(id), avatar: pals.get(id)?.avatar ?? null, avatar_url: pals.get(id)?.avatar_url ?? opponent?.avatar_url ?? null, matchId: m.id,
      username: pals.get(id)?.username ?? opponent?.username ?? null,
      line: m.result === "draw" ? "Your last game was a draw" : m.result === myColor(m) ? "You won your last game" : "They won your last game",
    });
  }
  for (const p of pals.values()) {
    if (!out.has(p.id)) out.set(p.id, { id: p.id, name: nameOf(p) ?? p.username, avatar: p.avatar, avatar_url: p.avatar_url ?? null, username: p.username, friend: true, line: "Friend", matchId: null });
  }
  return [...out.values()];
}

/** Menagerie leads, as it always has. Once someone has played it, the next
 *  variant they haven't tried takes its place, then Menagerie again. */
export function toTryNext(playedIds: string[], playedNames: string[]): { game: GameType; isNew: boolean } {
  const lead = BUILTIN_GAMES.find((g) => g.id === "menagerie-8") ?? BUILTIN_GAMES[0];
  const rest = BUILTIN_GAMES.filter((g) => g !== lead && g.id !== STANDARD_ID);
  const next = [lead, ...rest].find((g) => !playedIds.includes(`builtin:${g.id}`) && !playedNames.includes(g.name));
  return { game: next ?? lead, isNew: !!next };
}

/** The most liked games, new ones included. Without a like there's nothing to rank. */
export const mostLiked = <G extends { id: string; like_count: number }>(...lists: G[][]) =>
  [...new Map(lists.flat().map((g) => [g.id, g])).values()].filter((g) => g.like_count > 0).sort((a, b) => b.like_count - a.like_count);

/** Shared in the last two weeks. An older game leads the row without the word "New". */
export const isFresh = (createdAt: string, now = Date.now()) => now - Date.parse(createdAt) < 14 * 24 * 60 * 60 * 1000;
