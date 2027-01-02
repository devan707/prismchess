import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { codeOf } from "@/lib/friend-code";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import type { Design, Move, Color } from "@/game/types";
import { currentState, designProblem, outcomeOf, refereeMove, timeBudget, timeoutOutcome } from "@/lib/match-rules";
import { designKey } from "@/game/design-key";
import { gameStatus } from "@/game/rules";
import { cleanDesignArt } from "@/lib/art-url";
import { DAILY_INVITE_MS, LINK_INVITE_MS, LOBBY_INVITE_MS } from "@/lib/invite-time";
import { mustWait, SEAT_FOR_OTHERS_MS, type BackOut, type PutBack } from "@/lib/back-out";
import { beforeStart, cameDown, COUNTDOWN_MS, isOldNews, READY_GRACE_MS, readyUntil, tooLate } from "@/lib/ready-step";


/** Signed in without an account: may play by link, nothing else. */
function isGuest(claims: unknown): boolean {
  return (claims as { is_anonymous?: boolean } | null)?.is_anonymous === true;
}

type PublicName = { username: string; display_name: string | null };

async function publicName(userId: string | null | undefined): Promise<PublicName | null> {
  if (!userId) return null;
  const { publicProfiles } = await import("@/lib/public-profiles.server");
  const p = (await publicProfiles([userId])).get(userId);
  return p ? { username: p.username, display_name: p.display_name } : null;
}
const budgetMsFor = (tc: string): number => timeBudget(tc)?.startMs ?? 10 * 60 * 1000;
const isPerMove = (tc: string): boolean => timeBudget(tc)?.perMove ?? false;
/** When a game nobody has joined goes away. */
const openUntil = (visibility: string, tc: string) =>
  new Date(Date.now() + (visibility === "link" ? LINK_INVITE_MS : isPerMove(tc) ? DAILY_INVITE_MS : LOBBY_INVITE_MS)).toISOString();

// "10min", "10min+5s" or "3day". See src/lib/chess-setup.ts.
const TimeControl = z.string().max(12).refine((v) => timeBudget(v) !== null, { message: "Invalid time control" });
const Visibility = z.enum(["public", "link"]);
const ColorSchema = z.enum(["w", "b"]);

// Loose Move shape — server stores it as jsonb and replays via the engine when needed.
const MoveSchema = z.object({}).passthrough();
const DesignSchema = z.object({}).passthrough();

// ─── Create ─────────────────────────────────────────────────────────────────
export const createChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        design: DesignSchema,
        designName: z.string().min(1).max(80),
        timeControl: TimeControl,
        hostColor: ColorSchema,
        visibility: Visibility,
        rated: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const budget = budgetMsFor(data.timeControl);
    if (isGuest(context.claims) && data.visibility !== "link") {
      throw new Error("Make a free account to post in the public lobby.");
    }
    const problem = designProblem(data.design);
    if (problem) throw new Error(problem);
    const expiresAt = openUntil(data.visibility, data.timeControl);
    const { data: row, error } = await context.supabase
      .from("matches")
      .insert({
        host_id: context.userId,
        design: cleanDesignArt(data.design as unknown as Design) as never,
        design_name: data.designName,
        time_control: data.timeControl,
        host_color: data.hostColor,
        visibility: data.visibility,
        rated: data.rated ?? false,
        white_time_ms: budget,
        black_time_ms: budget,
        turn: "w",
        expires_at: expiresAt,
      })
      .select("id, share_token")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id as string, shareToken: row.share_token as string };
  });

// ─── Lobby ─────────────────────────────────────────────────────────────────
export const listOpenChallenges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase
      .from("matches")
      .select("id, host_id, design_name, time_control, host_color, rated, created_at, visibility")
      .eq("status", "open")
      .eq("visibility", "public")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const hostIds = Array.from(new Set((rows ?? []).map((r) => r.host_id)));
    const profMap: Record<string, { username: string; display_name: string | null }> = {};
    if (hostIds.length) {
      const { data: profs } = await context.supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", hostIds);
      for (const p of profs ?? []) profMap[p.id] = { username: p.username, display_name: p.display_name };
    }
    const pictures = await (await import("./game-of.server")).picturesOf(rows ?? []);
    return (rows ?? []).map((r) => ({
      ...r,
      picture: pictures(r.id),
      host: profMap[r.host_id] ?? null,
      is_mine: r.host_id === context.userId,
    }));
  });

/** The same lobby for someone who isn't signed in: which games, and nothing about
 *  who posted them. The id only opens a look at the game; joining needs an account. */
export const peekOpenChallenges = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await supabaseAdmin
    .from("matches")
    .select("id, design_name, time_control, host_color")
    .eq("status", "open")
    .eq("visibility", "public")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(12);
  if (error) throw new Error("Couldn't load the lobby.");
  const pictures = await (await import("./game-of.server")).picturesOf(rows ?? []);
  return (rows ?? []).map((r) => ({ ...r, picture: pictures(r.id) }));
});

/** The game of a challenge in the public lobby, to look at before joining. Anyone may,
 *  so it says nothing about who posted it. Null once it's taken or over. */
