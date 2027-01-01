import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { inOrder } from "@/lib/popular";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanDesignArt } from "@/lib/art-url";
import type { Design } from "@/game/types";

// ===== Helpers =====
function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "game";
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}

const UuidSchema = z.string().uuid();

// ============ FRIENDS ============

export const listFriends = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("friendships")
      .select("id, user_a, user_b, status, requested_by, created_at")
      .or(`user_a.eq.${userId},user_b.eq.${userId}`)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    const otherIds = Array.from(new Set(rows.map((r) => (r.user_a === userId ? r.user_b : r.user_a))));
    const profiles = otherIds.length
      ? (await supabase.from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", otherIds)).data ?? []
      : [];
    const { levelsByPlayer } = await import("@/lib/badges.functions");
    const levels = await levelsByPlayer(supabase, otherIds);
    const byId = new Map(profiles.map((p) => [p.id, { ...p, level: levels[p.id] ?? 1 }]));
    return rows.map((r) => {
      const otherId = r.user_a === userId ? r.user_b : r.user_a;
      return {
        id: r.id,
        status: r.status,
        requested_by: r.requested_by,
        incoming: r.status === "pending" && r.requested_by !== userId,
        outgoing: r.status === "pending" && r.requested_by === userId,
        other: byId.get(otherId) ?? { id: otherId, username: "unknown", display_name: null, avatar: null, avatar_url: null, level: undefined },
      };
    });
  });

export const sendFriendRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ targetId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.targetId === userId) throw new Error("You can't friend yourself.");
    const [a, b] = canonicalPair(userId, data.targetId);
    const { error } = await supabase
      .from("friendships")
      .insert({ user_a: a, user_b: b, requested_by: userId, status: "pending" });
    if (error) {
      if (error.code === "23505") throw new Error("Friend request already exists.");
      throw new Error(error.message);
    }

    // Notify the recipient.
    const { data: me } = await supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", userId)
      .maybeSingle();
    const senderName = me?.display_name || me?.username || "Someone";
    const { sendPushBackground } = await import("./push.server");
    sendPushBackground(data.targetId, {
      title: "New friend request",
      body: `${senderName} wants to be friends.`,
      url: `/friends`,
      tag: `friend:${userId}`,
    });

    return { ok: true };
  });

export const respondFriendRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ friendshipId: UuidSchema, accept: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    if (data.accept) {
      const { error } = await supabase.from("friendships").update({ status: "accepted" }).eq("id", data.friendshipId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("friendships").delete().eq("id", data.friendshipId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const removeFriend = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ otherId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const [a, b] = canonicalPair(context.userId, data.otherId);
    const { error } = await context.supabase
      .from("friendships").delete().eq("user_a", a).eq("user_b", b);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getFriendshipWith = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ otherId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const [a, b] = canonicalPair(context.userId, data.otherId);
    const { data: row } = await context.supabase
      .from("friendships").select("id, status, requested_by").eq("user_a", a).eq("user_b", b).maybeSingle();
    return row;
  });

// ============ BLOCKS ============

export const listBlocks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("blocks").select("blocked_id, created_at").eq("blocker_id", context.userId);
    if (error) throw new Error(error.message);
    const ids = (data ?? []).map((r) => r.blocked_id);
    if (!ids.length) return [];
    const { data: profs } = await context.supabase
      .from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", ids);
    return (profs ?? []).map((p) => ({ ...p }));
  });

export const blockUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ targetId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    if (data.targetId === context.userId) throw new Error("You can't block yourself.");
    const [a, b] = canonicalPair(context.userId, data.targetId);
    await context.supabase.from("friendships").delete().eq("user_a", a).eq("user_b", b);
    const { error } = await context.supabase
      .from("blocks").insert({ blocker_id: context.userId, blocked_id: data.targetId });
    if (error && error.code !== "23505") throw new Error(error.message);
    return { ok: true };
  });

