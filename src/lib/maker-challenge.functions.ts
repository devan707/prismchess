import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { designKey } from "@/game/design-key";
import { BUILTIN_GAMES } from "@/game/library";
import type { Design } from "@/game/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanDesignArt } from "@/lib/art-url";
import { designProblem, timeBudget } from "@/lib/match-rules";
import { askLine, canAsk, CHALLENGE_TIMES, isHere, LIVE_ASK_MS, meantFor, SLOW_TIME, type ForMaker } from "@/lib/maker-challenge";
import { DAILY_INVITE_MS, LINK_INVITE_MS, LOBBY_INVITE_MS } from "@/lib/invite-time";

const Game = z.object({ kind: z.enum(["game", "builtin"]), id: z.string().min(1).max(120) });

/** Who made a shared game, for the button after playing it. Null for one of ours, your own, or when
 *  nobody is there to ask. */
export const makerOf = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ game: z.string().min(1).max(120) }).parse(i))
  .handler(async ({ data }): Promise<{ id: string; name: string } | null> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const byId = z.string().uuid().safeParse(data.game).success;
    const { data: g } = await db.from("published_games").select("author_id").eq(byId ? "id" : "slug", data.game).eq("is_hidden", false).maybeSingle();
    if (!g || !canAsk(g.author_id)) return null;
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const p = (await publicProfiles([g.author_id])).get(g.author_id);
    return p ? { id: p.id, name: p.display_name || p.username } : null;
  });

/** Whether the maker of a shared game is online right now. Only for players, and never across a block. */
export const makerHere = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: z.string().min(1).max(120) }).parse(i))
  .handler(async ({ data, context }): Promise<{ here: boolean }> => {
    const me = context.userId;
    if (context.claims.is_anonymous) return { here: false };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const byId = z.string().uuid().safeParse(data.game).success;
    const { data: g } = await db.from("published_games").select("author_id").eq(byId ? "id" : "slug", data.game).eq("is_hidden", false).maybeSingle();
    if (!g || !canAsk(g.author_id)) return { here: false };
    const [{ data: seen, error: seenError }, { data: block, error: blockError }] = await Promise.all([
      db.from("here_now").select("seen_at").eq("who", g.author_id).maybeSingle(),
      db.from("blocks").select("blocker_id").or(`and(blocker_id.eq.${me},blocked_id.eq.${g.author_id}),and(blocker_id.eq.${g.author_id},blocked_id.eq.${me})`).limit(1),
    ]);
    if (seenError || blockError) throw new Error("Couldn't check who is online.");
    return { here: !block?.length && isHere(seen?.seen_at) };
  });

/** Tells the maker, in the bell and on their phone, and by email when there's no rush. */
async function askMaker(maker: string, from: string, m: { id: string; name: string; token: string; time: string }): Promise<void> {
  const { tellPlayer } = await import("./match-notices.server");
  const slow = m.time === SLOW_TIME;
  await tellPlayer(maker, { kind: "match_challenge", matchId: m.id, title: `${from} challenges you`, body: askLine(m.name, m.time), link: `/multiplayer/join/${encodeURIComponent(m.token)}`, now: !slow });
  if (!slow) return;
  const { afterAnswer } = await import("./after-answer.server");
  afterAnswer("challenge", import("./turn-email.server").then((e) => e.emailChallenge(maker, { id: m.id, game: m.name, token: m.token }, from)));
}

/** A game with a person. At 3 days a move, unless `time` says otherwise, nobody has to be there at the
 *  same time. With `maker` the one who made it is asked first. If someone already waits to play this very game, `how` is "join", and the page sits down there. */
