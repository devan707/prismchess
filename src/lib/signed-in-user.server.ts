// Server-only. For functions that work with or without an account.
import { getRequestHeader } from "@tanstack/react-start/server";

/** Who is signed in, checked with the auth server, or null. A guest plays by link and has no account. */
export async function signedInUser(): Promise<{ id: string; guest: boolean } | null> {
  const token = getRequestHeader("authorization")?.replace(/^Bearer /, "");
  if (!token) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.auth.getUser(token);
  return data.user ? { id: data.user.id, guest: data.user.is_anonymous === true } : null;
}

export const signedInUserId = async (): Promise<string | null> => (await signedInUser())?.id ?? null;
