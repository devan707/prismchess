import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { Body, Title } from "@/lib/forum.functions";
import { MOST_DESIGN, aboutLines, type SupportAbout } from "@/lib/support-about";
import { lastWords, type Said } from "@/lib/support-inbox";
import { blankEmails, canGoPublic, type ForumAsk } from "@/lib/support-words";
import { HELP_CATEGORY } from "@/lib/updates";

export const SUPPORT_TOPICS = [
  { value: "bug", label: "Something is broken" },
  { value: "idea", label: "I have an idea" },
  { value: "account", label: "My account or privacy" },
  { value: "copyright", label: "Someone copied my work" },
  { value: "other", label: "Something else" },
] as const;
/** From "Give feedback" in the menu, where nobody picks a topic. */
export const FEEDBACK = { value: "feedback", label: "Feedback" } as const;
export const topicLabel = (topic: string) => [...SUPPORT_TOPICS, FEEDBACK].find((t) => t.value === topic)?.label ?? topic;

const SupportInput = z.object({
  topic: z.enum(["bug", "idea", "account", "copyright", "other", "feedback"]),
  message: z.string().trim().min(5, "Please tell us a little more.").max(3000),
  replyEmail: z.string().trim().email("That email doesn't look right.").max(254).or(z.literal("")).optional(),
  /** Hidden field. People never fill it in, form-filling bots do. */
  website: z.string().max(200).optional(),
  /** Someone without an account can be shown the answer on their device, if it can keep a key. */
  keep: z.boolean().optional(),
  /** The game and the piece it's about. */
  tags: z.object({
    game: z.object({
      id: z.string().max(120).regex(/^\w+:/), name: z.string().trim().max(120),
      design: z.record(z.string(), z.unknown()).refine((d) => JSON.stringify(d).length <= MOST_DESIGN).optional().catch(undefined),
    }).optional(),
    piece: z.string().uuid().optional(),
  }).optional(),
  /** How long the form was open. Bots send at once. */
  openMs: z.number().int().nonnegative(),
});

export const sendSupportMessage = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => SupportInput.parse(i))
  .handler(async ({ data }) => {
    const { newSupportKey, hashSupportKey, daysFromNow, KEY_DAYS } = await import("./support-key.server");
    const newKey = data.keep ? newSupportKey() : null;
    // Look the same as a success, so a bot learns nothing.
    if (data.website || data.openMs < 2000) return { id: crypto.randomUUID(), key: newKey };

    const { withinVisitorLimit, withinLimit } = await import("./rate-limit.server");
    if (!(await withinVisitorLimit("support", 5, 3600)) || !(await withinLimit("support:all", 200, 86400))) {
      throw new Error("That's a lot of messages. Please try again in an hour.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signedInUser } = await import("./signed-in-user.server");
    const user = await signedInUser();
    const userId = user?.id ?? null;
    // An account gets its answer as a message in the game.
    const key = user && !user.guest ? null : newKey;
    const replyEmail = data.replyEmail || null;
    const { data: row, error } = await supabaseAdmin.from("support_messages").insert({
      user_id: userId,
      topic: data.topic,
      message: data.message,
      reply_email: replyEmail,
      reply_key_hash: key && hashSupportKey(key),
      reply_until: key && daysFromNow(KEY_DAYS),
    }).select("id").single();
    if (error) throw new Error("Couldn't send that. Please try again.");

    // The message is saved. Nothing after this may look like a lost message.
    let about: SupportAbout | null = null;
    if (data.tags) {
      try {
        const { findAbout, keepAbout } = await import("./support-about.server");
        about = await findAbout(data.tags, userId);
        if (about) await keepAbout(row.id, about);
      } catch (e) {
        console.warn("[support] the game or piece wasn't kept:", (e as Error).message);
      }
    }
    try {
      const { notifyAdmins } = await import("./notify-admins.server");
      const label = topicLabel(data.topic);
      let from = "someone who isn't signed in";
      if (userId) {
        const { data: prof } = await supabaseAdmin.from("profiles").select("username").eq("id", userId).maybeSingle();
        from = `@${prof?.username ?? "a player"}`;
      }
      await notifyAdmins({
        kind: "support_message",
        title: data.topic === FEEDBACK.value ? "Feedback" : `Support: ${label}`,
        body: data.message,
        link: "/admin/reports?tab=support",
        about: row.id,
        email: {
          details: [`From: ${from}`, ...(about ? aboutLines(about, "https://prismchess.app") : [])],
          replyTo: replyEmail ?? undefined,
          noReplyHint: key || userId
            ? "They left no email. You can answer them in the game."
            : "They left no email, so there is no way to answer.",
        },
      });
    } catch (e) {
      console.warn("[support] admin notice failed:", (e as Error).message);
    }
    return { id: row.id, key };
  });

/** Whether to ask if a message you just sent may go in the forum, and what would be posted. Null for one that's
 *  better kept private. It never posts anything. */
export const askAboutForum = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }): Promise<(ForumAsk & { /** The Gatekeeper is the one who asks. */ npc: boolean }) | null> => {
    if (context.claims.is_anonymous) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ticket } = await supabaseAdmin
      .from("support_messages").select("topic, message, forum_topic_id").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!ticket || ticket.forum_topic_id || !canGoPublic(ticket.topic)) return null;
    const { askTheGatekeeper, askWithoutHer } = await import("./forum-ask.server");
    const plain = () => { const ask = askWithoutHer(ticket.topic, ticket.message); return ask && { ...ask, npc: false }; };
    const [{ gateOnDuty }, { withinLimit }] = await Promise.all([import("./gatekeeper.server"), import("./rate-limit.server")]);
    if (!(await gateOnDuty()) || !(await withinLimit(`support:ask:${context.userId}`, 10, 86_400))) return plain();
    try {
      const ask = await askTheGatekeeper(topicLabel(ticket.topic), ticket.message);
      return ask && { ...ask, npc: true };
    } catch (e) {
      console.warn("[gatekeeper] forum question:", (e as Error).message);
      return plain();
    }
  });

