import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MOST_MOVES } from "@/lib/board-post";

/** The longest comment with a moment. More can be said in the post's replies. */
export const MOMENT_COMMENT = 500;

const Which = z.object({ source: z.enum(["solo", "multiplayer"]), id: z.string().uuid() });

/** Whether a moment of this game can go in a post, and whether the game is one only they have.
 *  An opponent's own game can't: it stays theirs to share. */
export const mayShareMoment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Which.parse(i))
  .handler(async ({ data, context }): Promise<{ own: boolean } | null> => {
    const g = await (await import("./board-post.server")).gameToPost(context.userId, data).catch(() => null);
    return g && { own: g.own };
  });

/** Posts an awesome moment to the feed, as an ordinary post of theirs: the same rules, limits,
 *  reports and way to delete it. */
export const shareMoment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Which.extend({ move: z.number().int().min(1).max(MOST_MOVES), comment: z.string().trim().max(MOMENT_COMMENT) }).parse(i))
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { keepBoard, momentFromGame } = await import("./board-post.server");
    const { title, board, post } = await momentFromGame(context.userId, data);
    const { data: row, error } = await context.supabase.from("forum_topics").insert({ title, body: data.comment, author_id: context.userId }).select("id").single();
    if (error) throw new Error(error.message);
    await keepBoard(row.id, board, post);
    return { id: row.id };
  });