export const playSomeone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ game: Game, maker: z.boolean(), time: z.enum(CHALLENGE_TIMES).default(SLOW_TIME), /** Tried, and no longer there. */ skip: z.array(z.string().uuid()).max(5).optional() }).parse(i))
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
    const { data: rows } = await db.from("matches").select("id, host_id, visibility, design").eq("status", "open").eq("time_control", data.time)
      .or(`visibility.eq.public,host_id.eq.${me}`).gt("expires_at", now).order("created_at").limit(60);
    const same = (rows ?? []).filter((r) => designKey(r.design as unknown as Design) === key);
    const { data: blocks } = await db.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`);
    const blocked = new Set((blocks ?? []).flatMap((b) => [b.blocker_id, b.blocked_id]));
    const maker = data.maker && author && author !== me && !blocked.has(author) && canAsk(author) ? author : null;

    if (data.maker && !maker) throw new Error("This maker isn't available to challenge.");

    let mine = same.filter((r) => r.host_id === me);
    if (maker && mine.length) {
      // A friend's link or a lobby game of the same board isn't the challenge they mean.
      const { data: notes } = await db.from("match_events").select("match_id").in("match_id", mine.map((r) => r.id)).eq("kind", "system").eq("payload->>to", maker);
      mine = mine.filter((r) => notes?.some((n) => n.match_id === r.id));
    }
    if (mine[0]) return { id: mine[0].id, how: "waiting" };

    const there = same.find((r) => r.visibility === "public" && !blocked.has(r.host_id) && !data.skip?.includes(r.id) && (!maker || r.host_id === maker));
    if (there) return { id: there.id, how: "join" };

    const { withinLimit } = await import("@/lib/rate-limit.server");
    if (maker && !(await withinLimit(`challenge:${me}`, 10, 86_400))) throw new Error("That's a lot of challenges for one day. Try again tomorrow.");
    const slow = data.time === SLOW_TIME, budget = timeBudget(data.time)!.startMs;
    const { data: row, error } = await context.supabase.from("matches").insert({
      host_id: me, design: cleanDesignArt(design) as never, design_name: name.slice(0, 80), time_control: data.time, host_color: Math.random() < 0.5 ? "w" : "b",
      visibility: maker ? "link" : "public", rated: false, white_time_ms: budget, black_time_ms: budget, turn: "w",
      expires_at: new Date(Date.now() + (maker ? (slow ? LINK_INVITE_MS : LIVE_ASK_MS) : slow ? DAILY_INVITE_MS : LOBBY_INVITE_MS)).toISOString(),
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
    await askMaker(maker, called(me), { id, name, token: row.share_token as string, time: data.time });
    return { id, how: "asked" };
  });

/** The maker didn't answer a game on the clock, so it becomes one at 3 days a move. They have a new day to take it. */
export const makeItSlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ matchId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const me = context.userId;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: m }, { data: events }] = await Promise.all([
      db.from("matches").select("design_name, share_token, time_control").eq("id", data.matchId).eq("host_id", me).maybeSingle(),
      db.from("match_events").select("kind, payload").eq("match_id", data.matchId).eq("kind", "system"),
    ]);
    const asked = meantFor(events ?? []);
    if (!m || !asked) throw new Error("This challenge ran out. Go back to the game and send a new one.");
    if (m.time_control === SLOW_TIME) return { ok: true };
    const budget = timeBudget(SLOW_TIME)!.startMs, now = Date.now();
    const { data: changed, error } = await db.from("matches").update({
      time_control: SLOW_TIME, white_time_ms: budget, black_time_ms: budget,
      created_at: new Date(now).toISOString(), expires_at: new Date(now + LINK_INVITE_MS).toISOString(),
    } as never).eq("id", data.matchId).eq("host_id", me).eq("status", "open").eq("time_control", m.time_control).select("id");
    if (error) throw new Error("That didn't work. Try again.");
    if (!changed?.length) throw new Error(`${asked.name} just joined. Your game is about to start.`);
    const token = m.share_token as string;
    await db.from("notifications").delete().eq("user_id", asked.to).eq("kind", "match_challenge").eq("link", `/multiplayer/join/${encodeURIComponent(token)}`);
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const p = (await publicProfiles([me])).get(me);
    await askMaker(asked.to, p?.display_name || p?.username || "A player", { id: data.matchId, name: m.design_name, token, time: SLOW_TIME });
    return { ok: true };
  });
