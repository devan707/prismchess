import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** A guest can play by link without an account. Everything else needs one. */
export function isGuestUser(user: User | null | undefined): boolean {
  return user?.is_anonymous === true;
}

/** The signed-in user, or null for visitors and guests. Use for "can they like,
 *  comment, publish?" checks. */
export async function getAccountUser(): Promise<User | null> {
  const { data } = await supabase.auth.getUser();
  return data.user && !isGuestUser(data.user) ? data.user : null;
}

export class GuestsOffError extends Error {
  constructor() {
    super("Playing without an account isn't available right now.");
    this.name = "GuestsOffError";
  }
}

/** Make sure there is someone to play as: the current account or guest, or a
 *  brand-new guest. Throws GuestsOffError when guests are switched off, so the
 *  caller can offer sign-up instead. */
export async function ensurePlayer(): Promise<User> {
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    // A stored session can point at an account that no longer exists.
    const { data: live } = await supabase.auth.getUser();
    if (live.user) return live.user;
    await supabase.auth.signOut({ scope: "local" });
  }
  const { data: guest, error } = await supabase.auth.signInAnonymously();
  if (error || !guest.user) {
    if (error?.status === 429) {
      throw new Error("Too many guests from this connection right now. Try again in an hour, or make a free account.");
    }
    throw new GuestsOffError();
  }
  return guest.user;
}