export const unblockUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ targetId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("blocks").delete().eq("blocker_id", context.userId).eq("blocked_id", data.targetId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ DM THREADS / MESSAGES ============

export const listDmThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: threads, error } = await supabase
      .from("dm_threads")
      .select("id, user_a, user_b, last_message_at")
      .or(`user_a.eq.${userId},user_b.eq.${userId}`)
      .order("last_message_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    const rows = threads ?? [];
    const otherIds = Array.from(new Set(rows.map((t) => (t.user_a === userId ? t.user_b : t.user_a))));
    const profiles = otherIds.length
      ? (await supabase.from("profiles").select("id, username, display_name, avatar, avatar_url").in("id", otherIds)).data ?? []
      : [];
    const byId = new Map(profiles.map((p) => [p.id, p]));
    // Unread counts via individual selects (small N).
    const out = await Promise.all(rows.map(async (t) => {
      const otherId = t.user_a === userId ? t.user_b : t.user_a;
      const { count } = await supabase
        .from("dm_messages")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", t.id)
        .neq("sender_id", userId)
        .is("read_at", null);
      const { data: last } = await supabase
        .from("dm_messages").select("body, sender_id, created_at")
        .eq("thread_id", t.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      return {
        id: t.id,
        last_message_at: t.last_message_at,
        unread: count ?? 0,
        last: last ?? null,
        other: byId.get(otherId) ?? { id: otherId, username: "unknown", display_name: null, avatar: null, avatar_url: null },
      };
    }));
    return out;
  });

export const unreadDmCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: threads } = await supabase
      .from("dm_threads").select("id").or(`user_a.eq.${userId},user_b.eq.${userId}`);
    if (!threads?.length) return { count: 0 };
    const { count } = await supabase
      .from("dm_messages")
      .select("id", { count: "exact", head: true })
      .in("thread_id", threads.map((t) => t.id))
      .neq("sender_id", userId)
      .is("read_at", null);
    return { count: count ?? 0 };
  });

export const openOrCreateDmThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ otherId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.otherId === userId) throw new Error("Can't message yourself.");
    const [a, b] = canonicalPair(userId, data.otherId);
    const { data: existing } = await supabase
      .from("dm_threads").select("id").eq("user_a", a).eq("user_b", b).maybeSingle();
    if (existing) return { threadId: existing.id };
    const { data: inserted, error } = await supabase
      .from("dm_threads").insert({ user_a: a, user_b: b }).select("id").single();
    if (error) {
      const { isNpc } = await import("@/lib/npcs");
      throw new Error(isNpc(data.otherId) ? "Make a free account to write to an NPC." : "You can only message friends or your current opponent.");
    }
    return { threadId: inserted.id };
  });

export const getDmThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ threadId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: thread, error } = await supabase
      .from("dm_threads").select("id, user_a, user_b").eq("id", data.threadId).maybeSingle();
    if (error || !thread) throw new Error("Thread not found.");
    const otherId = thread.user_a === userId ? thread.user_b : thread.user_a;
    const { data: other } = await supabase
      .from("profiles").select("id, username, display_name, avatar, avatar_url").eq("id", otherId).maybeSingle();
    const { data: messages } = await supabase
      .from("dm_messages")
      .select("id, sender_id, body, created_at, read_at, hearted_at")
      .eq("thread_id", data.threadId)
      // The newest ones, when there are very many.
      .order("created_at", { ascending: false })
      .limit(200);
    // An admin talks with an NPC in another way: it answers at once and does what it's asked.
    const { npcById } = await import("@/lib/npcs");
    const npc = npcById(otherId)?.key ?? null;
    const { data: boss } = npc ? await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").limit(1) : { data: null };
    return { thread, other, messages: (messages ?? []).reverse(), chatWith: boss?.length ? npc : null };
  });