export const lookAtChallenge = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ matchId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("matches")
      .select("design, design_name")
      .eq("id", data.matchId)
      .eq("status", "open")
      .eq("visibility", "public")
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .maybeSingle();
    if (error) throw new Error("Couldn't load that game.");
    if (!row) return null;
    // The shared game it came from, for its maker's name and guide. The board has to
    // be the same: anyone can give a game any name.
    const { data: shared } = await supabaseAdmin
      .from("published_games")
      .select("slug, design")
      .eq("name", row.design_name)
      .eq("is_hidden", false)
      .order("created_at", { ascending: true })
      .limit(20);
    const key = designKey(row.design as unknown as Design);
    const from = (shared ?? []).find((g) => designKey(g.design as unknown as Design) === key);
    return { name: row.design_name as string, design: row.design as Json, slug: (from?.slug as string | undefined) ?? null };
  });

export const listMyMatches = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase
      .from("matches")
      .select(
        "id, host_id, guest_id, design_name, time_control, status, host_color, turn, result, result_reason, created_at, updated_at, finished_at, expires_at, visibility, ready_w, ready_b",
      )
      .or(`host_id.eq.${context.userId},guest_id.eq.${context.userId}`)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const late = (rows ?? []).filter((r) => tooLate(r));
    if (late.length) {
      await (await import("./ready-step.server")).closeLate(late.map((r) => r.id));
      for (const r of late) Object.assign(r, { status: "aborted", finished_at: new Date().toISOString() });
    }
    const userIds = Array.from(
      new Set((rows ?? []).flatMap((r) => [r.host_id, r.guest_id].filter(Boolean) as string[])),
    );
    const profMap: Record<string, { username: string; display_name: string | null; avatar_url: string | null }> = {};
    if (userIds.length) {
      const { data: profs } = await context.supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", userIds);
      for (const p of profs ?? []) profMap[p.id] = { username: p.username, display_name: p.display_name, avatar_url: isGuest(context.claims) ? null : p.avatar_url };
    }
    // Only games that still go on have a card with a picture. One that came off the lobby can go back.
    const pictures = await (await import("./game-of.server")).picturesOf((rows ?? []).filter((r) => r.status !== "finished"));
    return (rows ?? []).map((r) => ({
      ...r,
      picture: pictures(r.id),
      host: profMap[r.host_id] ?? null,
      guest: r.guest_id ? profMap[r.guest_id] ?? null : null,
      i_am: r.host_id === context.userId ? "host" : "guest",
    }));
  });

// ─── Read one match ────────────────────────────────────────────────────────
export const getMatch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const read = () => context.supabase.from("matches").select("*").eq("id", data.matchId).maybeSingle();
    let { data: match, error } = await read();
    if (match && tooLate(match)) {
      await (await import("./ready-step.server")).closeLate([match.id]);
      ({ data: match, error } = await read());
    }
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");

    const { data: moves } = await context.supabase
      .from("match_moves")
      .select("ply, move, actor_id, time_left_ms, played_at")
      .eq("match_id", data.matchId)
      .order("ply", { ascending: true });

    const { data: events } = await context.supabase
      .from("match_events")
      .select("id, kind, actor_id, payload, created_at")
      .eq("match_id", data.matchId)
      .order("created_at", { ascending: true });

    const ids = Array.from(new Set([match.host_id, match.guest_id].filter(Boolean) as string[]));
    const { badgesByPlayer, levelsByPlayer } = await import("@/lib/badges.functions");
    const { shownBadge } = await import("@/lib/badges");
    const [{ data: profs }, levels, badges] = await Promise.all([
      context.supabase.from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", ids),
      levelsByPlayer(context.supabase, ids),
      badgesByPlayer(context.supabase, ids),
    ]);
    const profMap = Object.fromEntries((profs ?? []).map(({ id, ...p }) => {
      // Someone playing by link without an account has no level and no badge.
      const guest = p.username.startsWith("guest_");
      return [id, { ...p, level: guest ? undefined : levels[id] ?? 1, badge: guest ? null : shownBadge(badges[id]?.badges, badges[id]?.featured)?.id ?? null }];
    }));
    return {
      match: {
        ...match,
        host: profMap[match.host_id] ?? null,
        guest: match.guest_id ? profMap[match.guest_id] ?? null : null,
      },
      moves: moves ?? [],
      events: events ?? [],
      meId: context.userId,
      now: Date.now(),
    };
  });

