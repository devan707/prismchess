import { supabase } from "@/integrations/supabase/client";

// When to show the small box that asks for an email. Kept on this device.
const KEY = "pc:emailAsk";
const WAIT_MS = 14 * 24 * 60 * 60 * 1000;

/** True unless they said yes, or saw the box in the last two weeks. */
function mayAskForEmail(): boolean {
  try {
    const saved = localStorage.getItem(KEY);
    if (!saved) return true;
    if (saved === "yes") return false;
    return Date.now() - Number(saved) > WAIT_MS;
  } catch {
    return false; // storage blocked, so we couldn't keep the two-week promise
  }
}

export function noteEmailAsked(): void {
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* noop */ }
}

/** The box was up a few minutes ago, so this isn't the moment to ask for more. */
export function justAskedForEmail(): boolean {
  try { return Date.now() - Number(localStorage.getItem(KEY)) < 10 * 60 * 1000; } catch { return false; }
}

/** They're on the email list, as far as this device knows. */
export function hasGivenEmail(): boolean {
  try { return localStorage.getItem(KEY) === "yes"; } catch { return false; }
}

export function noteEmailGiven(): void {
  try { localStorage.setItem(KEY, "yes"); } catch { /* noop */ }
}

export type EmailAskAudience = "player" | "visitor";

/** Who to ask right now, or null for nobody. Accounts that haven't confirmed
 *  their age are left to the setup page, which asks both. */
export async function emailAskAudience(): Promise<EmailAskAudience | null> {
  if (!mayAskForEmail()) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return "visitor";
  const { data: profile } = await supabase.rpc("get_my_profile");
  if (!profile?.age_confirmed || (profile.marketing_opt_in && profile.play_email_opt_in)) return null;
  return "player";
}