export const sendDm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    threadId: UuidSchema,
    body: z.string().trim().min(1).max(2000),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { error, data: inserted } = await context.supabase
      .from("dm_messages")
      .insert({ thread_id: data.threadId, sender_id: context.userId, body: data.body })
      .select("id, sender_id, body, created_at, read_at, hearted_at").single();
    if (error) throw new Error(error.message);

    // Notify the other thread participant.
    const { data: thread } = await context.supabase
      .from("dm_threads")
      .select("user_a, user_b")
      .eq("id", data.threadId)
      .maybeSingle();
    const { isNpc } = await import("@/lib/npcs");
    // An NPC reads its messages on its rounds. It has no phone and no bell.
    if (thread && !isNpc(thread.user_a) && !isNpc(thread.user_b)) {
      const recipient = thread.user_a === context.userId ? thread.user_b : thread.user_a;
      const { data: me } = await context.supabase
        .from("profiles")
        .select("username, display_name")
        .eq("id", context.userId)
        .maybeSingle();
      const senderName = me?.display_name || me?.username || "Someone";
      const preview = data.body.length > 80 ? data.body.slice(0, 77) + "…" : data.body;
      const { sendPushBackground } = await import("./push.server");
      sendPushBackground(recipient, {
        title: `Message from ${senderName}`,
        body: preview,
        url: `/messages/${data.threadId}`,
        tag: `dm:${data.threadId}`,
      });
      const { bellAboutMessage, emailAboutMessage } = await import("./player-message.server");
      const rang = await bellAboutMessage(recipient, data.threadId, senderName).catch((e) => {
        console.warn("[dm] bell notice failed:", (e as Error).message);
        return false;
      });
      // As with the bell: one email per conversation until it's read.
      if (rang) {
        const { afterAnswer } = await import("./after-answer.server");
        afterAnswer("dm email", emailAboutMessage(recipient, context.userId, { id: inserted.id, threadId: data.threadId }));
      }
    }

    return inserted;
  });

/** A heart on a message you got, or off again. The database lets nobody heart their own. */
export const heartDm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: UuidSchema, on: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: done, error } = await context.supabase.from("dm_messages").update({ hearted_at: data.on ? new Date().toISOString() : null }).eq("id", data.id).neq("sender_id", context.userId).select("id");
    if (error || !done?.length) throw new Error("That didn't work. Try again.");
    return { ok: true };
  });

export const markDmRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ threadId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: read } = await context.supabase
      .from("dm_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("thread_id", data.threadId)
      .neq("sender_id", context.userId)
      .is("read_at", null)
      .select("id, created_at");
    if (read?.length) {
      const [{ messagesWereRead }, { afterAnswer }] = await Promise.all([import("./player-message.server"), import("./after-answer.server")]);
      afterAnswer("dm email", messagesWereRead(read));
    }
    // Reading the conversation answers its bell notice too.
    await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .eq("link", `/messages/${data.threadId}`)
      .is("read_at", null);
    return { ok: true };
  });

// ============ MATCH CHAT ============

export const listMatchMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ matchId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: match } = await context.supabase
      .from("matches").select("guest_id, started_at").eq("id", data.matchId).maybeSingle();
    let list = context.supabase
      .from("match_chat_messages")
      .select("id, sender_id, body, created_at")
      .eq("match_id", data.matchId);
    // Someone may have sat here before and backed out. What was said then isn't this player's.
    if (match?.guest_id === context.userId && match.started_at) list = list.gte("created_at", match.started_at);
    // The newest ones, when there are very many.
    const { data: rows, error } = await list.order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return (rows ?? []).reverse();
  });

export const sendMatchMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    matchId: UuidSchema,
    body: z.string().trim().min(1).max(2000),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: match } = await context.supabase
      .from("matches").select("host_id, guest_id, status, design_name").eq("id", data.matchId).maybeSingle();
    const other = match && (match.host_id === context.userId ? match.guest_id : match.host_id);
    if (!other) throw new Error("There's nobody here to write to.");
    // A block works here as it does in private messages, in both directions.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: block } = await supabaseAdmin
      .from("blocks").select("blocker_id")
      .or(`and(blocker_id.eq.${other},blocked_id.eq.${context.userId}),and(blocker_id.eq.${context.userId},blocked_id.eq.${other})`)
      .limit(1);
    if (block?.length) throw new Error("You and this player can't write to each other.");
    const { error, data: inserted } = await context.supabase
      .from("match_chat_messages")
      .insert({ match_id: data.matchId, sender_id: context.userId, body: data.body })
      .select("id, sender_id, body, created_at").single();
    if (error) throw new Error(error.message);
    const { data: me } = await context.supabase.from("profiles").select("username, display_name").eq("id", context.userId).maybeSingle();
    const { tellPlayer } = await import("./match-notices.server");
    await tellPlayer(other, {
      kind: "match_chat", matchId: data.matchId, title: `${me?.display_name || me?.username || "Your opponent"} wrote to you`,
      body: data.body.length > 80 ? `${data.body.slice(0, 77)}…` : data.body,
    });
    return inserted;
  });

// ============ PUBLISHED GAMES ============

