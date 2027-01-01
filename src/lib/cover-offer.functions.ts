import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { firstCoverFree } from "@/lib/cover-offer";

export const coverOffer = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: game, error } = await context.supabase.from("published_games")
      .select("first_cover_at, cover_draft").eq("id", data.gameId).eq("author_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!game) throw new Error("You can only change your own cover.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: claimed, error: claimError } = await supabaseAdmin.from("first_cover_drawings").select("game_id").eq("game_id", data.gameId).maybeSingle();
    if (claimError) throw new Error(claimError.message);
    const freeUpload = firstCoverFree(game.first_cover_at);
    return { freeUpload, freeDrawing: freeUpload && !claimed, draft: game.cover_draft };
  });

export const publishCoveredGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: game, error } = await context.supabase.from("published_games")
      .select("name, slug, design, cover_draft").eq("id", data.gameId).eq("author_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!game) throw new Error("You can only publish your own game.");
    if (game.cover_draft) await (await import("./gatekeeper.server")).atGate("game", game.design);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: publishError } = await supabaseAdmin.rpc("publish_covered_game", { _user: context.userId, _game: data.gameId });
    if (publishError) throw new Error(publishError.message);
    if (game.cover_draft) await (await import("./piece-credits.server")).tellPieceMakers({ name: game.name, slug: game.slug }, context.userId, game.design as unknown as import("@/game/types").Design);
    return { id: data.gameId, slug: game.slug };
  });