// ─── Join ──────────────────────────────────────────────────────────────────
export const joinMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        matchId: z.string().uuid().optional(),
        token: z.string().min(1).max(64).optional(),
      })
      .refine((v) => v.matchId || v.token, { message: "matchId or token required" })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // Private invites can't be listed, so the server looks this one up by its
    // exact link (or id, for the public lobby).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const guest = isGuest(context.claims);
    const base = supabaseAdmin
      .from("matches")
      .select("id, host_id, guest_id, status, design_name, visibility, expires_at, time_control, host_color");
    const { data: match, error: fErr } = await (data.token
      ? base.eq("share_token", data.token)
      : base.eq("id", data.matchId!)
    ).maybeSingle();
    if (fErr) throw new Error(fErr.message);
    // Without the link, only lobby games and your own games exist.
    const mine = !!match && (match.host_id === context.userId || match.guest_id === context.userId);
    if (!match || (!data.token && match.visibility !== "public" && !mine)) {
      throw new Error("This invite isn't available any more.");
    }
    if (mine) return { id: match.id };
    if (match.status !== "open") throw new Error("Someone already took this game.");
    if (match.expires_at && new Date(match.expires_at).getTime() < Date.now()) {
      throw new Error("This invite has run out. Ask for a new link.");
    }
    if (guest && !data.token) throw new Error("Make a free account to play in the public lobby.");

    const { data: me } = await supabaseAdmin
      .from("profiles").select("display_name, username, suspended_until, onboarded, tos_accepted_at").eq("id", context.userId).maybeSingle();
    if (!guest && !me?.onboarded && !me?.tos_accepted_at) throw new Error("Finish setting up your account first.");
    if (me?.suspended_until && new Date(me.suspended_until).getTime() > Date.now()) {
      throw new Error("Your account is paused.");
    }
    const { data: host } = await supabaseAdmin.from("profiles").select("suspended_until").eq("id", match.host_id).maybeSingle();
    if (host?.suspended_until && new Date(host.suspended_until).getTime() > Date.now()) throw new Error("This invite isn't available any more.");
    const { data: block } = await supabaseAdmin
      .from("blocks").select("blocker_id")
      .or(`and(blocker_id.eq.${match.host_id},blocked_id.eq.${context.userId}),and(blocker_id.eq.${context.userId},blocked_id.eq.${match.host_id})`)
      .limit(1);
    if (block && block.length > 0) throw new Error("This invite isn't available any more.");
    const { data: before } = await supabaseAdmin
      .from("match_events").select("kind, actor_id, payload, created_at")
      .eq("match_id", match.id).eq("kind", "system")
      .gt("created_at", new Date(Date.now() - SEAT_FOR_OTHERS_MS).toISOString());
    if (mustWait(before ?? [], context.userId, match.visibility)) {
      throw new Error("You just left this game, so it's open to others for a few minutes. Try another one.");
    }

    // Days-per-move games start at once: the players are rarely there together.
    // In shorter games, whoever joins is ready, and the host taps Ready. In the lobby they have 2 minutes.
    const startsNow = isPerMove(match.time_control);
    const now = new Date().toISOString();
    const { data: taken, error } = await supabaseAdmin
      .from("matches")
      .update({
        guest_id: context.userId,
        status: startsNow ? "active" : "ready_check",
        started_at: now,
        last_clock_update_at: startsNow ? now : null,
        expires_at: startsNow ? null : readyUntil(match.visibility),
        ready_w: startsNow || match.host_color === "b",
        ready_b: startsNow || match.host_color === "w",
      } as never)
      .eq("id", match.id)
      .eq("status", "open")
      .select("id");
    if (error) throw new Error(error.message);
    // Two friends tapping the same link at once: only one gets the seat.
    if (!taken || taken.length === 0) throw new Error("Someone already took this game.");

    // Taking the seat answers the invitation, so it never pops up again on Home.
    await supabaseAdmin.from("notifications").update({ read_at: now }).eq("user_id", context.userId)
      .eq("kind", "match_challenge").eq("metadata->>match", match.id).is("read_at", null);

    const joinerName = me?.display_name ?? me?.username ?? "Someone";
    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(match.host_id, startsNow
      ? { kind: "match_started", matchId: match.id, title: `${joinerName} joined your game`, body: `"${match.design_name}" has started.` }
      : { kind: "match_joined", matchId: match.id, title: `${joinerName} joined your game`, body: match.visibility === "public" ? `Tap Ready in the next 2 minutes to start "${match.design_name}".` : `Tap Ready to start "${match.design_name}".` });

    if (startsNow) {
      const { afterAnswer } = await import("./after-answer.server");
      afterAnswer("turn email", import("./turn-email.server").then((m) => m.emailAfterJoin(match, context.userId)));
    }
    return { id: match.id };
  });

// ─── Ready: the last tap before the clock starts ────────────────────────────
const TOO_LATE = "Time ran out, so this game is off the list.";

/** Whoever joined is ready already, so this starts the game. A last look at who's really there
 *  comes first when a friend joined long ago. */
