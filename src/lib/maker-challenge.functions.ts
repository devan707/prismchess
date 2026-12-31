import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { designKey } from "@/game/design-key";
import { BUILTIN_GAMES } from "@/game/library";
import type { Design } from "@/game/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanDesignArt } from "@/lib/art-url";
import { isFormer } from "@/lib/former";
import { NPCS } from "@/lib/npcs";
import { designProblem, timeBudget } from "@/lib/match-rules";
import type { ForMaker } from "@/lib/maker-challenge";
import { DAILY_INVITE_MS, LINK_INVITE_MS } from "@/lib/invite-time";

const Game = z.object({ kind: z.enum(["game", "builtin"]), id: z.string().min(1).max(120) });

/** Who made a shared game, for the button after playing it. Null for one of ours, your own, or when
 *  nobody is there to ask. */
export const makerOf = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ game: z.string().min(1).max(120) }).parse(i))
  .handler(async ({ data }): Promise<{ id: string; name: string } | null> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const byId = z.string().uuid().safeParse(data.game).success;
    const { data: g } = await db.from("published_games").select("author_id").eq(byId ? "id" : "slug", data.game).eq("is_hidden", false).maybeSingle();
    if (!g || isFormer(g.author_id) || NPCS.some((n) => n.id === g.author_id)) return null;
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const p = (await publicProfiles([g.author_id])).get(g.author_id);
    return p ? { id: p.id, name: p.display_name || p.username } : null;
  });

/** A game at 3 days a move, so nobody has to be there at the same time. With `maker` the one who made
 *  it is asked first. If someone already waits to play this very game, `how` is "join", and the page sits down there. */
export const playSomeone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: Game, maker: z.boolean(), /** Tried, and no longer there. */ skip: z.array(z.string().uuid()).max(5).optional() }).parse(i))
  .handler(async ({ data, context }): Promise<{ id: string; how: "join" | "asked" | "posted" | "waiting" }> => {
    const me = context.userId;
    if (context.claims.is_anonymous) throw new Error("This needs a free account.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    let design: Design, name: string, author: string | null = null;
    if (data.game.kind === "builtin") {
      const g = BUILTIN_GAMES.find((b) => b.id === data.game.id);
      if (!g) throw new Error("That game isn't here any more.");
      design = g.build(); name = g.name;
    } else {
      const byId = z.string().uuid().safeParse(data.game.id).success;
      const { data: g } = await db.from("published_games").select("name, design, author_id").eq(byId ? "id" : "slug", data.game.id).eq("is_hidden", false).maybeSingle();
      if (!g) throw new Error("That game isn't here any more.");
      design = g.design as unknown as Design; name = g.name; author = g.author_id;
    }
    const problem = designProblem(design as never);
    if (problem) throw new Error(problem);

    const key = designKey(design), now = new Date().toISOString();
    const { data: rows } = await db.from("matches").select("id, host_id, visibility, design").eq("status", "open").eq("time_control", "3day")
      .or(`visibility.eq.public,host_id.eq.${me}`).gt("expires_at", now).order("created_at").limit(60);
    const same = (rows ?? []).filter((r) => designKey(r.design as unknown as Design) === key);
    const mine = same.find((r) => r.host_id === me);
    if (mine) return { id: mine.id, how: "waiting" };

    const { data: blocks } = await db.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`);
    const blocked = new Set((blocks ?? []).flatMap((b) => [b.blocker_id, b.blocked_id]));
    const maker = data.maker && author && author !== me && !blocked.has(author) && !isFormer(author) && !NPCS.some((n) => n.id === author) ? author : null;
    const there = same.find((r) => r.visibility === "public" && !blocked.has(r.host_id) && !data.skip?.includes(r.id) && (!maker || r.host_id === maker));
    if (there) return { id: there.id, how: "join" };

    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (maker && !(await withinLimit(`challenge:${me}`, 10, 86_400))) throw new Error("That's a lot of challenges for one day. Try again tomorrow.");
    const budget = timeBudget("3day")!.startMs;
    const { data: row, error } = await context.supabase.from("matches").insert({
      host_id: me, design: cleanDesignArt(design) as never, design_name: name.slice(0, 80), time_control: "3day", host_color: Math.random() < 0.5 ? "w" : "b",
      visibility: maker ? "link" : "public", rated: false, white_time_ms: budget, black_time_ms: budget, turn: "w",
      expires_at: new Date(Date.now() + (maker ? LINK_INVITE_MS : DAILY_INVITE_MS)).toISOString(),
    }).select("id, share_token").single();
    if (error) throw new Error(error.message);
    const id = row.id as string;
    if (!maker) return { id, how: "posted" };

    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const names = await publicProfiles([me, maker]), called = (p: string) => names.get(p)?.display_name || names.get(p)?.username || "A player";
    const note: ForMaker = { what: "challenge", to: maker, name: called(maker) };
    const { error: nErr } = await db.from("match_events").insert({ match_id: id, kind: "system", actor_id: me, payload: note } as never);
    // Without the note it would never open to everyone, so it does right away.
    if (nErr) await db.from("matches").update({ visibility: "public" }).eq("id", id);
    const token = row.share_token as string;
    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(maker, { kind: "match_challenge", matchId: id, title: `${called(me)} challenges you`, body: `They want to play you at your game "${name}". 3 days a move.`, link: `/multiplayer/join/${encodeURIComponent(token)}` });
    const { afterAnswer } = await import("./after-answer.server");
    afterAnswer("challenge", import("./turn-email.server").then((m) => m.emailChallenge(maker, { id, game: name, token }, called(me))));
    return { id, how: "asked" };
  });
