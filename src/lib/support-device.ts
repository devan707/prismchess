// What the support form keeps on this device: the keys that open answers for
// someone without an account, and a message that waits while they sign in.

const KEYS = "support:keys";
const DRAFT = "support:draft";
const DAY = 86_400_000;
/** The server decides when a key stops working. This only keeps old ones from piling up. */
const KEEP_MS = 120 * DAY;
const MOST = 10;
const DRAFT_MS = 60 * 60 * 1000;

interface Kept { key: string; at: number }

function read(): Kept[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS) ?? "[]") as Kept[];
    return Array.isArray(list) ? list.filter((k) => typeof k?.key === "string" && Date.now() - k.at < KEEP_MS) : [];
  } catch {
    return [];
  }
}

function write(list: Kept[]): boolean {
  try {
    if (list.length) localStorage.setItem(KEYS, JSON.stringify(list.slice(-MOST)));
    else localStorage.removeItem(KEYS);
    return true;
  } catch {
    return false;
  }
}

/** False when the browser keeps nothing, so an answer could never show up here. */
export function deviceCanKeep(): boolean {
  try {
    localStorage.setItem("support:test", "1");
    localStorage.removeItem("support:test");
    return true;
  } catch {
    return false;
  }
}

export const supportKeys = () => read().map((k) => k.key);
export const keepSupportKey = (key: string) => write([...read(), { key, at: Date.now() }]);
export const dropSupportKeys = (keys: string[]) => write(read().filter((k) => !keys.includes(k.key)));

/** Where an answer comes to someone who wrote, in words. */
export const answerGoes = (hasAccount: boolean, here: boolean, mail: boolean) =>
  hasAccount ? "Any answer comes to you in the game, under the bell."
  : here ? `Any answer ${mail ? "comes by email, and also shows" : "shows"} in the game when you open it on this device.`
  : mail ? "Any answer comes by email." : "";

export interface SupportDraft {
  topic: string;
  message: string;
  replyEmail: string;
  tagged?: import("@/components/support/TagWork").Tagged;
  forum: boolean;
  /** Null until they changed it themselves. */
  title: string | null;
  post: string | null;
}

/** Kept for an hour. Signing up by email can come back in another tab, so not only in this one. */
export function saveSupportDraft(draft: SupportDraft) {
  try { localStorage.setItem(DRAFT, JSON.stringify({ ...draft, at: Date.now() })); } catch { /* storage blocked */ }
}

/** Gives the waiting message back once. */
export function takeSupportDraft(): SupportDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as (SupportDraft & { at: number }) | null;
    localStorage.removeItem(DRAFT);
    return d && typeof d.message === "string" && Date.now() - d.at < DRAFT_MS ? d : null;
  } catch {
    return null;
  }
}
