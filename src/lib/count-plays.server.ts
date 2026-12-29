// Server-only. Every play is counted here: against the computer, on one board, online, in a post
// on the feed, and a quest. The database holds the rules: at most five a day per person and game,
// not the maker's own, and staff don't count for our own games.
import { supabaseAdmin as rawDb } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

type Functions = Database["public"]["Functions"];
type PlayRpc<Name extends "count_play_for_makers" | "record_creation_plays", Nullable extends keyof Functions[Name]["Args"]> = (
  name: Name,
  args: Omit<Functions[Name]["Args"], Nullable> & { [Key in Nullable]: Functions[Name]["Args"][Key] | null },
) => PromiseLike<{ data: Functions[Name]["Returns"] | null; error: { message: string } | null }>;

// Generated RPC types omit SQL argument nullability. These functions deliberately
// accept null for guests and for the unused built-in/published game identifier.
// Keep null in the payload rather than replacing it with a bogus UUID or string.
const db = rawDb as unknown as {
  rpc: PlayRpc<"count_play_for_makers", "_player" | "_game_id" | "_builtin_id">
    & PlayRpc<"record_creation_plays", "_player" | "_game_id">
    & typeof rawDb.rpc;
};

export interface Played {
  /** The player's account, or a mark for someone without one. */
  who: string;
  player: string | null;
  gameId: string | null;
  builtinId: string | null;
  pieceDefIds: string[];
}

export async function countPlay({ who, player, gameId, builtinId, pieceDefIds }: Played): Promise<void> {
  if (!gameId && !builtinId && !pieceDefIds.length) return;
  // The number on the cards, and the points and the bell for whoever made it.
  const { data: makers, error: counted } = await db.rpc("count_play_for_makers", {
    _who: who, _player: player, _game_id: gameId, _builtin_id: builtinId, _piece_def_ids: pieceDefIds,
  });
  if (counted) console.warn("[plays] not counted:", counted.message);
  if (makers?.length) {
    const { refreshMaker } = await import("./levels.server");
    for (const m of makers) {
      const { error: untold } = await db.rpc("notice_plays", { _maker: m.maker, _kind: m.kind, _name: m.name, _link: m.link });
      if (untold) console.warn("[plays] notice failed:", untold.message);
      await refreshMaker(m.maker).catch((e) => console.warn("[levels] not counted:", (e as Error).message));
    }
  }
  if (!pieceDefIds.length && !gameId) return;
  const { error } = await db.rpc("record_creation_plays", { _piece_def_ids: pieceDefIds, _game_id: gameId, _player: player });
  if (error) throw new Error(error.message);
}
