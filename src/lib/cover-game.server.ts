// Server-only. What the Wizard gets to know about a game when he draws its cover.
import type { Design } from "@/game/types";
import { ON_COVER, type CoverGame } from "@/lib/drawing.server";

/** The ones the player names come first, also when they only turn up later in the game. */
export function forCover<T extends { name: string; there: boolean }>(pieces: T[], words: string): T[] {
  const said = words.toLowerCase(), named = (p: T) => said.includes(p.name.toLowerCase());
  return [...pieces.filter(named), ...pieces.filter((p) => p.there && !named(p))].slice(0, ON_COVER);
}

/** Null when it isn't theirs. */
export async function gameForCover(gameId: string, user: string, words: string): Promise<CoverGame | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: g } = await supabaseAdmin.from("published_games").select("name, description, design, author_id").eq("id", gameId).maybeSingle();
  if (!g || g.author_id !== user) return null;
  const [{ coverPieces }, { approvedArt }, { wardrobe }] = await Promise.all([
    import("@/lib/share-image.server"), import("@/lib/art.server"), import("@/lib/share-looks.server"),
  ]);
  const pieces = forCover(await coverPieces(g.design as unknown as Design, { loadArt: approvedArt, looks: wardrobe }), words);
  return {
    name: g.name, about: g.description,
    pieces: await Promise.all(pieces.map(async ({ name, load }) => ({ name, png: await load().catch(() => undefined) }))),
  };
}
