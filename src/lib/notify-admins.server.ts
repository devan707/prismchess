// Server-only. Tells every admin about something that needs an answer.
import { APP_URL, emailIsConfigured, sendEmail } from "./email.server";
import { sendPushToUser } from "./push.server";

export interface AdminNotice {
  kind: string;
  title: string;
  body: string;
  /** Relative path inside the app. */
  link: string;
  /** Extra lines and the reply address for the email copy. */
  email?: { details?: string[]; replyTo?: string; noReplyHint?: string };
}

/** Sends the notice to the support inbox, when one is set up. */
async function emailInbox(notice: AdminNotice): Promise<void> {
  const inbox = process.env.SUPPORT_INBOX;
  if (!inbox || !emailIsConfigured()) return;
  const replyTo = notice.email?.replyTo;
  await sendEmail({
    to: inbox,
    subject: `Prism Chess: ${notice.title}`,
    replyTo,
    text: [
      ...(notice.email?.details ?? []),
      "",
      notice.body,
      "",
      replyTo ? `Reply to this email to answer ${replyTo}.` : (notice.email?.noReplyHint ?? ""),
      `Open it in the game: ${APP_URL}${notice.link}`,
    ].join("\n").trim(),
  });
}

/** Emails the support inbox, adds a bell notification for each admin and sends
 *  a push to any device they registered. */
export async function notifyAdmins(notice: AdminNotice): Promise<void> {
  // One way of telling them failing must not stop the others.
  const emailed = emailInbox(notice).catch((e) => console.warn("[notify] email failed:", (e as Error).message));
  try {
    await notifyInApp(notice);
  } finally {
    await emailed;
  }
}

async function notifyInApp(notice: AdminNotice): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: admins, error } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin");
  if (error) throw new Error(error.message);
  const ids = Array.from(new Set((admins ?? []).map((a) => a.user_id)));
  if (ids.length === 0) return;

  const { error: insertError } = await supabaseAdmin.from("notifications").insert(
    ids.map((user_id) => ({
      user_id,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      link: notice.link,
    })),
  );
  if (insertError) throw new Error(insertError.message);

  const preview = notice.body.length > 120 ? `${notice.body.slice(0, 117)}...` : notice.body;
  await Promise.all(
    ids.map((id) =>
      sendPushToUser(id, { title: notice.title, body: preview, url: notice.link, tag: notice.kind }),
    ),
  );
}