const DesignJsonSchema = z.record(z.string(), z.unknown());
const TutorialJsonSchema = z.record(z.string(), z.unknown()).nullable().optional();

/** Deep stable equality for plain JSON values (objects, arrays, primitives). */
function jsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== typeof b) return false;
  if (typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!jsonEqual(a[i], b[i])) return false;
    return true;
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const ak = Object.keys(ao).sort();
  const bk = Object.keys(bo).sort();
  if (ak.length !== bk.length) return false;
  for (let i = 0; i < ak.length; i++) {
    if (ak[i] !== bk[i]) return false;
    if (!jsonEqual(ao[ak[i]], bo[bk[i]])) return false;
  }
  return true;
}

/** A variant without its look: a new coat of paint isn't a new variant. */
function rulesOf(design: unknown): unknown {
  if (!design || typeof design !== "object") return design;
  const { art: _art, ...rules } = design as Record<string, unknown>;
  void _art;
  if (Array.isArray(rules.customPieces)) {
    rules.customPieces = rules.customPieces.map((p) => (p && typeof p === "object" ? { ...p, look: undefined, fx: undefined } : p));
  }
  return JSON.parse(JSON.stringify(rules));
}

// Admin/mod helper inline (avoid cross-file import cycle).
async function _callerIsModOrAdmin(ctx: { supabase: any; userId: string }): Promise<boolean> {
  const { data } = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  return roles.includes("admin") || roles.includes("moderator");
}

export const publishGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    gameId: UuidSchema.nullable().optional(),
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(2000),
    design: DesignJsonSchema,
    tutorial: TutorialJsonSchema,
    remixedFromId: UuidSchema.nullable().optional(),
    /** The Wizard made it, and what they asked him for. */
    wizard: z.boolean().optional(),
    wish: z.string().trim().min(1).max(400).nullable().optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const nameLower = data.name.toLowerCase();
    // Pictures only from our own approval, never any other web address.
    data.design = cleanDesignArt(data.design as unknown as Design) as unknown as Record<string, unknown>;

    // If updating an existing record, verify ownership OR admin/mod, then update.
    if (data.gameId) {
      const { data: target, error: tErr } = await supabase
        .from("published_games")
        .select("id, slug, name, design, author_id, cover_draft")
        .eq("id", data.gameId)
        .maybeSingle();
      if (tErr) throw new Error(tErr.message);
      if (!target) throw new Error("Variant not found.");
      const isOwner = target.author_id === userId;
      const isAdminEdit = !isOwner && (await _callerIsModOrAdmin(context));
      if (!isOwner && !isAdminEdit) throw new Error("You can only update a variant you published.");

      // Dedupe checks scope to the target's author, so admin edits don't false-collide with caller's own games.
      const { data: siblings } = await supabase
        .from("published_games")
        .select("id, name, design")
        .eq("author_id", target.author_id);
      const rows = siblings ?? [];
      const nameClash = rows.find((r) => r.id !== data.gameId && (r.name as string).toLowerCase() === nameLower);
      if (nameClash) throw new Error(`That author already has a variant named "${nameClash.name}". Choose a different name.`);
      const dupDesign = rows.find((r) => r.id !== data.gameId && jsonEqual(rulesOf(r.design), rulesOf(data.design)));
      if (dupDesign) throw new Error(`This board is identical to "${dupDesign.name}". Update that one instead.`);
      if (isOwner) await (await import("./gatekeeper.server")).atGate("game", data.design);

      const upd = supabase
        .from("published_games")
        .update({
          name: data.name,
          description: data.description,
          design: data.design as never,
          tutorial: (data.tutorial ?? null) as never,
          updated_at: new Date().toISOString(),
          ...(isOwner && data.wizard ? { made_with: ["wizard"] } : {}),
          ...(isOwner && data.wish !== undefined ? { wish: data.wish } : {}),
        } as never)
        .eq("id", data.gameId);
      // Owner edits keep the original RLS-friendly author_id filter; admin edits skip it.
      const { data: updated, error } = await (isOwner ? upd.eq("author_id", userId) : upd)
        .select("id, slug").single();
      if (error) throw new Error(error.message);
      // It passed the gate just now, so one the Gatekeeper was holding shows again.
      if (isOwner) await (await import("./gatekeeper.server")).savedAfterHold("game", data.gameId, userId);
      if (isOwner && !target.cover_draft) await (await import("./piece-credits.server")).tellPieceMakers({ slug: updated.slug, name: data.name }, userId, data.design as unknown as Design);
      if (isAdminEdit) {
        await supabase.rpc("log_admin_action", {
          _action: "published_game.admin_edit",
          _target_type: "published_game",
          _target_id: data.gameId,
          _details: { name: data.name } as never,
        });
      }
      return { ...updated, updated: true as const, draft: target.cover_draft };
    }

    // New publish — block duplicates by name OR by identical design among the caller's games.
    const { data: mine, error: mineErr } = await supabase
      .from("published_games")
      .select("id, slug, name, design")
      .eq("author_id", userId);
    if (mineErr) throw new Error(mineErr.message);
    const rows = mine ?? [];
    const sameName = rows.find((r) => (r.name as string).toLowerCase() === nameLower);
    if (sameName) {
      throw new Error(`You already published a variant named "${sameName.name}". Open it from your library to update it instead of creating a new listing.`);
    }
    const sameDesign = rows.find((r) => jsonEqual(rulesOf(r.design), rulesOf(data.design)));
    if (sameDesign) {
      throw new Error(`This board is identical to your published variant "${sameDesign.name}". Update that one instead of publishing a duplicate.`);
    }
    await (await import("./gatekeeper.server")).atGate("game", data.design);

    // Retry slug a few times if collision.
    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = slugify(data.name);
      const { data: inserted, error } = await supabase
        .from("published_games")
        .insert({
          author_id: userId,
          slug,
          name: data.name,
          description: data.description,
          design: data.design as never,
          tutorial: (data.tutorial ?? null) as never,
          remixed_from_id: data.remixedFromId ?? null,
          made_with: data.wizard ? ["wizard"] : [],
          wish: data.wish ?? null,
        } as never)
        .select("id, slug").single();
      if (!error) {
        return { ...inserted, updated: false as const, draft: true };
      }
      if (error.code !== "23505") throw new Error(error.message);
    }
    throw new Error("Could not generate a unique link, please try again.");
  });

