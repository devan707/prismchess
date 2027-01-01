/**
 * Admin/moderator server functions. Every function re-checks the caller's role
 * server-side (don't trust the client) and writes to admin_audit_log via the
 * SECURITY DEFINER `log_admin_action` helper.
 *
 * Role split:
 * - admin     → everything (incl. user-management, role grants, suspensions)
 * - moderator → content moderation only (hide/delete/feature/pin/lock)
 */
import { createServerFn } from "@tanstack/react-start";
import { pageOf } from "@/lib/post";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Emailed } from "@/lib/player-message.server";

type Ctx = { supabase: any; userId: string };

async function assertMod(ctx: Ctx) {
  const { data, error } = await ctx.supabase
    .from("user_roles").select("role").eq("user_id", ctx.userId);
  if (error) throw new Error(error.message);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (!roles.includes("admin") && !roles.includes("moderator")) {
    throw new Error("Forbidden");
  }
  return { roles, isAdmin: roles.includes("admin") };
}
async function assertAdmin(ctx: Ctx) {
  const r = await assertMod(ctx);
  if (!r.isAdmin) throw new Error("Admin only");
  return r;
}
async function log(ctx: Ctx, action: string, targetType: string, targetId: string | null, details: Record<string, unknown> = {}) {
  await ctx.supabase.rpc("log_admin_action", {
    _action: action,
    _target_type: targetType,
    _target_id: targetId,
    _details: details as never,
  });
}

// ─── Forum ─────────────────────────────────────────────────────────────────
export const adminDeleteForumTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ topicId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("forum_topics").delete().eq("id", data.topicId);
    if (error) throw new Error(error.message);
    await (await import("@/lib/art.server")).purgePostPictures(data.topicId).catch(() => {});
    await log(context, "forum_topic.delete", "forum_topic", data.topicId);
    return { ok: true };
  });

export const adminDeleteForumReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ replyId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("forum_replies").delete().eq("id", data.replyId);
    if (error) throw new Error(error.message);
    await log(context, "forum_reply.delete", "forum_reply", data.replyId);
    return { ok: true };
  });

export const adminSetTopicFlags = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      topicId: z.string().uuid(),
      isPinned: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const patch: Record<string, unknown> = {};
    if (data.isPinned !== undefined) patch.is_pinned = data.isPinned;
    if (data.isFeatured !== undefined) patch.is_featured = data.isFeatured;
    const { error } = await context.supabase.from("forum_topics").update(patch as never).eq("id", data.topicId);
    if (error) throw new Error(error.message);
    await log(context, "forum_topic.flags", "forum_topic", data.topicId, patch);
    return { ok: true };
  });

// ─── Game comments ─────────────────────────────────────────────────────────
export const adminDeleteGameComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ commentId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("game_comments").delete().eq("id", data.commentId);
    if (error) throw new Error(error.message);
    await log(context, "game_comment.delete", "game_comment", data.commentId);
    return { ok: true };
  });

// ─── Published games (variant feeds) ───────────────────────────────────────
/** Puts a shared game on Home for the rest of this week. */
export const adminGameOfTheWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    await (await import("./weekly-game.server")).setGameOfTheWeek(data.gameId, context.userId);
    await log(context, "published_game.week", "published_game", data.gameId, {});
    return { ok: true };
  });

export const adminSetPublishedGameFlags = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      gameId: z.string().uuid(),
      isHidden: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    // Snapshot current flags so we can detect a true "promote" transition.
    const { data: before } = await context.supabase
      .from("published_games")
      .select("id, slug, name, author_id, is_featured")
      .eq("id", data.gameId)
      .maybeSingle();
    const patch: Record<string, unknown> = {};
    if (data.isHidden !== undefined) patch.is_hidden = data.isHidden;
    if (data.isFeatured !== undefined) patch.is_featured = data.isFeatured;
    const { error } = await context.supabase.from("published_games").update(patch as never).eq("id", data.gameId);
    if (error) throw new Error(error.message);
    await log(context, "published_game.flags", "published_game", data.gameId, patch);
    if (data.isHidden === false) await (await import("./hidden.server")).settlePost("game", data.gameId, true, context.userId);

    let promoted = false;
    if (
      before &&
      data.isFeatured === true &&
      !before.is_featured &&
      before.author_id !== context.userId
    ) {
      const { notifyPromotionInline } = await import("@/lib/promotions.functions");
      try {
        await notifyPromotionInline(context, {
          authorId: before.author_id as string,
          targetType: "variant",
          targetId: before.id as string,
          targetName: before.name as string,
          targetSlug: before.slug as string,
        });
      } catch {
        // Non-fatal — promote already succeeded.
      }
      promoted = true;
    }
    return {
      ok: true,
      promoted,
      target: promoted && before
        ? {
            type: "variant" as const,
            id: before.id as string,
            slug: before.slug as string,
            name: before.name as string,
          }
        : null,
    };
  });