/** Posts a message you sent as a topic in the forum's Help section too, by the forum's own rules and limits.
 *  Its own step, so a post that fails never takes the private message with it. */
export const postSupportInForum = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), title: Title, body: Body }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ticket } = await supabaseAdmin
      .from("support_messages")
      .select("topic, forum_topic_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!ticket || !canGoPublic(ticket.topic)) throw new Error("This message can't be posted in the forum.");
    if (ticket.forum_topic_id) return { topicId: ticket.forum_topic_id };

    const { data: topic, error } = await context.supabase
      .from("forum_topics")
      .insert({ title: blankEmails(data.title).slice(0, 140), body: blankEmails(data.body), author_id: context.userId, category: HELP_CATEGORY })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: linkError } = await supabaseAdmin
      .from("support_messages").update({ forum_topic_id: topic.id }).eq("id", data.id);
    // It is posted. Only the link on the staff page is missing.
    if (linkError) console.warn("[support] topic not linked:", linkError.message);
    return { topicId: topic.id };
  });

// ── Answers on the device someone wrote from ─────────────────────────────

const Keys = z.array(z.string().regex(/^[\w-]{43}$/)).min(1).max(10);

export interface DeviceAnswer {
  question: string;
  answers: { id: string; body: string; at: string; seen: boolean }[];
}

/** What the keys on a device open, in the same order. Null for a key that no longer works.
 *  `items` is null when it couldn't look, so the device keeps its keys. */
