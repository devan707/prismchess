// Server-only. Who is reading the Community feed.
import { signedInUser } from "./signed-in-user.server";

/** A player with a finished account, or null for a visitor, a guest, and someone who hasn't
 *  picked a name yet. As in the forum, those read what a visitor reads. */
export async function playerHere(): Promise<{ id: string; staff: boolean } | null> {
  const user = await signedInUser();
  if (!user || user.guest) return null;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("profiles").select("onboarded").eq("id", user.id).maybeSingle();
  if (!data?.onboarded) return null;
  const { isModerator } = await import("./art.server");
  return { id: user.id, staff: await isModerator(user.id) };
}
