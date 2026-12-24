// Server-only email helpers. Never import from client code.
//
// Settings (server environment, never in the repo):
//   RESEND_API_KEY   sends the mail
//   EMAIL_FROM       e.g. "Prism Chess <hello@example.com>", on a verified domain
//   SUPPORT_INBOX    where support messages and player requests go
//   EMAIL_ADDRESS_LINE  mailing address shown under emails to players
import { createHmac, timingSafeEqual } from "node:crypto";

export const APP_URL = "https://prismchess.app";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  /** Adds the mail app's own unsubscribe button. */
  unsubscribeToken?: string;
}

export function emailIsConfigured(): boolean {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

/** Emails to players also need the mailing address in their footer. */
export function playerEmailIsConfigured(): boolean {
  return emailIsConfigured() && !!process.env.EMAIL_ADDRESS_LINE?.trim();
}

/** Sends one plain-text email. Throws when it isn't set up or the send fails. */
export async function sendEmail(mail: OutgoingEmail): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("Email is not configured");
  const headers: Record<string, string> = {};
  if (mail.unsubscribeToken) {
    headers["List-Unsubscribe"] = `<${APP_URL}/api/public/unsubscribe?token=${mail.unsubscribeToken}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  const res = await fetch(`${process.env.RESEND_API_URL ?? "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [mail.to],
      // Titles can hold text a player typed, so keep them on one line.
      subject: mail.subject.replace(/\s+/g, " ").slice(0, 200),
      text: mail.text,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      ...(mail.unsubscribeToken ? { headers } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Email send failed (${res.status})`);
}

/** The lines every email to a player ends with. */
export function playerFooter(unsubscribeToken: string): string {
  const address = process.env.EMAIL_ADDRESS_LINE?.trim();
  if (!address) throw new Error("Set EMAIL_ADDRESS_LINE before emailing players");
  return `\n\nStop these emails: ${APP_URL}/email?stop=${unsubscribeToken}\nPrism Chess, ${address}`;
}

// ── Signed links ──────────────────────────────────────────────────────────
// A link in an email carries who it is for and what it does, signed so nobody
// can make one for someone else.

export type EmailLinkAction = "confirm" | "stop-list" | "stop-plays";

function sign(payload: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Email links are not configured");
  return createHmac("sha256", secret).update(`email-link:${payload}`).digest("base64url");
}

export function emailLinkToken(action: EmailLinkAction, id: string): string {
  return `${action}.${id}.${sign(`${action}.${id}`)}`;
}

export function readEmailLinkToken(token: string): { action: EmailLinkAction; id: string } | null {
  const [action, id, signature, ...rest] = token.split(".");
  if (!action || !id || !signature || rest.length > 0) return null;
  if (action !== "confirm" && action !== "stop-list" && action !== "stop-plays") return null;
  const expected = Buffer.from(sign(`${action}.${id}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { action, id };
}

/** Does what a link in an email says. Returns the action, or null for a bad link. */
export async function applyEmailLink(token: string): Promise<EmailLinkAction | null> {
  const link = readEmailLinkToken(token);
  if (!link) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { error } =
    link.action === "confirm"
      ? await supabaseAdmin
          .from("email_subscribers")
          .update({ confirmed_at: now, unsubscribed_at: null })
          .eq("id", link.id)
      : link.action === "stop-list"
        ? await supabaseAdmin.from("email_subscribers").update({ unsubscribed_at: now }).eq("id", link.id)
        : await supabaseAdmin.from("profiles").update({ play_email_opt_in: false }).eq("id", link.id);
  if (error) throw new Error(error.message);
  return link.action;
}