export const markReady = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, host_color, status, ready_w, ready_b, design_name, expires_at, updated_at")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match || (context.userId !== match.host_id && context.userId !== match.guest_id)) throw new Error("Match not found.");
    if (match.status === "active") return { ok: true, started: true };
    if (tooLate(match)) await (await import("./ready-step.server")).closeLate([data.matchId]);
    if (tooLate(match) || cameDown(match)) throw new Error(TOO_LATE);
    if (match.status !== "ready_check" || !match.guest_id) throw new Error("There's nobody to start with yet.");
    const guest = match.guest_id;
    const meColor: Color =
      context.userId === match.host_id ? (match.host_color as Color)
      : (match.host_color === "w" ? "b" : "w");
    const [mine, theirs] = meColor === "w" ? (["ready_w", "ready_b"] as const) : (["ready_b", "ready_w"] as const);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { tellPlayer } = await import("./match-notices.server");
    const otherId = context.userId === match.host_id ? guest : match.host_id;

    // Every step below is one change to the row, and only for the same two players while there's
    // still time. Someone may have backed out just now, or the time may have run out.
    const step = (change: Record<string, unknown>) => {
      const q = supabaseAdmin.from("matches").update(change as never)
        .eq("id", data.matchId).eq("status", "ready_check").eq("guest_id", guest);
      return match.expires_at ? q.gt("expires_at", new Date(Date.now() - READY_GRACE_MS).toISOString()) : q.is("expires_at", null);
    };
    const start = async () => {
      const { data: on, error: uErr } = await step({
        [mine]: true, status: "active", expires_at: null,
        last_clock_update_at: new Date(Date.now() + COUNTDOWN_MS).toISOString(),
      }).eq(theirs, true).select("id");
      if (uErr) throw new Error(uErr.message);
      if (!on?.length) return false;
      // Whoever just tapped is looking at the board. The other one may not be.
      await tellPlayer(otherId, {
        kind: "match_started", matchId: data.matchId, title: "Your game is starting",
        body: meColor === "b" ? `Your move in "${match.design_name}".` : `"${match.design_name}" is on.`,
      });
      return true;
    };

    const old = match[theirs] && isOldNews(match);
    if (match[theirs] && !old && (await start())) return { ok: true, started: true };

    // Set my flag first, then look at both. Reading first would leave the game
    // stuck when both players tap at the same moment.
    const { data: now, error: flagErr } = await step({ [mine]: true, ...(old ? { [theirs]: false } : {}) })
      .select("ready_w, ready_b").maybeSingle();
    if (flagErr) throw new Error(flagErr.message);
    if (now?.[theirs] && (await start())) return { ok: true, started: true };
    if (!now) {
      // It moved on while this tap was on its way.
      const { data: after } = await supabaseAdmin.from("matches").select("status, visibility, expires_at").eq("id", data.matchId).maybeSingle();
      if (after && (tooLate(after) || cameDown(after))) throw new Error(TOO_LATE);
      return { ok: true, started: after?.status === "active" };
    }
    // A second tap changes nothing, so it tells nobody.
    if (!match[mine] || old) {
      const { data: me } = await supabaseAdmin.from("profiles").select("display_name, username").eq("id", context.userId).maybeSingle();
      await tellPlayer(otherId, {
        kind: "match_ready", matchId: data.matchId, title: `${me?.display_name ?? me?.username ?? "Your opponent"} is ready`,
        body: `Tap Ready to start "${match.design_name}".`,
      });
    }
    return { ok: true, started: false };
  });

// ─── Put a challenge back up ────────────────────────────────────────────────
/** The host never tapped Ready, so their challenge came off the list. One tap opens it again. */
export const putBackUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ matchId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches").select("host_id, status, visibility, time_control, expires_at").eq("id", data.matchId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!match || match.host_id !== context.userId) throw new Error("Match not found.");
    if (match.status === "open") return { ok: true };
    if (!cameDown(match)) throw new Error("This challenge can't go back up. Post a new one.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: me } = await supabaseAdmin.from("profiles").select("suspended_until").eq("id", context.userId).maybeSingle();
    if (me?.suspended_until && new Date(me.suspended_until).getTime() > Date.now()) throw new Error("Your account is paused.");
    const { data: up, error: uErr } = await supabaseAdmin
      .from("matches")
      .update({
        status: "open", guest_id: null, ready_w: false, ready_b: false, started_at: null, last_clock_update_at: null,
        result_reason: null, finished_at: null, expires_at: openUntil(match.visibility, match.time_control),
        created_at: new Date().toISOString(), // the lobby lists the newest first
      } as never)
      .eq("id", data.matchId).eq("status", "aborted").select("id");
    if (uErr) throw new Error(uErr.message);
    if (up?.length) {
      const note: PutBack = { what: "put_back" };
      await supabaseAdmin.from("match_events").insert({ match_id: data.matchId, kind: "system", actor_id: context.userId, payload: note } as never);
    }
    return { ok: true };
  });

// ─── Back out (before the clock starts) ────────────────────────────────────
/** Either player can leave until the game starts. Nobody loses, and the challenge is open again:
 *  back in the lobby, or on the same link. A rematch was never a challenge, so that just closes. */
export const backOut = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ matchId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, status, visibility, time_control, design_name, expires_at")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match || (context.userId !== match.host_id && context.userId !== match.guest_id)) throw new Error("Match not found.");
    const guest = match.guest_id;
    const byHost = context.userId === match.host_id;
    // The time ran out first. The host isn't there, so it doesn't go back in the lobby.
    if (tooLate(match)) await (await import("./ready-step.server")).closeLate([data.matchId]);
    if (tooLate(match) || match.status === "aborted") return { ok: true, reopened: false };
    if (match.status !== "ready_check" || !guest) throw new Error("This game has already started.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rematch } = await supabaseAdmin
      .from("match_events").select("id").eq("kind", "rematch_accept").eq("payload->>newMatchId", data.matchId).limit(1);
    const closes = !!rematch?.length;
    // One step, and only while the same two are still getting ready. If both tapped Ready a
    // moment ago, the game is on and this changes nothing.
    const { data: done, error: uErr } = await supabaseAdmin
      .from("matches")
      .update((closes
        ? { status: "aborted", result_reason: "aborted", finished_at: new Date().toISOString() }
        : {
            status: "open", guest_id: null, ready_w: false, ready_b: false, started_at: null, last_clock_update_at: null,
            expires_at: openUntil(match.visibility, match.time_control),
          }) as never)
      .eq("id", data.matchId).eq("status", "ready_check").eq("guest_id", guest)
      .select("id");
    if (uErr) throw new Error(uErr.message);
    if (!done?.length) throw new Error("This game has already started.");

    const note: BackOut = { what: "back_out", guest };
    await supabaseAdmin.from("match_events").insert({ match_id: data.matchId, kind: "system", actor_id: context.userId, payload: note } as never);

    const { tellPlayer } = await import("./match-notices.server");
    const game = `"${match.design_name}"`;
    if (closes) {
      await tellPlayer(byHost ? guest : match.host_id, { kind: "match_reopened", matchId: data.matchId, title: "No rematch this time", body: `Your opponent had to go. Nobody loses.` });
    } else if (byHost) {
      await tellPlayer(guest, { kind: "match_reopened", matchId: data.matchId, link: "/multiplayer", title: "Your opponent couldn't wait", body: match.visibility === "public" ? `${game} is open to others again. Nobody loses.` : `${game} never started, so nobody loses. The link still works.` });
    } else {
      await tellPlayer(match.host_id, { kind: "match_reopened", matchId: data.matchId, title: "Your opponent backed out", body: `${game} is open again. Nobody loses.` });
    }
    return { ok: true, reopened: !closes };
  });

