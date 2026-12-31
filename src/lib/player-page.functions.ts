import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Design, PieceDef } from "@/game/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { badgesByPlayer } from "@/lib/badges.functions";

export type FavoriteKind = "piece" | "game";

/** The parts of a design a picture needs. */
export type BoardPicture = Pick<Design, "rows" | "cols" | "squares" | "rules" | "placements" | "customPieces">;

export interface PlayerPagePiece {
  id: string;
  slug: string;
  name: string;
  def: PieceDef;
  image_url: string | null;
  like_count: number;
  comment_count: number;
  play_count: number;
  comments_off: boolean;
}

export interface PlayerPageGame {
  id: string;
  slug: string;
  name: string;
  description: string;
  design: BoardPicture;
  cover_url: string | null;
  like_count: number;
  comment_count: number;
  play_count: number;
  rating_count: number;
  rating_sum: number;
  comments_off: boolean;
}

export interface PlayerPageFavorite {
  kind: FavoriteKind;
  id: string;
  slug: string;
  name: string;
  def: PieceDef | null;
  image_url: string | null;
  design: BoardPicture | null;
  /** A game's own cover. */
  cover_url?: string | null;
}

export interface PlayerPage {
  profile: {
    id: string;
    username: string;
    /** Null until the player has chosen a name themselves. */
    display_name: string | null;
    has_chosen_name: boolean;
    avatar: string | null;
    avatar_url: string | null;
    /** Year and month, e.g. "2026-12". */
    joined: string;
  };
  /** Null when the player hides them. */
  stats: { played: number; won: number; drawn: number } | null;
  stats_hidden: boolean;
  piece_count: number;
  game_count: number;
  pieces: PlayerPagePiece[];
  games: PlayerPageGame[];
  favorites: PlayerPageFavorite[];
  /** Badge ids, oldest first. */
  badges: string[];
  /** The badge they show first beside their name. */
  featured: string | null;
  points: number;
  level: number;
}

export const getPlayerPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ username: z.string().min(1).max(40) }).parse(i))
  .handler(async ({ data, context }): Promise<Json> => {
    const { data: row, error } = await context.supabase.rpc("player_page", { _username: data.username });
    if (error) throw new Error(error.message);
    const page = row as unknown as PlayerPage | null;
    if (!page) return null;
    const [badges, standing, games, pieces] = await Promise.all([
      badgesByPlayer(context.supabase, [page.profile.id]),
      context.supabase.from("player_levels").select("points, level").eq("user_id", page.profile.id).maybeSingle(),
      context.supabase.from("published_games").select("id, cover_url, play_count, rating_count, rating_sum, comments_off").in("id", [...page.games, ...page.favorites.filter((f) => f.kind === "game")].map((g) => g.id)),
      context.supabase.from("custom_pieces").select("id, comment_count, play_count, comments_off").in("id", page.pieces.map((p) => p.id)),
    ]);
    const more = <T extends { id: string }>(rows: T[] | null, id: string) => rows?.find((r) => r.id === id);
    return {
      ...page,
      badges: badges[page.profile.id]?.badges ?? [],
      featured: badges[page.profile.id]?.featured ?? null,
      points: standing.data?.points ?? 0,
      level: standing.data?.level ?? 1,
      games: page.games.map((g) => ({ ...g, ...more(games.data, g.id), design: boardPicture(g.design) })),
      pieces: page.pieces.map((p) => ({ ...p, ...more(pieces.data, p.id) })),
      favorites: page.favorites.map((f) => ({ ...f, cover_url: more(games.data, f.id)?.cover_url ?? null, design: f.design && boardPicture(f.design) })),
    } as unknown as Json;
  });

/** A saved design can carry pieces its maker had around but didn't use, some of
 *  them private. Keep only what stands on the board. */
function boardPicture(design: BoardPicture): BoardPicture {
  const onBoard = new Set((design.placements ?? []).map((p) => p.pieceId));
  return {
    rows: design.rows,
    cols: design.cols,
    ...(design.squares?.length ? { squares: design.squares } : {}),
    ...(design.rules ? { rules: design.rules } : {}),
    placements: design.placements ?? [],
    customPieces: (design.customPieces ?? []).filter((p) => onBoard.has(p.id)),
  };
}

export interface FavoriteChoice {
  kind: FavoriteKind;
  id: string;
  name: string;
}

/** What the caller can pin: their own public pieces and games, and ones they liked. */
export const listFavoriteChoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FavoriteChoice[]> => {
    const { supabase, userId } = context;
    const [pieceLikes, gameLikes] = await Promise.all([
      supabase.from("piece_likes").select("piece_id").eq("user_id", userId).limit(100),
      supabase.from("game_likes").select("game_id").eq("user_id", userId).limit(100),
    ]);
    if (pieceLikes.error) throw new Error(pieceLikes.error.message);
    if (gameLikes.error) throw new Error(gameLikes.error.message);
    const likedPieces = pieceLikes.data.map((r) => r.piece_id);
    const likedGames = gameLikes.data.map((r) => r.game_id);
    const [pieces, games] = await Promise.all([
      supabase
        .from("custom_pieces")
        .select("id, name")
        .eq("visibility", "public")
        .eq("is_hidden", false)
        .or([`author_id.eq.${userId}`, ...(likedPieces.length ? [`id.in.(${likedPieces.join(",")})`] : [])].join(","))
        .order("name")
        .limit(200),
      supabase
        .from("published_games")
        .select("id, name")
        .eq("is_hidden", false)
        .or([`author_id.eq.${userId}`, ...(likedGames.length ? [`id.in.(${likedGames.join(",")})`] : [])].join(","))
        .order("name")
        .limit(200),
    ]);
    if (pieces.error) throw new Error(pieces.error.message);
    if (games.error) throw new Error(games.error.message);
    return [
      ...games.data.map((g) => ({ kind: "game" as const, id: g.id, name: g.name })),
      ...pieces.data.map((p) => ({ kind: "piece" as const, id: p.id, name: p.name })),
    ];
  });

export const saveFavorites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({ favorites: z.array(z.object({ kind: z.enum(["piece", "game"]), id: z.string().uuid() })).max(3) })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_profile_favorites", {
      _kinds: data.favorites.map((f) => f.kind),
      _ids: data.favorites.map((f) => f.id),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setShowStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ show: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles").update({ show_stats: data.show }).eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
