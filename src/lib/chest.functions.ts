import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { SHARDS, type Chest } from "@/lib/shards";

const NOT_NOW = "The Wizard can't draw right now. Your shards are back in your chest.";
const LOST_A_DAY = 2;
const RESTING = "The Wizard has drawn all he can today. Your shards are back in your chest. Try again tomorrow, or pick a look here.";

/** The player's own chest. The first look each day fills it up. Null for a guest, who has none.
 *  `known` is only for one that has been opened before, or that has something coming, as every badge
 *  does: nobody else needs one before they use it. */
export const openChest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ known: z.boolean().optional() }).parse(i ?? {}))
  .handler(async ({ data, context }): Promise<Chest | null> => {
    if (context.claims.is_anonymous) return null;
    // A friend who joined from a link, or who brought one, has something coming once the friend has played.
    const { friendPresents } = await import("@/lib/friends-brought.server");
    const friends = await friendPresents(context.userId).catch(() => false);
    if (data.known && !friends) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [{ data: has }, { data: gift }] = await Promise.all([
        supabaseAdmin.from("chests" as never).select("user_id").eq("user_id", context.userId).maybeSingle(),
        supabaseAdmin.from("player_badges").select("badge").eq("user_id", context.userId).limit(1),
      ]);
      if (!has && !gift?.length) return null;
    }
    const { checkPlayed, shards } = await import("@/lib/shards.server");
    await checkPlayed(context.userId).catch(() => {});
    const chest = await shards<Chest>("open_chest", { _user: context.userId });
    if (chest.won.length) await shards("chest_told", { _user: context.userId });
    return chest;
  });

/** How full the community chest is. Everybody can see it. */
export const communityChest = createServerFn({ method: "GET" }).handler(async (): Promise<number> => {
  const { shards } = await import("@/lib/shards.server");
  return shards<number>("community_shards");
});

/** Two pictures to pick from. Nothing is kept here: the one they pick goes through the same editor
 *  and the same check as a picture of their own. `id` is the page's own number for this drawing. */
export const drawPiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ text: z.string().trim().min(2).max(200), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true; pictures: string[]; half?: boolean; chest: Chest } | { ok: false; error: string; chest: Chest | null }> => {
    if (context.claims.is_anonymous) return { ok: false, error: "Drawing needs a free account.", chest: null };
    const { giveOneBack, shards, spendOnOne } = await import("@/lib/shards.server");
    const { playerMay, takeMakerAi } = await import("@/lib/maker-ai.server");
    const { drawOne } = await import("@/lib/drawing.server");
    if (!(await playerMay(context.userId, "drawing"))) return { ok: false, error: "The Wizard has drawn a lot for you today. Try again tomorrow, or pick a look here.", chest: null };
    const { paid, ...chest } = await spendOnOne(context.userId, data.id, SHARDS.drawing);
    if (!paid) return { ok: false, error: `A drawing takes ${SHARDS.drawing} shards.`, chest };
    let pictures: string[] = [], why = NOT_NOW;
    try {
      const key = process.env.LOVABLE_API_KEY;
      const may = key ? await takeMakerAi("drawing") : "unknown";
      if (may === "day") why = RESTING;
      if (key && may === "ok") {
        const both = await Promise.allSettled([drawOne(key, data.text, 0), drawOne(key, data.text, 1)]);
        pictures = both.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
        for (const r of both) if (r.status === "rejected") console.warn("[wizard] drawing failed:", (r.reason as Error).message);
      }
    } catch (e) {
      console.warn("[wizard] drawing failed:", (e as Error).message);
    }
    // They may have asked him something else in the meantime, so the count is a new one.
    if (pictures.length > 1) return { ok: true, pictures, chest: await shards<Chest>("open_chest", { _user: context.userId }).catch(() => chest) };
    try {
      // Only one came out, so half of it goes back.
      if (pictures.length) return { ok: true, pictures, half: true, chest: await giveOneBack(context.userId, data.id, Math.ceil(SHARDS.drawing / 2)) };
      return { ok: false, error: why, chest: await giveOneBack(context.userId, data.id) };
    } catch (e) {
      console.warn("[wizard] shards not returned:", (e as Error).message);
      return pictures.length ? { ok: true, pictures, chest } : { ok: false, error: "The Wizard can't draw right now. Try again in a moment.", chest };
    }
  });

/** The answer never came: the phone lost its connection, or the page was closed. What it cost goes back,
 *  a few times a day at most, because only the page knows that the pictures didn't arrive. */
export const lostDrawing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ back: number; chest: Chest | null }> => {
    if (context.claims.is_anonymous) return { back: 0, chest: null };
    const { giveOneBack, shards } = await import("@/lib/shards.server");
    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (!(await withinLimit(`maker:lost:${context.userId}`, LOST_A_DAY, 86_400))) return { back: 0, chest: await shards<Chest>("open_chest", { _user: context.userId }) };
    const { back, ...chest } = await giveOneBack(context.userId, data.id);
    return { back, chest };
  });
