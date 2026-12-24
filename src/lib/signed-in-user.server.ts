// Server-only. For functions that work with or without an account.
import { getRequestHeader } from "@tanstack/react-start/server";

/** The signed-in player's id, checked with the auth server, or null. */
export async function signedInUserId(): Promise<string | null> {
  const token = getRequestHeader("authorization")?.replace(/^Bearer /, "");
  if (!token) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.auth.getUser(token);
  return data.user?.id ?? null;
}