// ─── Public challenge preview (no auth — for share-link landing page) ──────
export const getChallengePreview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().min(1).max(64) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: match, error } = await supabaseAdmin
      .from("matches")
      .select("host_id, design, design_name, time_control, host_color, status, expires_at")
      .eq("share_token", data.token)
      .maybeSingle();
    if (error || !match) return { match: null as null, host: null, from: null };
    const expired =
      match.status === "aborted" ||
      (match.status === "open" && !!match.expires_at && new Date(match.expires_at).getTime() < Date.now());
    return {
      match: {
        design: match.design as Json,
        design_name: match.design_name as string,
        time_control: match.time_control as string,
        host_color: match.host_color as Color,
        state: (expired ? "expired" : match.status === "open" ? "open" : "taken") as "open" | "taken" | "expired",
      },
      host: await publicName(match.host_id),
      /** Whose link it is, for a friend who joins. */
      from: codeOf(match.host_id),
    };
  });

/** The link to send, for the host of a game nobody has joined yet. */
export const getMyInviteLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ matchId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("matches").select("share_token").eq("id", data.matchId).eq("host_id", context.userId).maybeSingle();
    return { shareToken: (row?.share_token as string | undefined) ?? null };
  });

// ─── Cancel ────────────────────────────────────────────────────────────────
export const cancelChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    // A maker who was asked finds nothing behind that notice any more.
    const { data: gone } = await context.supabase.from("matches").select("share_token").eq("id", data.matchId).eq("host_id", context.userId).eq("status", "open").maybeSingle();
    if (gone) await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("notifications").delete().eq("kind", "match_challenge").eq("link", `/multiplayer/join/${encodeURIComponent(gone.share_token as string)}`);
    const { error } = await context.supabase
      .from("matches")
      .delete()
      .eq("id", data.matchId)
      .eq("host_id", context.userId)
      .eq("status", "open");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ─── Submit move ───────────────────────────────────────────────────────────
