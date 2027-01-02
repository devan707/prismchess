import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BOARDS, shown, type Leader, type Leaders, type Places, type StageTop } from "@/lib/leaders";
import { LEVELS } from "@/quests/quests";

/** Open to everyone. A visitor gets names and scores, and only boards that are big enough to show. */
export const getLeaders = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ only: z.enum(BOARDS).optional(), most: z.number().int().min(1).max(50).optional() }).parse(i))
  .handler(async ({ data }): Promise<Leaders> => {
    const [{ readBoard, playerCounts, hidesStats }, { playerHere }] = await Promise.all([import("./leaders.server"), import("./feed.server")]);
    const me = (await playerHere())?.id ?? null, which = data.only ? [data.only] : BOARDS;
    const [boards, counts, off] = await Promise.all([
      Promise.all(which.map(async (b) => [b, await readBoard(b, me, data.most ?? 25)] as const)),
      data.only ? null : playerCounts(),
      me && !data.only ? hidesStats(me) : false,
    ]);
    return {
      boards: Object.fromEntries(boards.filter(([, rows]) => rows)),
      players: counts ? shown("players", counts.players) : undefined,
      online: counts ? shown("online", counts.online) : undefined,
      off,
    };
  });

/** Who won one Dark Prism level in the fewest turns, or the least time. */
export const getFastest = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ quest: z.string().regex(/^[a-z-]{1,60}$/), level: z.enum(LEVELS), by: z.enum(["turns", "time"]) }).parse(i))
  .handler(async ({ data }): Promise<Leader[]> => {
    const [{ readFastest }, { playerHere }] = await Promise.all([import("./leaders.server"), import("./feed.server")]);
    return readFastest(data.quest, data.level, data.by, (await playerHere())?.id ?? null);
  });

const Quest = z.string().regex(/^[a-z-]{1,60}$/);
/** The records of each level of Dark Prism, or of one stage. Null until the leaderboard is big enough to show. */
export const getStageTops = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ quest: Quest.optional() }).parse(i))
  .handler(async ({ data }): Promise<StageTop[] | null> => {
    const [{ readTops }, { playerHere }] = await Promise.all([import("./leaders.server"), import("./feed.server")]);
    return readTops(data.quest ?? null, (await playerHere())?.id ?? null);
  });

/** Where the reader stands on one level. Null for a visitor. */
export const getMyPlaces = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ quest: Quest, level: z.enum(LEVELS) }).parse(i))
  .handler(async ({ data }): Promise<Places | null> => {
    const [{ readPlaces }, { playerHere }] = await Promise.all([import("./leaders.server"), import("./feed.server")]);
    const me = (await playerHere())?.id;
    return me ? readPlaces(data.quest, data.level, me) : null;
  });

/** Somebody has a page open. Counted, and shown to whoever wants to challenge them. See here_now in the database. */
export const imHere = createServerFn({ method: "POST" }).handler(async (): Promise<{ ok: true }> => {
  const [{ signedInUserId }, { visitorMark }, { supabaseAdmin }] = await Promise.all([import("./signed-in-user.server"), import("./rate-limit.server"), import("@/integrations/supabase/client.server")]);
  const { error } = await supabaseAdmin.rpc("im_here", { _who: (await signedInUserId()) ?? visitorMark() });
  if (error) console.warn("[online] not counted:", error.message);
  return { ok: true };
});
