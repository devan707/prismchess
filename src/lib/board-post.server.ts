// Server-only. A board for a post, read from a finished game of whoever posts it.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Design, Move } from "@/game/types";
import { cleanDesignArt } from "@/lib/art-url";
import { boardAt, isOver, MOST_MOVES, winningMoves, type BoardPost } from "@/lib/board-post";
import { gameOf } from "@/lib/game-of.server";

export interface Moment { source: "solo" | "multiplayer"; id: string; move: number; puzzle: boolean }

interface Played { name: string; design: Design; moves: Move[]; mine: boolean }

async function played(userId: string, { source, id }: Pick<Moment, "source" | "id">): Promise<Played | null> {
  if (source === "solo") {
    const { data: g } = await db.from("solo_games").select("design_name, design, moves").eq("id", id).eq("user_id", userId).maybeSingle();
    return g && { name: g.design_name, design: g.design as unknown as Design, moves: g.moves as unknown as Move[], mine: true };
  }
  const { data: g } = await db.from("matches").select("host_id, guest_id, design_name, design, status").eq("id", id).maybeSingle();
  if (!g || (g.host_id !== userId && g.guest_id !== userId)) return null;
  // A board of a game that still goes on would be asking everyone for help.
  if (g.status !== "finished") throw new Error("That game isn't over yet.");
  const { data: moves } = await db.from("match_moves").select("move").eq("match_id", id).order("ply", { ascending: true }).limit(MOST_MOVES);
  return { name: g.design_name, design: g.design as unknown as Design, moves: (moves ?? []).map((m) => m.move as unknown as Move), mine: g.host_id === userId };
}

/** The game behind a board, with its public name when everyone can open it. Null when this player can't post from it. */
export async function gameToPost(userId: string, which: Pick<Moment, "source" | "id">): Promise<{ name: string; own: boolean; design: Design; moves: Move[] } | null> {
  const g = await played(userId, which);
  if (!g) return null;
  const known = await gameOf(g.name, g.design);
  // Someone else's own game stays theirs to share.
  if (!known && !g.mine) throw new Error("Your opponent made this game and hasn't shared it, so it can't go in a post.");
  // What a player called a game of their own was never checked for a public page.
  return { name: known?.post.name ?? "Their own game", own: !known, design: cleanDesignArt(g.design), moves: g.moves.slice(0, MOST_MOVES) };
}

export async function boardFromGame(userId: string, moment: Moment): Promise<BoardPost> {
  const g = await gameToPost(userId, moment);
  if (!g) throw new Error("That game isn't here anymore.");
  const moves = g.moves.slice(0, moment.move);
  const state = moves.length === moment.move ? boardAt(g.design, moves) : null;
  if (!state) throw new Error("Couldn't set up that board. Try another move.");
  if (isOver(state)) throw new Error("The game is over there. Pick an earlier move.");
  if (state.pendingHand) throw new Error("That's halfway through a turn. Pick the move before or after.");
  const puzzle = moment.puzzle && winningMoves(state).length > 0;
  return { meta: { name: g.name, rows: g.design.rows, cols: g.design.cols, ...(puzzle ? { puzzle } : {}), ...(g.own ? { own: true } : {}) }, design: g.design, moves };
}