export const unpublishGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("published_games").delete().eq("id", data.gameId).eq("author_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Discovery feed for the home page:
 * - newest: 10 most recently published games
 * - popular: up to 10 that people really play, as the database ranks them (popular_games). New ones can be in it too
 * - archive: everything else, newest first, up to 100
 */
export const listDiscoveryGames = createServerFn({ method: "GET" })
  .handler(async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const supa = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    const cols = "id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, author_id, design, cover_url";
    const [newestRes, popularRes, archiveRes, featuredRes] = await Promise.all([
      supa.from("published_games").select(cols).eq("is_hidden", false).order("created_at", { ascending: false }).limit(10),
      import("@/lib/popular.server").then((m) => m.popularIds("games")).then((ids) => supa.from("published_games").select(cols).eq("is_hidden", false).in("id", ids)
        .then(({ data, error }) => ({ error, data: inOrder(data ?? [], ids) }))),
      supa.from("published_games").select(cols).eq("is_hidden", false).order("created_at", { ascending: false }).range(10, 109),
      supa.from("published_games").select(cols).eq("is_hidden", false).eq("is_featured", true).order("created_at", { ascending: false }).limit(20),
    ]);
    if (newestRes.error) throw new Error(newestRes.error.message);
    if (popularRes.error) throw new Error(popularRes.error.message);
    if (archiveRes.error) throw new Error(archiveRes.error.message);
    if (featuredRes.error) throw new Error(featuredRes.error.message);
    const newest = newestRes.data ?? [];
    const popular = popularRes.data;
    const archiveAll = archiveRes.data ?? [];
    const featuredPub = featuredRes.data ?? [];
    const newestIds = new Set(newest.map((g) => g.id));
    const featuredIds = new Set([...newestIds, ...popular.map((g) => g.id)]);
    const archive = archiveAll.filter((g) => !featuredIds.has(g.id));

    const all = [...newest, ...popular, ...archive, ...featuredPub];
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const byId = await publicProfiles(all.map((r) => r.author_id));
    const decorate = (r: typeof newest[number]) => {
      const d = r.design as { rows?: number; cols?: number } | null;
      const { design: _design, ...rest } = r;
      void _design;
      return { ...rest, rows: d?.rows ?? null, cols: d?.cols ?? null, author: byId.get(r.author_id) ?? null };
    };
    // It may be older than everything in these lists.
    const weekId = await import("@/lib/weekly-game.server").then((m) => m.gameOfTheWeek()).catch(() => null);
    let week = weekId ? all.find((g) => g.id === weekId) ?? null : null;
    if (weekId && !week) {
      week = (await supa.from("published_games").select(cols).eq("is_hidden", false).eq("id", weekId).maybeSingle()).data ?? null;
      if (week) for (const [id, p] of await publicProfiles([week.author_id])) byId.set(id, p);
    }
    return {
      week: week && decorate(week),
      newest: newest.map(decorate),
      popular: popular.map(decorate),
      archive: archive.map(decorate),
      featured: featuredPub.map(decorate),
    };
  });

