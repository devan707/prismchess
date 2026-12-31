import { useEffect, useState } from "react";
import type { StripPlayer } from "@/components/chess/PlayerStrip";
import { useAccount } from "@/hooks/useAccountName";
import { supabase } from "@/integrations/supabase/client";
import { shownBadge } from "@/lib/badges";
import { badgesByPlayer, levelsByPlayer } from "@/lib/badges.functions";

/** Whether someone with an account is signed in on this device, before anything is asked. */
function accountHere(): boolean {
  try {
    return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k) && !!JSON.parse(localStorage.getItem(k)!)?.user?.email);
  } catch { return false; }
}

/** The signed-in player's own picture, level and badge, for the bar beside the board. Nothing for a
 *  visitor or a guest. The picture's place is kept from the start, so the bar doesn't jump. */
export function useMyStrip(off: boolean): StripPlayer | undefined {
  const account = useAccount();
  const id = off ? null : account?.id ?? null;
  const [expected, setExpected] = useState(accountHere);
  const [mine, setMine] = useState<Pick<StripPlayer, "level" | "badge"> & { id: string } | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setExpected(!!data.session?.user.email), () => setExpected(false));
  }, []);
  useEffect(() => {
    if (!id) return;
    let here = true;
    Promise.all([levelsByPlayer(supabase, [id]), badgesByPlayer(supabase, [id])]).then(([levels, badges]) => {
      if (here) setMine({ id, level: levels[id] ?? 1, badge: shownBadge(badges[id]?.badges, badges[id]?.featured) });
    }, () => { /* the game goes on without them */ });
    return () => { here = false; };
  }, [id]);
  if (off) return undefined;
  if (!account) return expected ? { face: null, loaded: false } : undefined;
  return { face: account, loaded: account.loaded, ...(mine?.id === account.id && { level: mine.level, badge: mine.badge }) };
}
