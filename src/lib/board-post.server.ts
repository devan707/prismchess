// Server-only. A board for a post, read from a finished game of whoever posts it.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { clipStart, judge, statesOf, type Moment as Awesome } from "@/game/moments";
import type { Color, Design, GameState, Move } from "@/game/types";
import { cleanDesignArt } from "@/lib/art-url";
import { boardAt, isOver, MOST_MOVES, winningMoves, type BoardPost } from "@/lib/board-post";
import { gameOf } from "@/lib/game-of.server";
import { momentTitle } from "@/lib/moment-words";
import type { Post } from "@/lib/post";

export interface Moment { source: "solo" | "multiplayer"; id: string; move: number; puzzle: boolean }

interface Played { name: string; design: Design; moves: Move[]; mine: boolean; side: Color }

async function played(userId: string, { source, id }: Pick<Moment, "source" | "id">): Promise<Played | null> {
  if (source === "solo") {
    const { data: g } = await db.from("solo_games").select("design_name, design, moves, human_color").eq("id", id).eq("user_id", userId).maybeSingle();
    return g && { name: g.design_name, design: g.design as unknown as Design, moves: g.moves as unknown as Move[], mine: true, side: g.human_color as Color };
  }
  const { data: g } = await db.from("matches").select("host_id, guest_id, host_color, design_name, design, status").eq("id", id).maybeSingle();
  if (!g || (g.host_id !== userId && g.guest_id !== userId)) return null;
  // A board of a game that still goes on would be asking everyone for help.
  if (g.status !== "finished") throw new Error("That game isn't over yet.");
  const { data: moves } = await db.from("match_moves").select("move").eq("match_id", id).order("ply", { ascending: true }).limit(MOST_MOVES);
  const hosts = g.host_id === userId;
  return {
    name: g.design_name, design: g.design as unknown as Design, moves: (moves ?? []).map((m) => m.move as unknown as Move), mine: hosts,
    side: hosts === (g.host_color === "w") ? "w" : "b",
  };
}

/** The game behind a board, with its public name when everyone can open it. Null when this player can't post from it. */
export async function gameToPost(userId: string, which: Pick<Moment, "source" | "id">): Promise<{ name: string; own: boolean; design: Design; moves: Move[]; side: Color; post: Post | null } | null> {
  const g = await played(userId, which);
  if (!g) return null;
  const known = await gameOf(g.name, g.design);
  // Someone else's own game stays theirs to share.
  if (!known && !g.mine) throw new Error("Your opponent made this game and hasn't shared it, so it can't go in a post.");
  // What a player called a game of their own was never checked for a public page.
  return { name: known?.post.name ?? "Their own game", own: !known, design: cleanDesignArt(g.design), moves: g.moves.slice(0, MOST_MOVES), side: g.side, post: known?.post ?? null };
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

/** Puts the board into a post that was just made. Only the server can write there. */
export async function keepBoard(topicId: string, board: BoardPost, post: Post | null = null): Promise<void> {
  const { error } = await db.from("forum_topics")
    .update({ shared_position: board as unknown as Json, ...(post && post.kind !== "piece" ? { [post.kind === "game" ? "shared_game_id" : "shared_builtin_id"]: post.id } : {}) })
    .eq("id", topicId);
  if (!error) return;
  // Without its board the post says nothing.
  await db.from("forum_topics").delete().eq("id", topicId);
  throw new Error("Couldn't add that board. Try again.");
}

/** The awesome moment after this many moves of a finished game of theirs, ready to post. It's
 *  worked out again here, so a post can't claim one that never was. */
export async function momentFromGame(userId: string, which: Pick<Moment, "source" | "id" | "move">): Promise<{ title: string; board: BoardPost; post: Post | null }> {
  const g = await gameToPost(userId, which);
  if (!g) throw new Error("That game isn't here anymore.");
  const moves = g.moves.slice(0, which.move);
  let states: GameState[] = [];
  let it: Awesome | null = null;
  try {
    if (moves.length === which.move && moves[which.move - 1]?.piece.color === g.side) it = judge((states = statesOf(g.design, moves)));
  } catch { /* moves that never fit */ }
  if (!it) throw new Error("Couldn't find that moment in the game.");
  return {
    // Nobody says "in Chess".
    title: momentTitle(it.why, states[0].registry, g.own || states[0].standard ? null : g.name),
    board: { meta: { name: g.name, rows: g.design.rows, cols: g.design.cols, ...(g.own ? { own: true } : {}), clip: { from: clipStart(states, it), side: g.side } }, design: g.design, moves },
    post: g.post,
  };
}
