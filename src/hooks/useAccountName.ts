import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Account {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  avatar_url: string | null;
  loaded: boolean;
}

const ACCOUNT_CHANGED = "prism:account-changed";

/** Tell mounted account controls to read the newly saved profile. */
export function accountChanged() {
  window.dispatchEvent(new Event(ACCOUNT_CHANGED));
}

/** Only players with an email count as accounts, not anonymous guests. */
export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    let live = true;
    let current: string | null = null;
    let request = 0;
    const read = async (id: string) => {
      const version = ++request;
      const { data } = await supabase
        .from("profiles")
        .select("username, display_name, avatar, avatar_url")
        .eq("id", id)
        .maybeSingle();
      if (live && current === id && version === request) setAccount({
        id,
        name: data?.display_name || data?.username || "My account",
        username: data?.username ?? null,
        avatar: data?.avatar ?? null,
        avatar_url: data?.avatar_url ?? null,
        loaded: true,
      });
    };
    const show = async (user: { id: string; email?: string } | null | undefined) => {
      const id = user?.email ? user.id : null;
      if (!live || id === current) return;
      current = id;
      ++request;
      setAccount(id ? { id, name: "My account", username: null, avatar: null, avatar_url: null, loaded: false } : null);
      if (!id) return;
      await read(id);
    };
    const refresh = () => { if (current) void read(current); };
    window.addEventListener(ACCOUNT_CHANGED, refresh);
    supabase.auth.getUser().then(({ data }) => show(data.user));
    // Supabase asks for no awaiting inside this callback, so the read runs after it.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void show(session?.user), 0);
    });
    return () => {
      live = false;
      window.removeEventListener(ACCOUNT_CHANGED, refresh);
      sub.subscription.unsubscribe();
    };
  }, []);

  return account;
}

/** The display name, then username. The email is never shown. */
export function useAccountName(): string | null {
  return useAccount()?.name ?? null;
}
