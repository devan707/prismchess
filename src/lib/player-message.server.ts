// Server-only. Private messages that should also ring the player's bell.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Sends a private message from staff. Returns the conversation, or null when it
 *  can't be sent: a block, or staff answering their own request. */
export async function messagePlayer(
  asStaff: SupabaseClient<Database>,
  staffId: string,
  playerId: string,
  body: string,
): Promise<string | null> {
  if (staffId === playerId) return null;
  const [user_a, user_b] = staffId < playerId ? [staffId, playerId] : [playerId, staffId];
  const find = () => asStaff.from("dm_threads").select("id").eq("user_a", user_a).eq("user_b", user_b).maybeSingle();
  let { data: thread } = await find();
  if (!thread) {
    ({ data: thread } = await asStaff.from("dm_threads").insert({ user_a, user_b }).select("id").maybeSingle());
  }
  if (!thread) return null;
  const { error } = await asStaff.from("dm_messages").insert({ thread_id: thread.id, sender_id: staffId, body });
  if (error) {
    console.warn("[message] not sent:", error.message);
    return null;
  }
  return thread.id;
}

/** Since this version the terms say we may email an answer to a request or a support message. */
const ANSWERS_BY_EMAIL_SINCE = "2026-12-25";

export type Emailed = "sent" | "off" | "failed";

/** The address on a player's account and what they want there. */
async function emailChoices(playerId: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [{ data: profile, error }, { data: account }] = await Promise.all([
    db.from("profiles").select("answer_email_opt_in, message_email_opt_in, tos_version").eq("id", playerId).maybeSingle(),
    db.auth.admin.getUserById(playerId),
  ]);
  if (error) throw new Error(error.message);
  return {
    to: account.user?.email_confirmed_at ? account.user.email : undefined,
    answers: !!profile?.answer_email_opt_in && (profile.tos_version ?? "") >= ANSWERS_BY_EMAIL_SINCE,
    messages: !!profile?.message_email_opt_in,
  };
}

/** Emails an answer from staff, word for word. The player has it in the game
 *  either way, so this never throws. `leftAddress` is one they gave for the answer. */
export async function emailAnswer(
  answer: { subject: string; body: string; threadId?: string | null; /** Where to answer it, when that isn't a conversation. */ path?: string },
  playerId: string | null,
  leftAddress?: string | null,
): Promise<Emailed> {
  try {
    const { APP_URL, emailIsConfigured, sendEmail, stopLine } = await import("./email.server");
    if (!emailIsConfigured()) return "off";
    const choices = playerId ? await emailChoices(playerId) : null;
    const to = leftAddress || (choices?.answers ? choices.to : undefined);
    if (!to) return "off";
    await sendEmail({
      to,
      subject: answer.subject,
      text: answer.body +
        `\n\nYou can write back here: ${APP_URL}${answer.path ?? (answer.threadId ? `/messages/${answer.threadId}` : "/help")}` +
        (playerId && !leftAddress ? stopLine("stop-answers", playerId) : ""),
    });
    return "sent";
  } catch (e) {
    console.warn("[answer] email failed:", (e as Error).message);
    return "failed";
  }
}

const messageKey = (messageId: string) => `message-${messageId}`;
/** Long enough that someone who is in the game reads it there first. */
const WAIT_MS = 10 * 60_000;

/** Emails that a message is waiting, if it's still unread in ten minutes. It says who
 *  wrote, not what. Another player's message is only emailed to someone who asked for
 *  that. One from staff also goes to someone who wrote to us first. */
export async function emailAboutMessage(playerId: string, senderId: string, message: { id: string; threadId: string }): Promise<void> {
  const { APP_URL, emailIsConfigured, sendEmail, stopLine } = await import("./email.server");
  if (!emailIsConfigured()) return;
  const choices = await emailChoices(playerId);
  if (!choices.to || !(choices.messages || (choices.answers && (await staffAnswering(senderId, playerId))))) return;
  const { withinLimit } = await import("./rate-limit.server");
  if (!(await withinLimit(`message-email:${playerId}`, 10, 86400))) return;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: sender } = await db.from("profiles").select("username").eq("id", senderId).single();
  await sendEmail({
    to: choices.to,
    subject: `New message from ${sender!.username} on Prism Chess`,
    text: `${sender!.username} sent you a message on Prism Chess.\n\nRead it and write back here: ${APP_URL}/messages/${message.threadId}` +
      stopLine(choices.messages ? "stop-messages" : "stop-answers", playerId),
    key: messageKey(message.id),
    sendAt: new Date(Date.now() + WAIT_MS),
  });
}

async function staffAnswering(senderId: string, playerId: string): Promise<boolean> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [{ data: staff }, { data: asked }, { data: wrote }] = await Promise.all([
    db.from("user_roles").select("role").eq("user_id", senderId).in("role", ["admin", "moderator"]).limit(1),
    db.from("piece_ability_requests").select("id").eq("author_id", playerId).limit(1),
    db.from("support_messages").select("id").eq("user_id", playerId).limit(1),
  ]);
  return !!staff?.length && !!(asked?.length || wrote?.length);
}

/** They read these in the game, so an email about one that still waits isn't needed. */
export async function messagesWereRead(messages: { id: string; created_at: string }[]): Promise<void> {
  const { emailIsConfigured, takeBackEmail } = await import("./email.server");
  if (!emailIsConfigured()) return;
  const waiting = messages.filter((m) => Date.parse(m.created_at) > Date.now() - WAIT_MS);
  await Promise.all(waiting.map((m) => takeBackEmail(messageKey(m.id))));
}

/** One bell notice per conversation until it is read, so a chat doesn't fill the bell.
 *  True when this message is the one that rang it. */
export async function bellAboutMessage(playerId: string, threadId: string, senderName: string): Promise<boolean> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const link = `/messages/${threadId}`;
  const { data: waiting } = await db
    .from("notifications").select("id").eq("user_id", playerId).eq("link", link).is("read_at", null).limit(1);
  if (waiting?.length) return false;
  const { error } = await db
    .from("notifications")
    .insert({ user_id: playerId, kind: "message", title: `New message from ${senderName}`, link });
  if (error) throw new Error(error.message);
  return true;
}
