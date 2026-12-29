// Server-only. A game or piece that goes with a forum post is kept by its id. This turns the
// ids into cards, as they are now: nothing for one that was hidden or deleted since.
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { oursOf } from "@/lib/ours";
import { builtinPost, gamePost, piecePost, type Post } from "@/lib/post";
import { publicProfiles, type PublicProfile } from "@/lib/public-profiles.server";

export interface SharedIds { shared_game_id?: string | null; shared_piece_id?: string | null; shared_builtin_id?: string | null }
export interface SharedCard {
  post: Post;
  line: string;
  by: PublicProfile | null;
  /** A shared game's own cover. One of ours has its picture in the app. */
  cover: string | null;
  /** A piece draws itself. */
  piece: { def: Json; image_url: string | null } | null;
  /** What its maker asked the Wizard for. */
  wish?: string | null;
}

export async function sharedCards(posts: SharedIds[]): Promise<(p: SharedIds) => SharedCard | null> {
  const ids = (k: keyof SharedIds) => [...new Set(posts.flatMap((p) => (p[k] ? [p[k]] : [])))];
  const [gameIds, pieceIds] = [ids("shared_game_id"), ids("shared_piece_id")];
  const [games, pieces] = await Promise.all([
    gameIds.length ? db.from("published_games").select("id, slug, name, description, cover_url, author_id, wish" as "id, slug, name, description, cover_url, author_id").in("id", gameIds).eq("is_hidden", false) : { data: [] },
    pieceIds.length ? db.from("custom_pieces").select("id, slug, name, description, def, image_url, author_id, wish" as "id, slug, name, description, def, image_url, author_id").in("id", pieceIds).eq("visibility", "public").eq("is_hidden", false) : { data: [] },
  ]);
  const by = await publicProfiles([...(games.data ?? []), ...(pieces.data ?? [])].map((x) => x.author_id));
  const cards = new Map<string, SharedCard>();
  for (const g of games.data ?? []) cards.set(g.id, { post: gamePost(g), line: g.description, by: by.get(g.author_id) ?? null, cover: g.cover_url, piece: null, wish: (g as { wish?: string | null }).wish });
  for (const p of pieces.data ?? []) cards.set(p.id, { post: piecePost(p), line: p.description, by: by.get(p.author_id ?? "") ?? null, cover: null, piece: { def: p.def, image_url: p.image_url }, wish: (p as { wish?: string | null }).wish });
  return (p) => {
    const ours = oursOf(p.shared_builtin_id);
    if (ours) return { post: builtinPost(ours), line: ours.description, by: null, cover: null, piece: null };
    return cards.get(p.shared_game_id ?? p.shared_piece_id ?? "") ?? null;
  };
}