export const adminDeletePublishedGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("published_games").delete().eq("id", data.gameId);
    if (error) throw new Error(error.message);
    await log(context, "published_game.delete", "published_game", data.gameId);
    return { ok: true };
  });

// ─── Custom pieces ─────────────────────────────────────────────────────────
export const adminSetCustomPieceFlags = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      pieceId: z.string().uuid(),
      isHidden: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { data: before } = await context.supabase
      .from("custom_pieces")
      .select("id, slug, name, author_id, is_featured")
      .eq("id", data.pieceId)
      .maybeSingle();
    const patch: Record<string, unknown> = {};
    if (data.isHidden !== undefined) patch.is_hidden = data.isHidden;
    if (data.isFeatured !== undefined) patch.is_featured = data.isFeatured;
    const { error } = await context.supabase.from("custom_pieces").update(patch as never).eq("id", data.pieceId);
    if (error) throw new Error(error.message);
    await log(context, "custom_piece.flags", "custom_piece", data.pieceId, patch);
    if (data.isHidden === false) await (await import("./hidden.server")).settlePost("piece", data.pieceId, true, context.userId);

    let promoted = false;
    if (
      before &&
      data.isFeatured === true &&
      !before.is_featured &&
      before.author_id !== context.userId
    ) {
      const { notifyPromotionInline } = await import("@/lib/promotions.functions");
      try {
        await notifyPromotionInline(context, {
          authorId: before.author_id as string,
          targetType: "piece",
          targetId: before.id as string,
          targetName: before.name as string,
          targetSlug: before.slug as string,
        });
      } catch {
        // Non-fatal
      }
      promoted = true;
    }
    return {
      ok: true,
      promoted,
      target: promoted && before
        ? {
            type: "piece" as const,
            id: before.id as string,
            slug: before.slug as string,
            name: before.name as string,
          }
        : null,
    };
  });

export const adminDeleteCustomPiece = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ pieceId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("custom_pieces").delete().eq("id", data.pieceId);
    if (error) throw new Error(error.message);
    await log(context, "custom_piece.delete", "custom_piece", data.pieceId);
    return { ok: true };
  });

// ─── Matches ───────────────────────────────────────────────────────────────
export const adminCancelMatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ matchId: z.string().uuid(), reason: z.string().max(200).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    // Staff aren't players in the match, so the server does this after the check above.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: closed, error } = await supabaseAdmin.from("matches").update({
      status: "finished",
      result: "draw",
      result_reason: "aborted",
      finished_at: new Date().toISOString(),
    }).eq("id", data.matchId).in("status", ["open", "ready_check", "active"]).select("id");
    if (error) throw new Error(error.message);
    if (!closed?.length) throw new Error("That game is already over.");
    await log(context, "match.cancel", "match", data.matchId, { reason: data.reason ?? null });
    return { ok: true };
  });

export const adminPurgeStaleChallenges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMod(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("matches").delete()
      .eq("status", "open")
      .lt("expires_at", new Date().toISOString())
      .select("id");
    if (error) throw new Error(error.message);
    const count = data?.length ?? 0;
    await log(context, "matches.purge_stale", "match", null, { count });
    return { count };
  });

