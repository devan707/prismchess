import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LEVELS } from "./quests";
import { MOST_MOVES } from "./wins";

const Win = z.object({
  quest: z.string().min(1).max(60),
  level: z.enum(LEVELS),
  moves: z.array(z.number().int().nonnegative()).min(1).max(MOST_MOVES),
  ms: z.number().int().positive().max(1_000_000_000).nullish(),
});

export type Kept = "kept" | "had" | "refused";

/** Gives the chest for a won quest. The raid is played over on the server first: every move has
 *  to be allowed, the last one has to win, and the enemies have to play the way they do on that
 *  level. What it can't know: the clock and the take backs, which the device counts. */
export const keepChest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Win.parse(i))
  .handler(async ({ data, context }): Promise<{ result: Kept }> => {
    if (context.claims.is_anonymous) throw new Error("Sign in first.");
    const { giveChest } = await import("./give-chest.server");
    return { result: await giveChest(context.supabase, context.userId, data) };
  });