export const submitMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      matchId: z.string().uuid(),
      ply: z.number().int().min(0),
      move: MoveSchema,
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error: mErr } = await context.supabase
      .from("matches")
      .select("id, host_id, guest_id, host_color, status, turn, white_time_ms, black_time_ms, last_clock_update_at, time_control, design, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (mErr) throw new Error(mErr.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") throw new Error("This match is not active.");

    const meColor: Color =
      context.userId === match.host_id ? (match.host_color as Color)
      : context.userId === match.guest_id ? (match.host_color === "w" ? "b" : "w")
      : (() => { throw new Error("Not a player in this match."); })();
    if (match.turn !== meColor) throw new Error("Not your turn.");

    const { data: playedRows, error: cErr } = await context.supabase
      .from("match_moves")
      .select("move")
      .eq("match_id", data.matchId)
      .order("ply", { ascending: true });
    if (cErr) throw new Error(cErr.message);
    const played = (playedRows ?? []).map((r) => r.move as unknown as Move);
    if (played.length !== data.ply) throw new Error("Move out of order — try again.");

    const now = Date.now();
    const lastAt = match.last_clock_update_at ? new Date(match.last_clock_update_at).getTime() : now;
    if (played.length === 0 && beforeStart(lastAt, now)) throw new Error("The game is about to start. One moment.");
    const elapsed = Math.max(0, now - lastAt);
    const budget = budgetMsFor(match.time_control);
    const perMove = isPerMove(match.time_control);
    const bonus = timeBudget(match.time_control)?.bonusMs ?? 0;

    const remainingBefore = meColor === "w" ? match.white_time_ms : match.black_time_ms;
    const remainingAfter = Math.max(0, remainingBefore - elapsed);

    if (remainingAfter <= 0 && !perMove) {
      // Out of time. The opponent wins, if they have the pieces for it.
      const end = timeoutOutcome(match.design as unknown as Design, played, meColor);
      await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("matches").update({
        status: "finished",
        result: end.result,
        result_reason: end.reason,
        finished_at: new Date().toISOString(),
        white_time_ms: meColor === "w" ? 0 : match.white_time_ms,
        black_time_ms: meColor === "b" ? 0 : match.black_time_ms,
      }).eq("id", data.matchId).eq("status", "active");
      throw new Error(end.result === "draw" ? "Time's up. It's a draw." : "Time's up. You lost on time.");
    }

    // The rules decide, not the sender: check the move against the real position
    // and save the engine's own copy of it.
    const ruling = refereeMove(match.design as unknown as Design, played, data.move as unknown as Move, meColor);
    if (!ruling.ok) throw new Error(ruling.error);

    // After the move, reset to budget on per-move time control, or add the bonus.
    // (A two-step king keeps its clock running until the second step.)
    const moverNewTime = ruling.nextTurn === meColor ? remainingAfter : perMove ? budget : remainingAfter + bonus;
    const outcome = outcomeOf(ruling.status);
    const update: Record<string, unknown> = {
      // A King's Hand, Regent or Lich King keeps the turn for its second step.
      turn: ruling.nextTurn,
      ...(outcome
        ? {
            status: "finished",
            result: outcome.result,
            result_reason: outcome.reason,
            finished_at: new Date(now).toISOString(),
          }
        : {}),
      white_time_ms: meColor === "w" ? moverNewTime : match.white_time_ms,
      black_time_ms: meColor === "b" ? moverNewTime : match.black_time_ms,
      last_clock_update_at: new Date(now).toISOString(),
    };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Move first: each turn number can only be used once, so a double tap or a
    // race fails here before the clock and turn change.
    const { error: iErr } = await supabaseAdmin.from("match_moves").insert({
      match_id: data.matchId,
      ply: data.ply,
      move: ruling.move as never,
      actor_id: context.userId,
      time_left_ms: moverNewTime,
    } as never);
    if (iErr) throw new Error(iErr.code === "23505" ? "Move out of order — try again." : iErr.message);
    const { error: uErr } = await supabaseAdmin
      .from("matches").update(update as never).eq("id", data.matchId).eq("status", "active");
    if (uErr) {
      await supabaseAdmin.from("match_moves").delete().eq("match_id", data.matchId).eq("ply", data.ply);
      throw new Error(uErr.message);
    }

    if (data.ply === 0) {
      const { countMatch } = await import("./game-of.server");
      const { afterAnswer } = await import("./after-answer.server");
      afterAnswer("plays", countMatch(match));
    }

    // Notify the opponent that it's their turn.
    const opponentId =
      context.userId === match.host_id ? match.guest_id : match.host_id;
    if (opponentId && (outcome || ruling.nextTurn !== meColor)) {
      const { sendPushBackground } = await import("./push.server");
      sendPushBackground(opponentId, {
        title: outcome ? "Game over" : "Your move",
        body: outcome ? "Your opponent played the last move." : "Your opponent just played. Your turn.",
        url: `/multiplayer/${data.matchId}`,
        tag: `match:${data.matchId}:turn`,
      });
    }

    if (perMove && (outcome || ruling.nextTurn !== meColor)) {
      const { afterAnswer } = await import("./after-answer.server");
      afterAnswer("turn email", import("./turn-email.server").then((m) => m.emailAfterMove(match, data.ply, context.userId, opponentId, !!outcome)));
    }

    // The mover's own screen goes by this, so it's right even when live updates are down.
    return {
      ok: true,
      turn: ruling.nextTurn as string,
      status: outcome ? "finished" : "active",
      result: (outcome?.result ?? null) as string | null,
      result_reason: (outcome?.reason ?? null) as string | null,
      white_time_ms: meColor === "w" ? moverNewTime : Number(match.white_time_ms),
      black_time_ms: meColor === "b" ? moverNewTime : Number(match.black_time_ms),
      last_clock_update_at: new Date(now).toISOString(),
    };
  });

// ─── Resign ────────────────────────────────────────────────────────────────
export const resign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("id, host_id, guest_id, host_color, status, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") throw new Error("Match is not active.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) throw new Error("Not a player in this match.");
    await (await import("./resign.server")).resignAs(context.userId, match);
    return { ok: true };
  });

// ─── Mark finished by terminal board state (checkmate/stalemate/royal-loss) ─
export const markFinished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        matchId: z.string().uuid(),
        reason: z.enum([
          "checkmate", "stalemate", "royal_loss", "repetition", "bare_kings", "insufficient_material", "fifty_moves",
          "goal", "checks", "no_pieces", "lost_all", "stuck",
        ]),
        winner: z.enum(["w", "b"]).nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, status, design")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") return { ok: true };
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }
    // Don't take the player's word for it: look at the board.
    const { data: rows } = await context.supabase
      .from("match_moves").select("move").eq("match_id", data.matchId).order("ply", { ascending: true });
    const moves = (rows ?? []).map((r) => r.move as unknown as Move);
    const outcome = outcomeOf(gameStatus(currentState(match.design as unknown as Design, moves)));
    if (!outcome) return { ok: true };
    const { error: uErr } = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("matches").update({
      status: "finished",
      result: outcome.result,
      result_reason: outcome.reason,
      finished_at: new Date().toISOString(),
    }).eq("id", data.matchId).eq("status", "active");
    if (uErr) throw new Error(uErr.message);
    return { ok: true };
  });

