/** The sign-in library names what it keeps on a device after the database's address. When that
 *  address changes, a player's sign-in is still there under the old name, so it moves to the new
 *  one before anything looks. Without this everybody is signed out, and guests lose their pieces. */
export function moveSignIn(store: Pick<Storage, "getItem" | "setItem" | "removeItem">, url: string | undefined, before = "bzwjjbyjupptjzrpdtda") {
  if (!url) return;
  const now = new URL(url).hostname.split(".")[0];
  if (now === before) return;
  for (const end of ["", "-code-verifier", "-user"]) {
    const old = `sb-${before}-auth-token${end}`;
    const kept = store.getItem(old);
    if (kept === null) continue;
    const name = `sb-${now}-auth-token${end}`;
    // A newer sign-in stays. The old one goes either way, so signing out later really does.
    if (store.getItem(name) === null) store.setItem(name, kept);
    store.removeItem(old);
  }
}

if (typeof window !== "undefined") {
  try { moveSignIn(localStorage, import.meta.env.VITE_SUPABASE_URL); } catch { /* private mode, nothing is kept */ }
}