// ─── Reports ───────────────────────────────────────────────────────────────
export const adminListReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMod(context);
    const { data, error } = await context.supabase
      .from("reports")
      .select("id, reporter_id, target_type, target_id, reason, status, handled_by, handled_at, resolution, created_at")
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    // Show what a reported post says, where it is and whether it's hidden.
    const { POSTS, isPost } = await import("./hidden.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ids = (table: string) => [...new Set((data ?? []).filter((r) => isPost(r.target_type) && POSTS[r.target_type].table === table).map((r) => r.target_id))];
    const [topics, replies, comments, games, pieces] = await Promise.all([
      supabaseAdmin.from("forum_topics").select("id, title, body, is_hidden").in("id", ids("forum_topics")),
      supabaseAdmin.from("forum_replies").select("id, topic_id, body, is_hidden").in("id", ids("forum_replies")),
      supabaseAdmin.from("game_comments").select("id, body, is_hidden, builtin_id, game:published_games(slug), piece:custom_pieces(slug)").in("id", ids("game_comments")),
      supabaseAdmin.from("published_games").select("id, slug, name, description, is_hidden").in("id", ids("published_games")),
      supabaseAdmin.from("custom_pieces").select("id, slug, name, description, is_hidden").in("id", ids("custom_pieces")),
    ]);
    const posts = new Map<string, { link: string; body: string; hidden: boolean }>();
    const put = (id: string, link: string, body: string, hidden: boolean) => posts.set(id, { link, body: body.slice(0, 500), hidden });
    for (const t of topics.data ?? []) put(t.id, `/forum/${t.id}`, `${t.title}\n${t.body}`, t.is_hidden);
    for (const r of replies.data ?? []) put(r.id, `/forum/${r.topic_id}`, r.body, r.is_hidden);
    for (const c of comments.data ?? []) {
      const [game, piece] = [c.game, c.piece] as unknown as ({ slug: string } | null)[];
      const about = game ? { kind: "game" as const, slug: game.slug } : piece ? { kind: "piece" as const, slug: piece.slug } : { kind: "builtin" as const, slug: c.builtin_id ?? "" };
      put(c.id, pageOf(about), c.body, c.is_hidden);
    }
    for (const g of games.data ?? []) put(g.id, `/g/${g.slug}`, `${g.name}\n${g.description}`, g.is_hidden);
    for (const p of pieces.data ?? []) put(p.id, `/pieces/${p.slug}`, `${p.name}\n${p.description}`, p.is_hidden);
    // What still needs a look comes first.
    return (data ?? [])
      .map((r) => ({ ...r, post: posts.get(r.target_id) ?? null }))
      .sort((a, b) => Number(b.status === "open") - Number(a.status === "open"));
  });

/** One tap on a reported post: put it back for good, or keep it hidden. */
export const adminSettlePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    kind: z.enum(["forum_topic", "forum_reply", "comment", "game", "cover", "piece"]),
    id: z.string().uuid(),
    putBack: z.boolean(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { settlePost } = await import("./hidden.server");
    await settlePost(data.kind, data.id, data.putBack, context.userId);
    await log(context, data.putBack ? "report.put_back" : "report.keep_hidden", data.kind, data.id);
    return { ok: true };
  });

export const adminResolveReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      reportId: z.string().uuid(),
      status: z.enum(["resolved", "dismissed"]),
      resolution: z.string().max(500).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { error } = await context.supabase.from("reports").update({
      status: data.status,
      handled_by: context.userId,
      handled_at: new Date().toISOString(),
      resolution: data.resolution ?? null,
    }).eq("id", data.reportId);
    if (error) throw new Error(error.message);
    await log(context, "report.resolve", "report", data.reportId, { status: data.status });
    return { ok: true };
  });

// ─── User management (admin only) ──────────────────────────────────────────
export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ q: z.string().max(60).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { data: rows, error } = await context.supabase.rpc("admin_list_users", {
      _q: data.q?.trim() ? data.q.trim() : undefined,
    });
    if (error) throw new Error(error.message);
    const ids = (rows ?? []).map((r: any) => r.id);
    let rolesByUser: Record<string, string[]> = {};
    if (ids.length) {
      const { data: roles } = await context.supabase
        .from("user_roles").select("user_id, role").in("user_id", ids);
      for (const r of roles ?? []) {
        const k = (r as any).user_id as string;
        rolesByUser[k] = rolesByUser[k] ?? [];
        rolesByUser[k].push((r as any).role as string);
      }
    }
    return (rows ?? []).map((r: any) => ({ ...r, roles: rolesByUser[r.id] ?? [] }));
  });

export const adminSetRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      role: z.enum(["admin", "moderator"]),
      grant: z.boolean(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.grant) {
      const { error } = await context.supabase.from("user_roles")
        .insert({ user_id: data.userId, role: data.role as never });
      if (error && error.code !== "23505") throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("user_roles")
        .delete().eq("user_id", data.userId).eq("role", data.role as never);
      if (error) throw new Error(error.message);
    }
    await log(context, data.grant ? "role.grant" : "role.revoke", "user", data.userId, { role: data.role });
    return { ok: true };
  });

