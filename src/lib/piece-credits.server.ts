// Server-only. Credit where it's due: whose pieces are in a shared game. It goes by the record, a piece
// that was remixed or used as it is, so the game's maker neither writes it nor takes it off.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Design } from "@/game/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { pageOf } from "@/lib/post";
import { publicProfiles, type PublicProfile } from "@/lib/public-profiles.server";

const db = supabaseAdmin as unknown as SupabaseClient;

export interface PieceCredit { maker: PublicProfile; pieces: string[] }
interface Origin { id: string; name: string; author_id: string }

/** The other players whose pieces this game is played with, and which pieces. */
async function origins(authorId: string | null, design: Design | null | undefined): Promise<Origin[]> {
  const ids = [...new Set((design?.customPieces ?? []).map((p) => p.id).filter((id) => typeof id === "string" && id.length < 80))];
  if (!ids.length || !authorId) return [];
  // Their own copies of these pieces say what they were remixed from. Another player's piece can be in it as it is, too.
  const [{ data: mine }, { data: asIs }] = await Promise.all([
    db.from("custom_pieces").select("remixed_from_id").eq("author_id", authorId).in("def->>id", ids).not("remixed_from_id", "is", null),
    db.from("custom_pieces").select("id, name, author_id").in("def->>id", ids).neq("author_id", authorId).eq("visibility", "public").eq("is_hidden", false),
  ]);
  const from = [...new Set((mine ?? []).map((m) => m.remixed_from_id as string))];
  const { data: remixed } = from.length
    ? await db.from("custom_pieces").select("id, name, author_id").in("id", from).neq("author_id", authorId).eq("visibility", "public").eq("is_hidden", false)
    : { data: [] };
  const all = new Map<string, Origin>();
  for (const o of [...(remixed ?? []), ...(asIs ?? [])] as Origin[]) all.set(o.id, o);
  return [...all.values()];
}

export async function pieceCredits(authorId: string | null, design: Design | null | undefined): Promise<PieceCredit[]> {
  try {
    const found = await origins(authorId, design);
    if (!found.length) return [];
    const profiles = await publicProfiles([...new Set(found.map((o) => o.author_id))]);
    return [...profiles].map(([id, maker]) => ({ maker, pieces: [...new Set(found.filter((o) => o.author_id === id).map((o) => o.name))] }));
  } catch (e) {
    console.warn("[credits]", (e as Error).message);
    return [];
  }
}

/** Tells each of them, once for a game, that their piece is in it. Never fails the share. */
export async function tellPieceMakers(game: { slug: string; name: string }, authorId: string, design: Design | null | undefined): Promise<void> {
  try {
    const found = await origins(authorId, design);
    if (!found.length) return;
    const link = pageOf({ kind: "game", slug: game.slug }), people = [...new Set(found.map((o) => o.author_id))];
    const [{ data: told }, { data: blocks }, { data: me }] = await Promise.all([
      db.from("notifications").select("user_id").eq("kind", "piece_used").eq("link", link).in("user_id", people),
      db.from("blocks").select("blocker_id").eq("blocked_id", authorId).in("blocker_id", people),
      db.from("profiles").select("username, display_name").eq("id", authorId).maybeSingle(),
    ]);
    const by = me?.display_name || me?.username || "A player";
    const rows = people.filter((id) => !told?.some((t) => t.user_id === id) && !blocks?.some((b) => b.blocker_id === id)).map((user_id) => {
      const theirs = [...new Set(found.filter((o) => o.author_id === user_id).map((o) => o.name))];
      return { user_id, kind: "piece_used", title: `${by} used your ${theirs.length === 1 ? `piece ${theirs[0]}` : "pieces"} in a game`, body: `${game.name}. Your name is on its page.`, link };
    });
    if (rows.length) await db.from("notifications").insert(rows);
  } catch (e) {
    console.warn("[credits] notice:", (e as Error).message);
  }
}
