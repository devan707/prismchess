import type { InstallWay } from "@/lib/install";
import type { PushState } from "@/lib/push-device";

/** Asking someone with an account to turn on notifications and put the game on their phone.
 *
 *  Once as the last step of signing up, or at the next visit of an account that's already there.
 *  After "Not now" it comes back once, at the first online game or the first comment. Then never. */
export type Moment = "visit" | "later";

/** What there is to do on this device.
 *  - both: one tap for the home screen and notifications
 *  - notify: notifications alone
 *  - iphone: the home screen by hand first. An iPhone has no notifications in the browser. */
export type Offer = "both" | "notify" | "iphone";

export function offerFor(way: InstallWay | null, push: PushState): Offer | null {
  if (push === "ask") return way === "ask" ? "both" : "notify";
  if (push === "unsupported" && way === "iphone") return "iphone";
  return null;
}

/** 0: not asked yet. 1: answered the first time. 2: answered both. */
export type Answered = 0 | 1 | 2;
export const mayAsk = (moment: Moment, answered: Answered) => (moment === "visit" ? answered === 0 : answered < 2);

/** A "Not now" goes with the account, so another phone doesn't start again. A yes is only
 *  about this device: the next one still has to be asked. */
export function answeredSoFar(here: Answered, closedOnAccount: string[]): Answered {
  const there: Answered = closedOnAccount.includes("notify-again") ? 2 : closedOnAccount.includes("notify") ? 1 : 0;
  return Math.max(here, there) as Answered;
}

const KEY = (userId: string) => `pc:askedToNotify:${userId}`;
export function answeredHere(userId: string): Answered {
  try { return Math.min(2, Number(localStorage.getItem(KEY(userId))) || 0) as Answered; } catch { return 2; }
}
export function noteAnswered(userId: string, moment: Moment) {
  try { localStorage.setItem(KEY(userId), moment === "visit" ? "1" : "2"); } catch { /* storage blocked */ }
}