export const adminSuspendUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      until: z.string().datetime().nullable(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from("profiles")
      .update({ suspended_until: data.until }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    await log(context, data.until ? "user.suspend" : "user.unsuspend", "user", data.userId, { until: data.until });
    return { ok: true };
  });

export const adminRenameUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      userId: z.string().uuid(),
      username: z.string().min(3).max(24).regex(/^[a-z0-9_]+$/),
      display_name: z.string().min(1).max(60).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const patch: Record<string, unknown> = { username: data.username };
    if (data.display_name) patch.display_name = data.display_name;
    const { error } = await context.supabase.from("profiles").update(patch as never).eq("id", data.userId);
    if (error) {
      if (error.code === "23505") throw new Error("Username already taken");
      throw new Error(error.message);
    }
    await log(context, "user.rename", "user", data.userId, patch);
    return { ok: true };
  });

// ─── Audit log viewer ──────────────────────────────────────────────────────
export const adminListAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ limit: z.number().int().min(1).max(200).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { data: rows, error } = await context.supabase
      .from("admin_audit_log")
      .select("id, actor_id, action, target_type, target_id, details, created_at")
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 100);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

// ─── Lightweight analytics ─────────────────────────────────────────────────
export const adminGetStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMod(context);
    const sb = context.supabase;
    const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const judged = async (right: boolean, week: boolean) => {
      const q = supabaseAdmin.from("wizard_answers" as never).select("id", { count: "exact", head: true }).eq("is_right", right);
      return (await (week ? q.gte("created_at", since7) : q.lt("created_at", since7))).count ?? 0;
    };
    const [users, signups7, activeMatches, finished7, topVariants, topPieces, ...said] = await Promise.all([
      sb.from("profiles").select("id", { count: "exact", head: true }),
      sb.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since7),
      supabaseAdmin.from("matches").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabaseAdmin.from("matches").select("*", { count: "exact", head: true }).eq("status", "finished").gte("finished_at", since7),
      // A game with a card shows the number on its card. The rest is what players tried on their own.
      Promise.all([
        sb.from("builtin_games").select("id, play_count").gt("play_count", 0),
        sb.from("published_games").select("id, name, play_count").gt("play_count", 0).order("play_count", { ascending: false }).limit(10),
        sb.from("variant_play_stats").select("variant_key, total_plays").not("variant_key", "like", "builtin:%").not("variant_key", "like", "published:%").order("total_plays", { ascending: false }).limit(10),
      ]),
      sb.from("custom_pieces").select("id, name, like_count").eq("visibility", "public").order("like_count", { ascending: false }).limit(10),
      judged(true, true), judged(false, true), judged(true, false), judged(false, false),
    ]);
    // Those are kept under a key: "saved:<id>", "draft:8x8:32" for one tried from Create, or a bare id.
    const { oursOf } = await import("@/lib/ours");
    const [ours, shared, tried] = topVariants;
    const nameOf = (key: string) =>
      key.startsWith("draft:") ? `Unfinished ${key.split(":")[1]?.replace("x", "×")} games` : key.startsWith("saved:") ? "A player's own game" : /^[0-9a-f-]{36}$/i.test(key) ? "A game no longer shared" : key;
    const played = [
      ...(ours.data ?? []).map((g) => ({ key: `builtin:${g.id}`, name: oursOf(g.id)?.name ?? g.id, plays: g.play_count })),
      ...(shared.data ?? []).map((g) => ({ key: `published:${g.id}`, name: g.name, plays: g.play_count })),
      ...((tried.data ?? []) as { variant_key: string | null; total_plays: number | null }[]).map((v) => ({ key: v.variant_key ?? "", name: nameOf(v.variant_key ?? ""), plays: v.total_plays ?? 0 })),
    ].sort((a, b) => b.plays - a.plays).slice(0, 10);
    const { boardSizes } = await import("@/lib/leaders.server");
    return {
      users: users.count ?? 0,
      /** How many are on each leaderboard and online now, shown to players or not. */
      sizes: await boardSizes(),
      signups7: signups7.count ?? 0,
      activeMatches: activeMatches.count ?? 0,
      finished7: finished7.count ?? 0,
      /** What players say of the Wizard's answers: right and wrong, this week and before. */
      wizard: { week: said.slice(0, 2), before: said.slice(2) },
      topVariants: played,
      topPieces: topPieces.data ?? [],
    };
  });