export const readSupportAnswers = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ keys: Keys }).parse(i))
  .handler(async ({ data }): Promise<{ items: (DeviceAnswer | null)[] | null }> => {
    const { withinVisitorLimit } = await import("./rate-limit.server");
    if (!(await withinVisitorLimit("support:read", 300, 3600))) return { items: null };
    const { hashSupportKey } = await import("./support-key.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const hashes = data.keys.map(hashSupportKey);
    const { data: rows, error } = await supabaseAdmin
      .from("support_messages")
      .select("message, reply_key_hash, support_answers(id, body, created_at, seen_at)")
      .in("reply_key_hash", hashes)
      .gt("reply_until", new Date().toISOString())
      .order("created_at", { referencedTable: "support_answers" });
    if (error) throw new Error("Couldn't look for answers.");
    const found = new Map((rows ?? []).map((r) => [r.reply_key_hash, r]));
    return {
      items: hashes.map((h) => {
        const row = found.get(h);
        return row
          ? { question: row.message, answers: row.support_answers.map((a) => ({ id: a.id, body: a.body, at: a.created_at, seen: !!a.seen_at })) }
          : null;
      }),
    };
  });

/** Notes that answers were opened. Only counts for answers these keys open. */
export const markSupportAnswersSeen = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ keys: Keys, ids: z.array(z.string().uuid()).min(1).max(50) }).parse(i))
  .handler(async ({ data }) => {
    const { withinVisitorLimit } = await import("./rate-limit.server");
    if (!(await withinVisitorLimit("support:read", 300, 3600))) return { ok: false };
    const { hashSupportKey } = await import("./support-key.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const { data: mine } = await supabaseAdmin
      .from("support_messages").select("id").in("reply_key_hash", data.keys.map(hashSupportKey)).gt("reply_until", now);
    if (!mine?.length) return { ok: false };
    const { error } = await supabaseAdmin
      .from("support_answers")
      .update({ seen_at: now })
      .in("id", data.ids)
      .in("message_id", mine.map((m) => m.id))
      .is("seen_at", null);
    return { ok: !error };
  });

// ── Staff ────────────────────────────────────────────────────────────────

/** How an answer gets to someone: as a message to their account, on the device they wrote
 *  from, no longer on that device, or not at all. */
export type SupportReach = "account" | "device" | "expired" | "none";
function reachOf(r: { user_id: string | null; reply_key_hash: string | null; reply_until: string | null }): SupportReach {
  if (r.reply_key_hash) return r.reply_until && Date.parse(r.reply_until) > Date.now() ? "device" : "expired";
  return r.user_id ? "account" : "none";
}

interface Open { id: string; user_id: string | null; status: string; forum_topic: { id: string } | null; answers: { via: string }[] }

/** What was said about the open messages outside of them: in the private conversation an answer went to, and in
 *  the forum. Only for who can read the messages at all. */
async function saidSince(ctx: { supabase: SupabaseClient<Database>; userId: string }, tickets: Open[]) {
  const open = tickets.filter((t) => t.status === "open" && t.user_id);
  const said = new Map<string, Said[]>(), threads = new Map<string, string>();
  const add = (id: string, s: Said) => said.set(id, [...(said.get(id) ?? []), s]);
  const posted = open.filter((t) => t.forum_topic), written = open.filter((t) => t.answers.some((a) => a.via === "account"));
  if (posted.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: staff }, { data: replies }] = await Promise.all([
      supabaseAdmin.from("user_roles").select("user_id").in("role", ["admin", "moderator"]),
      supabaseAdmin.from("forum_replies").select("topic_id, author_id, created_at").in("topic_id", posted.map((t) => t.forum_topic!.id)).eq("is_hidden", false).order("created_at", { ascending: false }).limit(1000),
    ]);
    const isStaff = new Set((staff ?? []).map((s) => s.user_id));
    for (const t of posted) for (const r of replies ?? []) {
      if (r.topic_id !== t.forum_topic!.id) continue;
      if (r.author_id === t.user_id) add(t.id, { at: r.created_at, staff: false });
      else if (isStaff.has(r.author_id)) add(t.id, { at: r.created_at, staff: true });
    }
  }
  // Each conversation once, however many messages somebody sent.
  const people = [...new Set(written.map((t) => t.user_id!))].filter((p) => p !== ctx.userId);
  await Promise.all(people.map(async (player) => {
    const [user_a, user_b] = ctx.userId < player ? [ctx.userId, player] : [player, ctx.userId];
    const { data: thread } = await ctx.supabase.from("dm_threads").select("id").eq("user_a", user_a).eq("user_b", user_b).maybeSingle();
    if (!thread) return;
    threads.set(player, thread.id);
    const { data: last } = await ctx.supabase.from("dm_messages").select("sender_id, created_at").eq("thread_id", thread.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    // Who wrote last is all it takes to know whose turn it is.
    if (last) for (const t of written) if (t.user_id === player) add(t.id, { at: last.created_at, staff: last.sender_id === ctx.userId });
  }));
  return { said, threads };
}

