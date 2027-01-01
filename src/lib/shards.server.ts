// Server-only. Whose chest pays for an ask, and paying from it.
import { getRequestHeader } from "@tanstack/react-start/server";
import type { Chest } from "@/lib/shards";

type Call = "open_chest" | "fill_due_chests" | "chest_told" | "spend_shards" | "return_shards" | "community_shards" | "spend_community_shards" | "return_community_shards"
  | "pay_training" | "end_training" | "my_giving" | "light_keepers" | "put_in_community_chest" | "pay_drawing_shards" | "pay_ask_shards" | "settle_ask_shards" | "return_drawing_shards" | "keep_visitor_ask" | "take_free_fix" | "return_free_fix" | "return_wrong_ask" | "offer_redraw" | "take_free_redraw" | "return_free_redraw" | "keep_mistake" | "right_ask";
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

/** The same for an ask of the Wizard. For a game `each` is what a new piece takes, and enough for `most` of them is taken
 *  along, or for as many as they can pay for: that's `room`. */
export const payForAsk = (user: string, id: string, n: number, each = 0, most = 0) => shards<Chest & { paid: Paid | null; room: number }>("pay_ask_shards", { _user: user, _id: id, _shards: n, _each: each, _most: most });
/** He has made it, and this is its price. What was taken beyond that goes back. */
export async function settleAsk(user: string, id: string, price: number): Promise<Chest> {
  const go = () => shards<Chest>("settle_ask_shards", { _user: user, _id: id, _price: price });
  // A second time can't give anything twice.
  return go().catch(go);
}

/** The same for a drawing, by its own number. It can go back once, whoever
 *  asks first: the server when nothing came of it, or the page when the answer never came. */
export const spendOnOne = (user: string, id: string, n: number) => shards<Chest & { paid: Paid | null }>("pay_drawing_shards", { _user: user, _id: id, _shards: n });
export async function giveOneBack(user: string, id: string, n?: number): Promise<Chest & { back: number }> {
  const go = () => shards<Chest & { back: number }>("return_drawing_shards", { _user: user, _id: id, ...(n ? { _shards: n } : {}) });
  // A second time can't give anything twice.
  return go().catch(go);
}

/** Badges for games against the computer go by what the player's own device wrote down. They bring shards once
 *  the server has played one of those games again, or watched one online. It's looked at until it's true, and never after. */
export async function checkPlayed(user: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("player_levels").select("*").eq("user_id", user).maybeSingle();
  if (!data || (data as { played?: boolean }).played !== false) return;
  const { played } = await import("@/lib/friends-brought.server");
  if (await played(user)) await supabaseAdmin.from("player_levels").update({ played: true } as never).eq("user_id", user);
}
