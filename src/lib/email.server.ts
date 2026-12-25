// Server-only email helpers. Never import from client code.
//
// Email goes out through Lovable's own email service, with the LOVABLE_API_KEY
// the project already has. It covers mail about an account, a request or a
// support message. News and other marketing may not be sent with it.
//
// Settings (server environment, never in the repo):
//   EMAIL_REPLY_TO      where a player's answer goes; without it, emails say to use the Help page
//   SUPPORT_INBOX       where support messages and player requests go, if not the admins' own email
//   EMAIL_ADDRESS_LINE  mailing address shown under the daily play notices
import { sendLovableEmail } from "@lovable.dev/email-js";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const APP_URL = "https://prismchess.app";
/** Set up in Lovable under More > Emails, with "Show as sent from @prismchess.app" on. */
const SENDER_DOMAIN = "notify.prismchess.app";
const FROM = { name: "Prism Chess", address: "noreply@prismchess.app" };

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

/** False on a copy of the game that isn't running on Lovable. */
export function emailIsConfigured(): boolean {
  return !!process.env.LOVABLE_API_KEY;
}

/** The daily play notices also need the mailing address in their footer. */
export function playNoticesAreConfigured(): boolean {
  return emailIsConfigured() && !!process.env.EMAIL_ADDRESS_LINE?.trim();
}

/** Sends one email, written as plain text. Throws when it isn't set up or the
 *  send fails. Lovable adds a link to stop emails by itself. */
export async function sendEmail(mail: OutgoingEmail): Promise<void> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("Email is not configured");
  await sendLovableEmail(
    {
      to: mail.to,
      from: FROM,
      sender_domain: SENDER_DOMAIN,
      // Titles can hold text a player typed, so keep them on one line.
      subject: mail.subject.replace(/\s+/g, " ").slice(0, 200),
      text: mail.text,
      html: textToHtml(mail.text),
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      purpose: "transactional",
      idempotency_key: randomUUID(),
    },
    { apiKey, sendUrl: process.env.LOVABLE_SEND_URL },
  );
}

/** The same words as a simple page. Only the game's own links are made pressable. */
export function textToHtml(text: string): string {
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const body = safe
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 16px">${block.replace(/\n/g, "<br>")}</p>`)
    .join("")
    .replace(/https:\/\/prismchess\.app(?:\/(?:&amp;|[\w\-./?=#@])*|(?![\w.:@-]))/g, (found) => {
      const url = found.replace(/\.+$/, "");
      return `<a href="${url}">${url}</a>${found.slice(url.length)}`;
    });
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1c1917;background:#ffffff">${body}</div>`;
}

/** The line that tells a player how to answer us. */
export function answerLine(): string {
  return process.env.EMAIL_REPLY_TO?.trim()
    ? "You can answer by replying to this email."
    : `This address doesn't get replies. Write to us here: ${APP_URL}/help`;
}

export function playerReplyTo(): string | undefined {
  return process.env.EMAIL_REPLY_TO?.trim() || undefined;
}

/** The lines the daily play notice ends with. */
export function playNoticeFooter(): string {
  const address = process.env.EMAIL_ADDRESS_LINE?.trim();
  if (!address) throw new Error("Set EMAIL_ADDRESS_LINE before sending play notices");
  return `\n\nYou asked to hear about this. You can change that on your profile: ${APP_URL}/profile\nPrism Chess, ${address}`;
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