// Only admins can read these rows, so a non-admin gets an empty list.
export const adminListSupportMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("support_messages")
      .select("id, user_id, topic, message, reply_email, status, created_at, reply_key_hash, reply_until, forum_topic:forum_topics(id, title, reply_count), answers:support_answers(id, body, via, seen_at, created_at)")
      .order("status", { ascending: false })
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "support_answers" })
      .limit(200);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((data ?? []).map((r) => r.user_id).filter((v): v is string => !!v)));
    const { data: profs } = ids.length
      ? await context.supabase.from("profiles").select("id, username").in("id", ids)
      : { data: [] };
    const names = new Map((profs ?? []).map((p) => [p.id, p.username]));
    // Only for who can see the messages at all.
    const tagged = data?.length ? await (await import("./support-about.server")).withAbout().catch(() => new Set<string>()) : new Set<string>();
    const since = data?.length ? await saidSince(context, data).catch(() => null) : null;
    return (data ?? []).map(({ reply_key_hash, ...r }) => ({
      ...r,
      ...lastWords(r.answers.map((a) => a.created_at), since?.said.get(r.id) ?? []),
      /** The private conversation the answer went to, when it's the reader's own. */
      thread: (r.user_id && since?.threads.get(r.user_id)) ?? null,
      username: r.user_id ? (names.get(r.user_id) ?? null) : null,
      reach: reachOf({ ...r, reply_key_hash }),
      /** A game or a piece came with it. */
      tagged: tagged.has(r.id),
    }));
  });

/** The game and piece that came with a message. */
export const adminReadSupportAbout = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    // The database shows these rows to admins only.
    const { data: row } = await context.supabase.from("support_messages").select("id").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("Not allowed.");
    return (await (await import("./support-about.server")).readAbout(data.id)) as never as SupportAbout | null;
  });

/** Staff answer someone who wrote. An account gets a message and a bell notice, like the
 *  answer to a piece request. Anyone else sees it on the device they wrote from. */
export const adminAnswerSupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), body: z.string().trim().min(1, "Write an answer first.").max(2000) }).parse(i))
  .handler(async ({ data, context }) => {
    // The database shows these rows to admins only.
    const { data: ticket } = await context.supabase
      .from("support_messages")
      .select("id, user_id, reply_key_hash, reply_until, reply_email")
      .eq("id", data.id)
      .maybeSingle();
    if (!ticket) throw new Error("Not allowed.");
    const reach = reachOf(ticket);
    if (reach !== "account" && reach !== "device") throw new Error("An answer can't reach this person in the game.");

    const { data: answer, error } = await context.supabase
      .from("support_answers")
      .insert({ message_id: ticket.id, body: data.body, via: reach, sent_by: context.userId })
      .select("id")
      .single();
    if (error) throw new Error("Couldn't send it. Try again.");

    const { messagePlayer, emailAnswer } = await import("./player-message.server");
    const title = "An answer to your support message";
    let threadId: string | null = null;
    if (reach === "device") {
      const { daysFromNow, AFTER_ANSWER_DAYS } = await import("./support-key.server");
      const until = daysFromNow(AFTER_ANSWER_DAYS);
      if (Date.parse(ticket.reply_until!) < Date.parse(until)) {
        await context.supabase.from("support_messages").update({ reply_until: until }).eq("id", ticket.id);
      }
    } else {
      const player = ticket.user_id!;
      threadId = await messagePlayer(context.supabase, context.userId, player, data.body);
      const link = threadId ? `/messages/${threadId}` : null;
      const { error: noticeError } = await context.supabase
        .from("notifications").insert({ user_id: player, kind: "support_reply", title, body: data.body, link });
      if (noticeError && !threadId) {
        // Nothing reached them, so it mustn't look sent.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("support_answers").delete().eq("id", answer.id);
        throw new Error("Couldn't send it. Try again.");
      }
      const { sendPushBackground } = await import("./push.server");
      sendPushBackground(player, {
        title,
        body: data.body.length > 80 ? `${data.body.slice(0, 77)}…` : data.body,
        url: link ?? "/",
        tag: "support_reply",
      });
    }
    const emailed = await emailAnswer(
      { subject: title, body: data.body, threadId },
      reach === "account" ? ticket.user_id : null,
      ticket.reply_email,
    );
    await context.supabase.rpc("log_admin_action", {
      _action: "support.answer", _target_type: "support_message", _target_id: ticket.id, _details: { via: reach } as never,
    });
    return { ok: true, emailed };
  });

export const adminSetSupportStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["open", "closed"]) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("support_messages")
      .update({ status: data.status })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Not allowed.");
    return { ok: true };
  });