/** Everything one maker shared with everyone, for someone who can't open player pages. Only what
 *  the cards show anyone already: a name they picked, their public games and their public pieces. */
export const listByMaker = createServerFn({ method: "GET" })
  .inputValidator((i: unknown) => z.object({ username: z.string().min(1).max(40) }).parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: found } = await db.from("profiles").select("id").eq("username", data.username).maybeSingle();
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const maker = found && (await publicProfiles([found.id])).get(found.id);
    if (!maker) return null;
    const [games, pieces] = await Promise.all([
      db.from("published_games").select("id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, author_id, design, cover_url")
        .eq("author_id", maker.id).eq("is_hidden", false).order("created_at", { ascending: false }).limit(60),
      db.from("custom_pieces").select("id, slug, name, description, def, visibility, like_count, comment_count, play_count, comments_off, created_at, author_id, image_url, movement_summary")
        .eq("author_id", maker.id).eq("visibility", "public").eq("is_hidden", false).order("created_at", { ascending: false }).limit(60),
    ]);
    if (games.error || pieces.error) throw new Error("Couldn't load that.");
    return {
      maker,
      // Their name is at the top already.
      games: games.data.map(({ design, ...g }) => {
        const d = design as { rows?: number; cols?: number } | null;
        return { ...g, rows: d?.rows ?? null, cols: d?.cols ?? null, author: null };
      }),
      pieces: pieces.data.map((p) => ({ ...p, author: null })),
    };
  });

export const getPublishedGame = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(i))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const supa = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    });
    // Links carry the slug; the play page only knows the id. Both work.
    const { data: open, error } = await supa
      .from("published_games").select("*")
      .eq(UuidSchema.safeParse(data.slug).success ? "id" : "slug", data.slug).maybeSingle();
    if (error) throw new Error(error.message);
    // A hidden game still opens for its maker and for staff.
    const { hiddenForMe } = await import("./hidden.server");
    const game = open ?? (await hiddenForMe("published_games", data.slug));
    if (!game) return null;
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const author = (await publicProfiles([game.author_id])).get(game.author_id) ?? null;
    // Resolve remix origin for credit display (only if origin still visible).
    let remixedFrom: { slug: string; name: string; author: { username: string; display_name: string | null } | null } | null = null;
    const remixId = (game as { remixed_from_id?: string | null }).remixed_from_id ?? null;
    if (remixId) {
      const { data: orig } = await supa
        .from("published_games")
        .select("slug, name, author_id, is_hidden")
        .eq("id", remixId)
        .maybeSingle();
      if (orig && !orig.is_hidden) {
        remixedFrom = { slug: orig.slug, name: orig.name, author: (await publicProfiles([orig.author_id])).get(orig.author_id) ?? null };
      }
    }
    // Why the Gatekeeper holds it, for the maker and the staff. Nobody else gets this far.
    const gate = game.is_hidden ? await (await import("./gatekeeper.server")).holdOn("game", game.id) : null;
    // Whose pieces it's played with, when they aren't all its maker's own.
    const credits = await (await import("./piece-credits.server")).pieceCredits(game.author_id, game.design as unknown as Design);
    return { game, author, remixedFrom, gate, credits };
  });

export const listMyPublishedGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("published_games")
      .select("id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, cover_url, cover_draft")
      .eq("author_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    // One we're still looking at counts as a cover for its maker.
    const { data: art } = await context.supabase.from("art_uploads").select("target_id").eq("owner_id", context.userId).eq("kind", "cover").eq("status", "pending");
    const waiting = new Set((art ?? []).map((a) => a.target_id));
    return (data ?? []).map((g) => ({ ...g, cover_waiting: waiting.has(g.id) }));
  });

