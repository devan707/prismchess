import { useEffect, useState } from "react";
import { codeOf } from "@/lib/friend-code";
import { supabase } from "@/integrations/supabase/client";

/** Links that players share say who shared them, so that both get shards once a friend joins and
 *  plays. `?f=` holds the start of the player's own number, never a name. */
const KEY = "friend-link", DAYS = 30;
const CODE = /^[0-9a-f]{12}$/;

export const withCode = (url: string, code: string | null) => (code ? `${url}${url.includes("?") ? "&" : "?"}f=${code}` : url);

/** Keeps who shared the link that brought this visitor here. The first one counts, for 30 days. */
export function keepFriend(code: string | null | undefined, now = Date.now()) {
  if (!code || !CODE.test(code) || friendCode(now)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ code, at: now })); } catch { /* private mode */ }
}
export function friendCode(now = Date.now()): string | null {
  try {
    const { code, at } = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {};
    return typeof code === "string" && CODE.test(code) && now - at < DAYS * 86_400_000 ? code : null;
  } catch {
    return null;
  }
}
export function forgetFriend() {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}

if (typeof window !== "undefined") keepFriend(new URLSearchParams(window.location.search).get("f"));

/** The code for this player's own links. Null without an account. */
export function useMyCode(): string | null {
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user && !user.is_anonymous) setCode(codeOf(user.id));
    }).catch(() => {});
  }, []);
  return code;
}