// ─── Ability requests ──────────────────────────────────────────────────────
export const adminListAbilityRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMod(context);
    const all = () => context.supabase
      .from("piece_ability_requests")
      .select("id, piece_id, author_id, request_text, status, admin_note, created_at, reviewed_at, reviewed_by, kind, details" as "id");
    // The ones still waiting are asked for by themselves, so they are never cut off.
    const [open, done] = await Promise.all([
      all().eq("status", "pending").order("created_at").limit(1000),
      all().neq("status", "pending").order("created_at", { ascending: false }).limit(200),
    ]);
    const error = open.error ?? done.error;
    if (error) throw new Error(error.message);
    const rows = [...(open.data ?? []), ...(done.data ?? [])] as unknown as Array<{
      kind: "wish" | "bug" | null; details: unknown;
      id: string; piece_id: string | null; author_id: string; request_text: string;
      status: string; admin_note: string | null; created_at: string;
      reviewed_at: string | null; reviewed_by: string | null;
    }>;
    const pieceIds = Array.from(new Set(rows.map((r) => r.piece_id).filter((id): id is string => !!id)));
    const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
    // Read as the staff member, so a private piece comes back empty and stays private.
    const [{ data: pieces }, { data: profs }, { data: levels }] = await Promise.all([
      pieceIds.length
        ? context.supabase.from("custom_pieces").select("id, name, slug").in("id", pieceIds)
        : Promise.resolve({ data: [] as Array<{ id: string; name: string; slug: string }> }),
      authorIds.length
        ? context.supabase.from("profiles").select("id, username, display_name").in("id", authorIds)
        : Promise.resolve({ data: [] as Array<{ id: string; username: string; display_name: string | null }> }),
      authorIds.length
        ? context.supabase.from("player_levels").select("user_id, level").in("user_id", authorIds)
        : Promise.resolve({ data: [] as Array<{ user_id: string; level: number }> }),
    ]);
    const levelOf = new Map((levels ?? []).map((l) => [l.user_id, l.level]));
    const pieceMap = new Map((pieces ?? []).map((p: any) => [p.id, p as { id: string; name: string; slug: string }]));
    const profMap = new Map((profs ?? []).map((p: any) => [p.id, p as { id: string; username: string; display_name: string | null }]));
    return rows.map((r) => ({
      ...r,
      details: r.details ? JSON.stringify(r.details) : null,
      piece: (r.piece_id && pieceMap.get(r.piece_id)) || null,
      author: profMap.get(r.author_id) ?? null,
      level: levelOf.get(r.author_id) ?? 1,
    }));
  });

export const adminResolveAbilityRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({
      requestId: z.string().uuid(),
      // The note goes to the player, whatever the status. Without one nobody is told.
      // "pending" leaves the request open, or opens it again.
      status: z.enum(["pending", "answered", "approved", "declined"]),
      adminNote: z.string().trim().max(1000).optional(),
    }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    const { data: request, error } = await context.supabase
      .from("piece_ability_requests")
      .update({
        status: data.status,
        // Without a new reply, the last one stays on record.
        ...(data.adminNote ? { admin_note: data.adminNote } : {}),
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.requestId)
      .select("author_id, piece_id, kind, piece:custom_pieces(name, slug)" as "author_id, piece_id, piece:custom_pieces(name, slug)")
      .single();
    if (error) throw new Error(error.message);
    // Players never see admin_note itself. They get it as a message they can
    // answer, and in full under their bell.
    let emailed: Emailed | null = null;
    if (data.adminNote) {
      const { messagePlayer, emailAnswer } = await import("./player-message.server");
      const threadId = await messagePlayer(context.supabase, context.userId, request.author_id, data.adminNote);
      const piece = request.piece as { name: string; slug: string } | null;
      const title = piece ? `About your request for "${piece.name}"` : request.piece_id || (request as { kind?: string }).kind ? "About what you sent us" : "About your skin request";
      const { error: noticeError } = await context.supabase.from("notifications").insert({
        user_id: request.author_id,
        kind: "ability_reply",
        title,
        body: data.adminNote,
        link: threadId ? `/messages/${threadId}` : piece ? `/pieces/${piece.slug}` : null,
      });
      if (noticeError) throw new Error(`Saved, but the player wasn't notified: ${noticeError.message}`);
      emailed = await emailAnswer({ subject: title, body: data.adminNote, threadId }, request.author_id);
    }
    await log(context, "ability_request.resolve", "ability_request", data.requestId, {
      status: data.status,
      adminNote: data.adminNote ?? null,
    });
    // After staff mark a real bug fixed, the Blacksmith writes that it is fixed. That line waits for staff okay.
    if ((data.status === "answered" || data.status === "approved") && (request as { kind?: string }).kind === "bug" && !data.adminNote) {
      await (await import("@/lib/npcs.server")).queueBugFixed(data.requestId).catch((e) => console.warn("[admin] bug close:", (e as Error).message));
    }
    return { ok: true, emailed };
  });

