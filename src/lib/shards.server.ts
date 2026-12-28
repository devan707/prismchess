// Server-only. Whose chest pays for an ask, and paying from it.
import { getRequestHeader } from "@tanstack/react-start/server";
import type { Chest } from "@/lib/shards";

type Call = "open_chest" | "chest_told" | "spend_shards" | "return_shards" | "community_shards" | "spend_community_shards" | "return_community_shards";
export type Paid = { daily: number; extra: number };

export async function shards<T>(what: Call, args: Record<string, unknown> = {}): Promise<T> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc(what as never, args as never);
  if (error) throw new Error(error.message);
  return data as unknown as T;
}

/** The account that asks, or null for a visitor and for a guest in a game. For things both may do. */
export async function whoAsks(): Promise<string | null> {
  const token = /^Bearer (.+)$/.exec(getRequestHeader("authorization") ?? "")?.[1];
  if (!token) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.getClaims(token);
  const claims = data?.claims;
  return !error && claims?.sub && !claims.is_anonymous ? claims.sub : null;
}

/** Pays with an account's shards. `paid` is null when there aren't enough. */
export const spend = (user: string, n: number) => shards<Chest & { paid: Paid | null }>("spend_shards", { _user: user, _shards: n });
/** Nothing came of it, so they go back. */
export const giveBack = (user: string, paid: Paid) => shards<Chest>("return_shards", { _user: user, _daily: paid.daily, _extra: paid.extra });
