// Server-only. Tells every admin about something that needs an answer.
import { sendPushToUser } from "./push.server";

export interface AdminNotice {
  kind: string;
  title: string;
  body: string;
  /** Relative path inside the app. */
  link: string;
}

/** Adds a bell notification for each admin and sends a push to any device they registered. */
export async function notifyAdmins(notice: AdminNotice): Promise<void> {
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