// ─── Content library (pieces & variants) ───────────────────────────────────

const ContentFilter = z.enum(["all", "signature", "hidden", "public"]).optional();

export const adminListAllPieces = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ q: z.string().max(60).optional(), filter: ContentFilter }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    let q = context.supabase
      .from("custom_pieces")
      .select("id, slug, name, description, author_id, like_count, is_featured, is_hidden, visibility, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (data.filter === "signature") q = q.eq("is_featured", true);
    else if (data.filter === "hidden") q = q.eq("is_hidden", true);
    else if (data.filter === "public") q = q.eq("visibility", "public").eq("is_hidden", false);
    if (data.q && data.q.trim()) q = q.ilike("name", `%${data.q.trim()}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((rows ?? []).map((r: any) => r.author_id as string)));
    let authors: Record<string, { username: string; display_name: string | null }> = {};
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, username, display_name").in("id", ids);
      for (const p of profs ?? []) authors[(p as any).id] = { username: (p as any).username, display_name: (p as any).display_name };
    }
    return (rows ?? []).map((r: any) => ({ ...r, author: authors[r.author_id] ?? null }));
  });

export const adminListAllPublishedGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ q: z.string().max(60).optional(), filter: ContentFilter }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await assertMod(context);
    let q = context.supabase
      .from("published_games")
      .select("id, slug, name, description, author_id, like_count, comment_count, is_featured, is_hidden, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (data.filter === "signature") q = q.eq("is_featured", true);
    else if (data.filter === "hidden") q = q.eq("is_hidden", true);
    else if (data.filter === "public") q = q.eq("is_hidden", false);
    if (data.q && data.q.trim()) q = q.ilike("name", `%${data.q.trim()}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((rows ?? []).map((r: any) => r.author_id as string)));
    let authors: Record<string, { username: string; display_name: string | null }> = {};
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, username, display_name").in("id", ids);
      for (const p of profs ?? []) authors[(p as any).id] = { username: (p as any).username, display_name: (p as any).display_name };
    }
    return (rows ?? []).map((r: any) => ({ ...r, author: authors[r.author_id] ?? null }));
  });

// ─── Founder + Admin DM ────────────────────────────────────────────────────
export const adminSetFounder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    // Clear any existing founder, then set this one.
    const { error: clearErr } = await context.supabase
      .from("profiles").update({ is_founder: false }).eq("is_founder", true);
    if (clearErr) throw new Error(clearErr.message);
    const { error } = await context.supabase
      .from("profiles").update({ is_founder: true }).eq("id", data.userId);
    if (error) throw new Error(error.message);
    await log(context, "profile.set_founder", "profile", data.userId);
    return { ok: true };
  });

/** Admin/mod: open (or find) a DM thread with any user, bypassing the friends-only rule. */
export const adminStartDm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ userId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertMod(context);
    if (data.userId === context.userId) throw new Error("Can't message yourself.");
    const [a, b] = context.userId < data.userId
      ? [context.userId, data.userId]
      : [data.userId, context.userId];
    const { data: existing } = await context.supabase
      .from("dm_threads").select("id").eq("user_a", a).eq("user_b", b).maybeSingle();
    if (existing) return { threadId: existing.id as string };
    const { data: inserted, error } = await context.supabase
      .from("dm_threads").insert({ user_a: a, user_b: b }).select("id").single();
    if (error) throw new Error(error.message);
    await log(context, "dm.admin_start", "profile", data.userId);
    return { threadId: inserted.id as string };
  });
