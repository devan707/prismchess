/** The link in a "Forgot password" email signs the player in and brings them back
 *  with a note in the address saying why. The sign-in service clears that note as
 *  soon as it has read it, so this file is loaded first and remembers whose
 *  password it is, for this tab only. */
const KEY = "pc:resettingPassword";
export const RESET_PATH = "/reset-password";

/** Whose password a link in the address is for, or null when it isn't such a link. */
export function resetOwner(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.get("type") !== "recovery") return null;
  try {
    const part = (params.get("access_token") ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { sub } = JSON.parse(atob(part)) as { sub?: unknown };
    return typeof sub === "string" && sub ? sub : null;
  } catch {
    return null;
  }
}

/** The account whose password is being reset in this tab. Always compare it with the
 *  signed-in account: a link that failed leaves the one that was signed in before. */
export function resettingFor(): string | null {
  try { return sessionStorage.getItem(KEY); } catch { return remembered; }
}
export function doneResetting() {
  remembered = null;
  try { sessionStorage.removeItem(KEY); } catch { /* private mode */ }
}

let remembered: string | null = null;
if (typeof window !== "undefined") {
  const owner = resetOwner(window.location.hash);
  if (owner) {
    remembered = owner;
    try { sessionStorage.setItem(KEY, owner); } catch { /* private mode */ }
  }
}
/** True when this visit came from a reset link, even if it opened another page. */
export const cameToReset = remembered !== null;