// ─── Draw offer / response ─────────────────────────────────────────────────
export const offerDraw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error: mErr } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, status, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (mErr) throw new Error(mErr.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") throw new Error("Match is not active.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }

    // Check for an existing pending offer (no response or move since it was made).
    const { data: lastOffer } = await context.supabase
      .from("match_events")
      .select("id, actor_id, payload, created_at")
      .eq("match_id", data.matchId)
      .eq("kind", "draw_offer")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastOffer) {
      const { data: lastResp } = await context.supabase
        .from("match_events")
        .select("created_at")
        .eq("match_id", data.matchId)
        .in("kind", ["draw_accept", "draw_decline"])
        .gt("created_at", lastOffer.created_at)
        .limit(1)
        .maybeSingle();
      const offerPly = (lastOffer.payload as { ply?: number } | null)?.ply ?? 0;
      const { count: movesSince } = await context.supabase
        .from("match_moves")
        .select("ply", { count: "exact", head: true })
        .eq("match_id", data.matchId)
        .gte("ply", offerPly);
      const stillPending = !lastResp && (movesSince ?? 0) === 0;
      if (stillPending) {
        if (lastOffer.actor_id === context.userId) {
          throw new Error("You already have a pending draw offer.");
        }
        throw new Error("Your opponent already has a pending draw offer — respond to it instead.");
      }
    }

    const { count: movesCount } = await context.supabase
      .from("match_moves")
      .select("ply", { count: "exact", head: true })
      .eq("match_id", data.matchId);

    const { error } = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("match_events").insert({
      match_id: data.matchId,
      kind: "draw_offer",
      actor_id: context.userId,
      payload: { ply: movesCount ?? 0 },
    } as never);
    if (error) throw new Error(error.message);
    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(context.userId === match.host_id ? match.guest_id : match.host_id, {
      kind: "match_draw", matchId: data.matchId, title: "Your opponent offers a draw", body: `Say yes or no in "${match.design_name}".`,
    });
    return { ok: true };
  });

export const respondDraw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid(), accept: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error: mErr } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, status, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (mErr) throw new Error(mErr.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") throw new Error("Match is not active.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }

    const { data: lastOffer } = await context.supabase
      .from("match_events")
      .select("id, actor_id, payload, created_at")
      .eq("match_id", data.matchId)
      .eq("kind", "draw_offer")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!lastOffer) throw new Error("No draw offer to respond to.");
    if (lastOffer.actor_id === context.userId) {
      throw new Error("You can't respond to your own draw offer.");
    }
    const { data: laterResp } = await context.supabase
      .from("match_events")
      .select("id")
      .eq("match_id", data.matchId)
      .in("kind", ["draw_accept", "draw_decline"])
      .gt("created_at", lastOffer.created_at)
      .limit(1)
      .maybeSingle();
    if (laterResp) throw new Error("That draw offer was already answered.");

    await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("match_events").insert({
      match_id: data.matchId,
      kind: data.accept ? "draw_accept" : "draw_decline",
      actor_id: context.userId,
      payload: {},
    } as never);
    if (data.accept) {
      await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("matches").update({
        status: "finished",
        result: "draw",
        result_reason: "draw_agreed",
        finished_at: new Date().toISOString(),
      }).eq("id", data.matchId).eq("status", "active");
      const { tellPlayer } = await import("./match-notices.server");
      await tellPlayer(lastOffer.actor_id, { kind: "match_over", matchId: data.matchId, title: "It's a draw", body: `Your opponent said yes in "${match.design_name}".` });
      const { afterAnswer } = await import("./after-answer.server");
      afterAnswer("turn email", import("./turn-email.server").then((m) => m.noMoreTurns(data.matchId)));
    }
    return { ok: true };
  });


// ─── Claim opponent's timeout (lazy enforcement when no one moves) ─────────
export const claimTimeout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, host_color, status, turn, white_time_ms, black_time_ms, last_clock_update_at, time_control, design, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "active") throw new Error("Match is not active.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }
    const sideToMove = match.turn as Color;
    const remaining = sideToMove === "w" ? match.white_time_ms : match.black_time_ms;
    const lastAt = match.last_clock_update_at ? new Date(match.last_clock_update_at).getTime() : Date.now();
    const elapsed = Math.max(0, Date.now() - lastAt);
    if (remaining - elapsed > 0) throw new Error("Opponent still has time.");
    const { data: rows } = await context.supabase
      .from("match_moves").select("move").eq("match_id", data.matchId).order("ply", { ascending: true });
    const moves = (rows ?? []).map((r) => r.move as unknown as Move);
    const end = timeoutOutcome(match.design as unknown as Design, moves, sideToMove);
    const { data: ended } = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("matches").update({
      status: "finished",
      result: end.result,
      result_reason: end.reason,
      finished_at: new Date().toISOString(),
      white_time_ms: sideToMove === "w" ? 0 : match.white_time_ms,
      black_time_ms: sideToMove === "b" ? 0 : match.black_time_ms,
    }).eq("id", data.matchId).eq("status", "active").select("id");
    if (ended?.length) {
      const { tellPlayer } = await import("./match-notices.server");
      await tellPlayer(sideToMove === match.host_color ? match.host_id : match.guest_id, {
        kind: "match_over", matchId: data.matchId, title: end.result === "draw" ? "It's a draw" : "You ran out of time", body: `"${match.design_name}" is over.`,
      });
      const { afterAnswer } = await import("./after-answer.server");
      afterAnswer("turn email", import("./turn-email.server").then((m) => m.noMoreTurns(data.matchId)));
    }
    return { ok: true };
  });

