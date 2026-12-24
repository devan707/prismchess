import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in player's name for menus: display name, then username. Null
 *  when nobody is signed in with an account. The email is never shown. */
export function useAccountName(): string | null {
  const [account, setAccount] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let live = true;
    let current: string | null = null;
    const show = async (user: { id: string; email?: string } | null | undefined) => {
      const id = user?.email ? user.id : null;
      if (!live || id === current) return;
      current = id;
      setAccount(id ? { id, name: "My account" } : null);
      if (!id) return;
      const { data } = await supabase
        .from("profiles")
        .select("username, display_name")
        .eq("id", id)
        .maybeSingle();
      const name = data?.display_name || data?.username;
      if (name && live && current === id) setAccount({ id, name });
    };
    supabase.auth.getUser().then(({ data }) => show(data.user));
    // Supabase asks for no awaiting inside this callback, so the read runs after it.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => void show(session?.user), 0);
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return account?.name ?? null;
}
