import { isReservedUsername } from "@/lib/legal";

export type NameStatus = "idle" | "checking" | "ok" | "taken" | "invalid";

export const validUsername = (name: string) => /^[a-z0-9_]{3,24}$/.test(name);

/** What still stands in the way of finishing setup, in words for the player. Null
 *  when nothing does. */
export function setupProblem(s: {
  displayName: string;
  username: string;
  status: NameStatus;
  /** They answered these on the sign-up form, so the page doesn't show them. */
  consentGiven: boolean;
  isOldEnough: boolean;
  agree: boolean;
}): string | null {
  const username = s.username.trim().toLowerCase();
  if (!s.displayName.trim()) return "Please choose a display name.";
  if (!validUsername(username)) return "A username has 3 to 24 lowercase letters, numbers or underscores.";
  if (s.status === "taken" || isReservedUsername(username)) return "That username isn't available. Please pick another.";
  if (s.consentGiven) return null;
  if (!s.isOldEnough && !s.agree) return "Please answer the age and terms boxes first.";
  if (!s.isOldEnough) return "You need to be 13 or older to have an account.";
  if (!s.agree) return "Please read and accept the Terms and Privacy Policy first.";
  return null;
}
