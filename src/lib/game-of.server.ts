// Server-only. An online game keeps its own copy of the board and a name. This finds the shared
// or built-in game it came from, by the board itself: anyone can give a game any name.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { designKey, withoutSpares } from "@/game/design-key";
import { BUILTIN_GAMES } from "@/game/library";
import type { Design } from "@/game/types";
import { builtinPost, gamePost, type Post } from "@/lib/post";

export interface GameOf { post: Post; cover: string | null; maker: string | null }

const keyOf = (d: unknown) => designKey(withoutSpares(d as Design));
const ours = new Map<string, string>();
const keyOfOurs = (g: (typeof BUILTIN_GAMES)[number]) => {
  const known = ours.get(g.id) ?? keyOf(g.build());
  ours.set(g.id, known);
  return known;
};

export async function gameOf(name: string, design: unknown): Promise<GameOf | null> {
  return (await gamesOf([{ id: "", design_name: name, design }])).get("") ?? null;
}

/** What was found lately. A match keeps its board for good, and lobbies ask every few seconds. */
const lately = new Map<string, { at: number; game: GameOf | null }>();
const FRESH = 5 * 60_000;

/** What a card shows of an online game: which game it is, and a shared one's own cover. */
export async function picturesOf(matches: { id: string; design_name: string }[]): Promise<(id: string) => { builtin: string | null; cover: string | null }> {
  const now = Date.now();
  if (lately.size > 2_000) lately.clear();
  const ask = matches.filter((m) => !(now - (lately.get(m.id)?.at ?? 0) < FRESH));
  const found = await gamesOf(ask);
  for (const m of ask) lately.set(m.id, { at: now, game: found.get(m.id) ?? null });
  return (id) => {
    const game = lately.get(id)?.game;
    return { builtin: game?.post.kind === "builtin" ? game.post.id : null, cover: game?.cover ?? null };
  };
}

/** For each online game that still is a game of ours or a shared one. Boards that aren't given are looked up. */
export async function gamesOf(matches: { id: string; design_name: string; design?: unknown }[]): Promise<Map<string, GameOf>> {
  const found = new Map<string, GameOf>();
  if (!matches.length) return found;
  const names = [...new Set(matches.map((m) => m.design_name))];
  const { data: shared } = await db.from("published_games").select("id, slug, name, design, cover_url, author_id")
    .in("name", names).eq("is_hidden", false).order("created_at", { ascending: true }).limit(60);
  const worth = matches.filter((m) => shared?.some((g) => g.name === m.design_name) || BUILTIN_GAMES.some((g) => g.name === m.design_name));
  const missing = worth.filter((m) => !m.design).map((m) => m.id);
  const boards = new Map(missing.length ? ((await db.from("matches").select("id, design").in("id", missing)).data ?? []).map((m) => [m.id, m.design as unknown]) : []);
  const keys = new Map((shared ?? []).map((g) => [g.id, keyOf(g.design)]));
  for (const m of worth) {
    const board = m.design ?? boards.get(m.id);
    if (!board) continue;
    const key = keyOf(board);
    const mine = BUILTIN_GAMES.find((g) => g.name === m.design_name && keyOfOurs(g) === key);
    const theirs = !mine && shared?.find((g) => g.name === m.design_name && keys.get(g.id) === key);
    if (mine) found.set(m.id, { post: builtinPost(mine), cover: null, maker: null });
    else if (theirs) found.set(m.id, { post: gamePost(theirs), cover: theirs.cover_url, maker: theirs.author_id });
  }
  return found;
}

/** An online game counts as one play, from its first move. */
export async function countMatch(m: { host_id: string; guest_id: string | null; design_name: string; design: unknown }): Promise<void> {
  const from = await gameOf(m.design_name, m.design);
  const pieces = [...new Set((m.design as Design).placements.map((p) => p.pieceId))].filter((id) => /^u:[a-z0-9]{1,20}$/.test(id)).slice(0, 40);
  if (!from && !pieces.length) return;
  // Whoever of the two didn't make it. A maker's own game with someone else is still a game someone played.
  const player = [m.guest_id, m.host_id].find((id) => id && id !== from?.maker) ?? m.host_id;
  const { error } = await db.rpc("count_play", {
    _who: player, _player: player,
    _game_id: from?.post.kind === "game" ? from.post.id : null,
    _builtin_id: from?.post.kind === "builtin" ? from.post.id : null,
    _piece_def_ids: pieces,
  });
  if (error) throw new Error(error.message);
}
