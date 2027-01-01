// Server-only. A friend who joined from a player's link, and whether they have really played.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sameMove } from "@/game/ai/look-back";
import { allLegalMoves } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, isOver } from "@/game/rules";
import type { Design, Move } from "@/game/types";
import { checkSoloGames } from "@/lib/solo-check.server";

/** Fewer turns than this isn't a game, and nobody plays this many against the computer. */
const LEAST = 6, MOST = 500;

/** A game against the computer is written down by the player's own device, so every move is played
 *  again here. One that breaks the rules, or goes on after the end, was made up. */
export function reallyPlayed(design: Design, moves: Move[]): boolean {
  if (!Array.isArray(moves) || moves.length < LEAST || moves.length > MOST) return false;
  try {
    let s = initialStateFromDesign(design);
    for (const m of moves) {
      if (isOver(gameStatus(s))) return false;
      const legal = allLegalMoves(s).find((l) => sameMove(l, m));
      if (!legal) return false;
      s = applyMove(s, legal);
    }
    return true;
  } catch {
    return false;
  }
}

const rpc = async <T,>(what: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabaseAdmin.rpc(what as never, args as never);
  if (error) throw new Error(error.message);
  return data as unknown as T;
};

/** For somebody who just made their account. True when a player's link brought them here. */
export const cameFrom = (user: string, code: string) => rpc<boolean>("note_friend", { _user: user, _code: code });

/** Whether this player has a present coming because of a friend. If they came from a link themselves
 *  and have finished their first game by now, it's noted here. An online game was watched by the server. */
export async function friendPresents(user: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from("friends_brought" as never).select("friend, played_at").or(`friend.eq.${user},brought_by.eq.${user}`).limit(20);
  const rows = (data ?? []) as unknown as { friend: string; played_at: string | null }[];
  const mine = rows.find((r) => r.friend === user);
  if (mine && !mine.played_at && (await played(user))) {
    await rpc("friend_played", { _user: user });
    return true;
  }
  return rows.some((r) => r.played_at);
}

/** They finished a game: one that the server watched, or one that plays again here without a fault. */
export async function played(user: string): Promise<boolean> {
  await checkSoloGames(user).catch((e) => console.warn("[solo] not checked:", (e as Error).message));
  const games = (await rpc<{ id: string; with_person: boolean; counts: boolean }[]>("finished_games", { _user: user })).filter((g) => g.counts);
  if (games.some((g) => g.with_person)) return true;
  if (!games.length) return false;
  const { data } = await supabaseAdmin.from("solo_games").select("design, moves").eq("user_id", user).order("created_at", { ascending: false }).limit(3);
  return (data ?? []).some((g) => reallyPlayed(g.design as unknown as Design, g.moves as unknown as Move[]));
}
