import { supabase } from "@/integrations/supabase/client";
import type { SavedGame } from "@/game/library";
import { goingOn, type Match } from "@/lib/home";
import type { RecentGame } from "@/lib/recent-games";

// "Your games" on Home and Play. A player can take games off it, which hides them there and nothing else.
// The list of those is kept on the device, and with the account for someone who has one.
const KEY = "pc:yourGamesOff";
/** The database takes this many. The oldest go first. */
const MOST = 300;
/** How many games played on this device show. */
const PLAYED = 6;

export function gamesOff(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((k) => typeof k === "string") : [];
  } catch {
    return [];
  }
}
function keepHere(off: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(off)); } catch { /* private mode */ }
}

/** With this one on the list, or off it. */
export const withGame = (off: string[], key: string, show: boolean) =>
  [...off.filter((k) => k !== key), ...(show ? [] : [key])].slice(-MOST);

const myId = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session && !data.session.user.is_anonymous ? data.session.user.id : null;
};

/** What the account knows. Null when there's nothing to go by, so what's on the device stays. */
export async function loadGamesOff(): Promise<string[] | null> {
  const id = await myId();
  if (!id) return null;
  const { data, error } = await supabase.from("your_games_off").select("games").eq("user_id", id).maybeSingle();
  if (error || !data) return null;
  keepHere(data.games);
  return data.games;
}

export async function saveGamesOff(off: string[]): Promise<void> {
  keepHere(off);
  const id = await myId();
  if (!id) return;
  const { error } = await supabase.from("your_games_off").upsert({ user_id: id, games: off });
  if (error) throw new Error("Couldn't save that. Try again.");
}

type Going = ReturnType<typeof goingOn>[number];
export type Played =
  | { key: string; kind: "match"; going: Going }
  | { key: string; kind: "again"; game: RecentGame };

/** Games in progress, your move first, then what was played on this device. One that waits on you always shows,
 *  because the other player waits too. */
export function playedGames(matches: Match[], recent: RecentGame[], off: string[]): { shown: Played[]; hidden: Played[] } {
  const gone = new Set(off);
  const all: Played[] = [
    ...goingOn(matches).map((going) => ({ key: `match:${going.m.id}`, kind: "match" as const, going })),
    ...recent.map((game) => ({ key: `recent:${game.id}`, kind: "again" as const, game })),
  ];
  const stays = (p: Played) => !gone.has(p.key) || (p.kind === "match" && p.going.mine);
  const shown = all.filter(stays);
  const going = shown.filter((p) => p.kind === "match").slice(0, 8), again = shown.filter((p) => p.kind === "again").slice(0, PLAYED);
  return { shown: [...going, ...again], hidden: all.filter((p) => !stays(p)) };
}

interface Shared { id: string; slug: string; name: string; cover_url: string | null; created_at: string }
export type Made =
  | { key: string; kind: "shared"; game: Shared; at: number }
  | { key: string; kind: "draft"; game: SavedGame; at: number };

/** Games they made, newest first. One that's shared shows once, and not as the draft it came from too. */
export function madeGames(shared: Shared[], drafts: SavedGame[], off: string[]): { shown: Made[]; hidden: Made[] } {
  const out = new Set(shared.map((g) => g.id)), gone = new Set(off);
  const all: Made[] = [
    ...shared.map((game) => ({ key: `game:${game.id}`, kind: "shared" as const, game, at: Date.parse(game.created_at) })),
    ...drafts.filter((g) => !g.sharedId || !out.has(g.sharedId)).map((game) => ({ key: `saved:${game.id}`, kind: "draft" as const, game, at: game.createdAt })),
  ].sort((a, b) => b.at - a.at);
  return { shown: all.filter((m) => !gone.has(m.key)), hidden: all.filter((m) => gone.has(m.key)) };
}
