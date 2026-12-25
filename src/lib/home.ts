import { BUILTIN_GAMES, type GameType } from "@/game/library";
import { STANDARD_ID } from "@/game/standard";
import type { listMyMatches } from "@/lib/multiplayer.functions";

export type Match = Awaited<ReturnType<typeof listMyMatches>>[number];
type Name = { username: string; display_name: string | null } | null;

export const nameOf = (p: Name) => p?.display_name || p?.username || null;
export const opponentOf = (m: Match): Name => (m.i_am === "host" ? m.guest : m.host) as Name;
const myColor = (m: Match) => (m.i_am === "host" ? m.host_color : m.host_color === "w" ? "b" : "w");

/** What a game needs from its player, most pressing first. Null for one that's over. */
export function stateOf(m: Match): { order: number; line: string; mine: boolean } | null {
  if (m.status === "ready_check") return { order: 0, line: "Ready to start", mine: true };
  if (m.status === "active") {
    return m.turn === myColor(m) ? { order: 1, line: "Your move", mine: true } : { order: 2, line: "Their move", mine: false };
  }
  // Tapping it shows the link again.
  if (m.status === "open") return { order: 3, line: "Waiting for a player", mine: false };
  return null;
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
  friend: boolean;
  line: string;
  /** Their last finished game with you, to offer it again. */
  matchId: string | null;
}

/** Everyone you finished a game with, newest first, then the rest of your friends. */
export function peopleYouKnow(
  matches: Match[],
  friends: { status: string; other: { id: string; username: string; display_name: string | null; avatar: string | null } }[],
): Person[] {
  const pals = new Map(friends.filter((f) => f.status === "accepted").map((f) => [f.other.id, f.other]));
  const out = new Map<string, Person>();
  for (const m of matches) {
    const id = m.i_am === "host" ? m.guest_id : m.host_id;
    const name = nameOf(opponentOf(m));
    // Someone who played by link without an account has no name to show.
    if (m.status !== "finished" || !id || !name || out.has(id)) continue;
    out.set(id, {
      id, name, friend: pals.has(id), avatar: pals.get(id)?.avatar ?? null, matchId: m.id,
      line: m.result === "draw" ? "Your last game was a draw" : m.result === myColor(m) ? "You won your last game" : "They won your last game",
    });
  }
  for (const p of pals.values()) {
    if (!out.has(p.id)) out.set(p.id, { id: p.id, name: nameOf(p) ?? p.username, avatar: p.avatar, friend: true, line: "Friend", matchId: null });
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

/** What the forum talked about last. A pinned post gives way to a newer one. */
export const latestTopics = <T extends { id: string; last_activity_at: string }>(topics: T[], n = 2) =>
  [...new Map(topics.map((t) => [t.id, t])).values()].sort((a, b) => b.last_activity_at.localeCompare(a.last_activity_at)).slice(0, n);