// ─── Rematch: offer ────────────────────────────────────────────────────────
export const offerRematch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, status, design_name")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "finished") throw new Error("Match is not finished.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }

    // Block if there's already a pending offer / accept / decline from this side.
    const { data: events } = await context.supabase
      .from("match_events")
      .select("id, kind, actor_id, payload, created_at")
      .eq("match_id", data.matchId)
      .in("kind", ["rematch_offer", "rematch_accept", "rematch_decline"])
      .order("created_at", { ascending: false })
      .limit(5);
    const latestAccept = (events ?? []).find((e) => e.kind === "rematch_accept");
    if (latestAccept) {
      const p = latestAccept.payload as { newMatchId?: string } | null;
      return { ok: true, newMatchId: p?.newMatchId ?? null };
    }
    const latestOffer = (events ?? []).find((e) => e.kind === "rematch_offer");
    const latestDecline = (events ?? []).find((e) => e.kind === "rematch_decline");
    const declineNewer = latestDecline && latestOffer && latestDecline.created_at > latestOffer.created_at;
    if (latestOffer && !declineNewer) {
      if (latestOffer.actor_id === context.userId) {
        throw new Error("You already offered a rematch.");
      }
      throw new Error("Your opponent already offered a rematch — respond to it.");
    }

    const { error: iErr } = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("match_events").insert({
      match_id: data.matchId,
      kind: "rematch_offer",
      actor_id: context.userId,
      payload: {},
    } as never);
    if (iErr) throw new Error(iErr.message);

    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(context.userId === match.host_id ? match.guest_id : match.host_id, {
      kind: "match_rematch", matchId: data.matchId, title: "Rematch?", body: `Your opponent wants to play "${match.design_name}" again.`,
    });
    return { ok: true, newMatchId: null };
  });

// ─── Rematch: respond ──────────────────────────────────────────────────────
export const respondRematch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ matchId: z.string().uuid(), accept: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: match, error } = await context.supabase
      .from("matches")
      .select("host_id, guest_id, host_color, status, design, design_name, time_control, rated, visibility")
      .eq("id", data.matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!match) throw new Error("Match not found.");
    if (match.status !== "finished") throw new Error("Match is not finished.");
    if (context.userId !== match.host_id && context.userId !== match.guest_id) {
      throw new Error("Not a player in this match.");
    }

    const { data: lastOffer } = await context.supabase
      .from("match_events")
      .select("id, actor_id, created_at")
      .eq("match_id", data.matchId)
      .eq("kind", "rematch_offer")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!lastOffer) throw new Error("No rematch offer to respond to.");
    if (lastOffer.actor_id === context.userId) {
      throw new Error("You can't respond to your own rematch offer.");
    }
    const { data: laterResp } = await context.supabase
      .from("match_events")
      .select("id, kind, payload")
      .eq("match_id", data.matchId)
      .in("kind", ["rematch_accept", "rematch_decline"])
      .gt("created_at", lastOffer.created_at)
      .limit(1)
      .maybeSingle();
    if (laterResp) {
      if (laterResp.kind === "rematch_accept") {
        const p = laterResp.payload as { newMatchId?: string } | null;
        return { ok: true, newMatchId: p?.newMatchId ?? null };
      }
      throw new Error("That rematch offer was already answered.");
    }

    if (!data.accept) {
      await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("match_events").insert({
        match_id: data.matchId,
        kind: "rematch_decline",
        actor_id: context.userId,
        payload: {},
      } as never);
      return { ok: true, newMatchId: null };
    }

    // Create the new match: swap colors, same design + time control. Saying yes counts as ready,
    // like joining does, and whoever asked taps Ready. Days-per-move games start at once.
    const budget = budgetMsFor(match.time_control as string);
    const newHostColor: Color = (match.host_color as Color) === "w" ? "b" : "w";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const startedAt = new Date().toISOString();
    const startsNow = isPerMove(match.time_control);
    const iPlay: Color = context.userId === match.host_id ? newHostColor : newHostColor === "w" ? "b" : "w";
    const { data: newRow, error: cErr } = await supabaseAdmin
      .from("matches")
      .insert({
        host_id: match.host_id,
        guest_id: match.guest_id,
        design: match.design as never,
        design_name: match.design_name,
        time_control: match.time_control,
        host_color: newHostColor,
        visibility: match.visibility,
        rated: match.rated ?? false,
        white_time_ms: budget,
        black_time_ms: budget,
        turn: "w",
        status: startsNow ? "active" : "ready_check",
        started_at: startedAt,
        last_clock_update_at: startsNow ? startedAt : null,
        expires_at: startsNow ? null : readyUntil(match.visibility),
        ready_w: startsNow || iPlay === "w",
        ready_b: startsNow || iPlay === "b",
      } as never)
      .select("id")
      .single();
    if (cErr) throw new Error(cErr.message);
    const newMatchId = newRow.id as string;

    await supabaseAdmin.from("match_events").insert({
      match_id: data.matchId,
      kind: "rematch_accept",
      actor_id: context.userId,
      payload: { newMatchId },
    } as never);

    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(lastOffer.actor_id, {
      kind: startsNow ? "match_started" : "match_joined", matchId: newMatchId, title: "Your rematch is on",
      body: startsNow ? `"${match.design_name}" has started.` : `Tap Ready to start "${match.design_name}".`,
    });
    // Whoever asked for it isn't looking, and may go first.
    if (startsNow && lastOffer.actor_id && iPlay === "b") {
      const { afterAnswer } = await import("./after-answer.server");
      const asker = lastOffer.actor_id;
      afterAnswer("turn email", import("./turn-email.server").then((m) => m.emailAfterJoin({ id: newMatchId, design_name: match.design_name, host_id: asker, host_color: "w" }, context.userId)));
    }
    return { ok: true, newMatchId };
  });
