// Server-only. Tells every admin about something that needs an answer.
import { deskSpot } from "./desk";
import { APP_URL, emailIsConfigured, sendEmail } from "./email.server";
import { sendPushToUser } from "./push.server";

export interface AdminNotice {
  kind: string;
  title: string;
  body: string;
  /** Relative path inside the app. */
  link: string;
  /** The id of what it's about: a request, a support message or a report. The database marks the notice
   *  as read once that is answered or closed. */
  about?: string;
  /** Extra lines and the reply address for the email copy. */
  email?: { details?: string[]; replyTo?: string; noReplyHint?: string };
}

/** Emails the notice to SUPPORT_INBOX, or to each admin's own account email. */
async function emailInbox(notice: AdminNotice): Promise<void> {
  if (!emailIsConfigured()) return;
  const replyTo = notice.email?.replyTo;
  const inbox = process.env.SUPPORT_INBOX?.trim();
  for (const to of inbox ? [inbox] : await adminEmails()) {
    await sendEmail({
      to,
      subject: `Prism Chess: ${notice.title}`,
      replyTo,
      text: [
        ...(notice.email?.details ?? []),
        "",
        notice.body,
        "",
        replyTo ? `Reply to this email to answer ${replyTo}.` : (notice.email?.noReplyHint ?? ""),
        `Open it on your desk: ${APP_URL}${deskSpot(notice.link)}`,
      ].join("\n").trim(),
    });
  }
}

export async function adminIds(): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error(error.message);
  return Array.from(new Set((data ?? []).map((a) => a.user_id)));
}

export async function adminEmails(): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const accounts = await Promise.all((await adminIds()).map((id) => supabaseAdmin.auth.admin.getUserById(id)));
  return accounts.flatMap(({ data }) => (data.user?.email ? [data.user.email] : []));
}

/** Emails the admins, adds a notice to each admin's desk (an admin's bell leaves these out) and sends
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
  const ids = await adminIds();
  if (ids.length === 0) return;

  const { error: insertError } = await supabaseAdmin.from("notifications").insert(
    ids.map((user_id) => ({
      user_id,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      link: notice.link,
      ...(notice.about ? { metadata: { about: notice.about } } : {}),
    })),
  );
  if (insertError) throw new Error(insertError.message);

  const preview = notice.body.length > 120 ? `${notice.body.slice(0, 117)}...` : notice.body;
  await Promise.all(
    ids.map((id) =>
      sendPushToUser(id, { title: notice.title, body: preview, url: deskSpot(notice.link), tag: notice.kind }),
    ),
  );
}
