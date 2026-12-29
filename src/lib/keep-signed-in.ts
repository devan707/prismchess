import "./password-reset"; // Reads a reset link's address first, before the client below can clear it.
import { supabase } from "@/integrations/supabase/client";

/** The sign-in client keeps who you are on the device under a name that comes from the database's
 *  address, and that address changed on Dec 28. Lovable's published build sets a name of its own on
 *  top, which is NOT in this repo. So never work the name out: ask the client which one it uses.
 *  A sign-in under the other name moves there before anything looks.
 *  Moving it to the wrong name signs everybody out at every page load. */
const NAMES = ["bzwjjbyjupptjzrpdtda", "c--1d67c400-f0e1-4c7f-b5ff-49d6339d0620-prod"].map((n) => `sb-${n}-auth-token`);
/** A sign-in that had to make room is put here with its player's id, never thrown away. */
const ASIDE = "prism:other-sign-in";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Whose it is: made without an account or not, and since when. */
const who = (kept: string): { id?: string; guest: boolean; since: string } | null => {
  try { const u = JSON.parse(kept)?.user; return u ? { id: u.id, guest: u.is_anonymous === true, since: String(u.created_at ?? "") } : null; } catch { return null; }
};

/** `name` is the one the client really uses. Nothing is removed until its copy has been read back. */
export function moveSignIn(store: Store, name: string | undefined) {
  if (!name) return;
  const copied = (to: string, value: string) => { store.setItem(to, value); return store.getItem(to) === value; };
  for (const old of NAMES) {
    if (old === name) continue;
    const kept = store.getItem(old);
    if (kept === null) continue;
    const now = store.getItem(name);
    if (now === null) { if (!copied(name, kept)) continue; }
    else {
      // Somebody who looked signed out may have started again as a guest. What they had before wins.
      const before = who(kept), after = who(now);
      const back = !!before && (!after || (after.guest && before.id !== after.id && (!before.guest || before.since < after.since)));
      if (before && before.id !== after?.id && !copied(`${ASIDE}:${(back ? after : before)?.id ?? "unread"}`, back ? now : kept)) continue;
      if (back && !copied(name, kept)) continue;
    }
    // The old one goes, so signing out later really does.
    store.removeItem(old);
  }
}

/** The name this client keeps its sign-in under, whoever chose it. */
export const nameInUse = (client: { auth: unknown }) => {
  const name = (client.auth as { storageKey?: unknown }).storageKey;
  return typeof name === "string" && name ? name : undefined;
};

// Coming back from Google or an email link, the address itself holds the sign-in. The client is left
// to read it in its own time, and anything under the other name moves on the next page.
if (typeof window !== "undefined" && !/[#&](access_token|error)=/.test(window.location.hash)) {
  try { moveSignIn(localStorage, nameInUse(supabase)); } catch { /* private mode, nothing is kept */ }
}