/** Where a game was first made, when that was somewhere else. Empty takes the link away. */
export const setOriginal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: UuidSchema, url: z.string().trim().max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: done, error } = await context.supabase.from("published_games").update({ original_url: data.url || null })
      .eq("id", data.gameId).eq("author_id", context.userId).select("original_url");
    if (error) throw new Error(error.message);
    if (!done?.[0]) throw new Error("You can only change a game you shared.");
    return { url: done[0].original_url };
  });

/** Owner or admin/mod fetch of a single published game (used by the sandbox edit flow). */
export const getMyPublishedGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ gameId: UuidSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const ownerQ = await context.supabase
      .from("published_games")
      .select("id, slug, name, description, design, tutorial, author_id")
      .eq("id", data.gameId)
      .eq("author_id", context.userId)
      .maybeSingle();
    if (ownerQ.error) throw new Error(ownerQ.error.message);
    if (ownerQ.data) return ownerQ.data;
    if (!(await _callerIsModOrAdmin(context))) return null;
    const adminQ = await context.supabase
      .from("published_games")
      .select("id, slug, name, description, design, tutorial, author_id")
      .eq("id", data.gameId)
      .maybeSingle();
    if (adminQ.error) throw new Error(adminQ.error.message);
    return adminQ.data;
  });

/** Games this user has liked — joined with the published_games row. */
export const listMyLikedGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: likes, error: likeErr } = await context.supabase
      .from("game_likes")
      .select("game_id, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (likeErr) throw new Error(likeErr.message);
    const ids = (likes ?? []).map((l) => l.game_id);
    if (ids.length === 0) return [];
    const { data: games, error: gamesErr } = await context.supabase
      .from("published_games")
      .select("id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, author_id, is_hidden, cover_url")
      .in("id", ids);
    if (gamesErr) throw new Error(gamesErr.message);
    const visible = (games ?? []).filter((g) => !g.is_hidden);
    const authorIds = Array.from(new Set(visible.map((r) => r.author_id)));
    const profiles = authorIds.length
      ? (await context.supabase.from("profiles").select("id, username, display_name, avatar").in("id", authorIds)).data ?? []
      : [];
    const byId = new Map(profiles.map((p) => [p.id, p]));
    const order = new Map(ids.map((id, i) => [id, i] as const));
    return visible
      .map((g) => ({ ...g, author: byId.get(g.author_id) ?? null }))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  });


// ============ REPORTS ============

export const submitReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    targetType: z.enum(["user","dm_message","match_message","comment","game","forum_topic","forum_reply","piece","cover","avatar"]),
    targetId: UuidSchema,
    reason: z.string().trim().min(1).max(500),
  }).parse(i))
  .handler(async ({ data, context }) => {
    let reason = data.reason;
    if (data.targetType === "match_message") {
      // Staff can't open a game's chat, so the line goes with the report. Only one this player can read.
      const { data: line } = await context.supabase.from("match_chat_messages").select("body").eq("id", data.targetId).maybeSingle();
      if (line) reason = `${reason.slice(0, 280)}\nThe message: "${line.body.slice(0, 190)}"`;
    }
    // Its id is made here, since a player can't read reports back.
    const reportId = crypto.randomUUID();
    const { error } = await context.supabase
      .from("reports")
      .insert({ id: reportId, reporter_id: context.userId, target_type: data.targetType, target_id: data.targetId, reason });
    // Once is enough. A second one from the same player changes nothing.
    if (error?.code === "23505") return { ok: true };
    if (error) throw new Error(error.message);
    // The report is saved. A failed notice must never fail it.
    try {
      // Enough reports hid it, and staff already got one notice about that.
      const { isHidden } = await import("./hidden.server");
      if (await isHidden(data.targetType, data.targetId)) return { ok: true };
      const { notifyAdmins } = await import("./notify-admins.server");
      await notifyAdmins({
        kind: "report",
        title: `New report about a ${data.targetType.replace("_", " ")}`,
        body: reason,
        link: "/admin/reports",
        about: reportId,
      });
    } catch (e) {
      console.warn("[report] admin notice failed:", (e as Error).message);
    }
    return { ok: true };
  });
