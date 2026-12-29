/** The sign-in library names what it keeps on a device after the database's address. That address
 *  changed on Dec 28, so a player's sign-in was still there but under the old name. It moves to the
 *  name in use before anything looks. Both names are here, so it also works if we ever go back.
 *  Without this everybody is signed out, and guests lose their pieces. */
const NAMES = ["bzwjjbyjupptjzrpdtda", "c--1d67c400-f0e1-4c7f-b5ff-49d6339d0620-prod"].map((n) => `sb-${n}-auth-token`);
/** A sign-in that had to make room is put here, never thrown away. */
const ASIDE = "prism:other-sign-in";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Whose it is: made without an account or not, and since when. */
const who = (kept: string): { id?: string; guest: boolean; since: string } | null => {
  try { const u = JSON.parse(kept)?.user; return u ? { id: u.id, guest: u.is_anonymous === true, since: String(u.created_at ?? "") } : null; } catch { return null; }
};

export function moveSignIn(store: Store, url: string | undefined) {
  if (!url) return;
  const name = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  for (const old of NAMES) {
    if (old === name) continue;
    const kept = store.getItem(old);
    if (kept === null) continue;
    const now = store.getItem(name);
    if (now === null) store.setItem(name, kept);
    else {
      // Somebody who looked signed out may have started again as a guest. What they had before wins.
      const before = who(kept), after = who(now);
      const back = !!before && (!after || (after.guest && before.id !== after.id && (!before.guest || before.since < after.since)));
      if (before && before.id !== after?.id) store.setItem(ASIDE, back ? now : kept);
      if (back) store.setItem(name, kept);
    }
    // The old one goes, so signing out later really does.
    store.removeItem(old);
  }
}

if (typeof window !== "undefined") {
  try { moveSignIn(localStorage, import.meta.env.VITE_SUPABASE_URL); } catch { /* private mode, nothing is kept */ }
}
