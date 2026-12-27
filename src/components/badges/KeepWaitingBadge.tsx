import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { anyWaitingPick, badgeOf, setWaitingPick } from "@/lib/badges";
import { claimBadge } from "@/lib/badges.functions";
import { getAccountUser } from "@/lib/guest";
import { keepWin } from "@/quests/keep";
import { chestOfWin, waitingWins } from "@/quests/wins";

let busy = false;

/** Someone who picked a badge or won a quest without an account and signed in some other way, or
 *  days later, still gets it. Does nothing, and asks for nothing, with none waiting on this device. */
export function KeepWaitingBadge() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const claim = useServerFn(claimBadge);
  useEffect(() => {
    if (/^\/(badge|auth|onboarding|quests)(\/|$)/.test(path)) return;
    const waiting = anyWaitingPick();
    const wins = waitingWins();
    if ((!waiting && !wins.length) || busy) return;
    busy = true;
    void (async () => {
      if (!(await getAccountUser())) return;
      const { data: profile } = await supabase.rpc("get_my_profile");
      if (!(profile as { onboarded?: boolean } | null)?.onboarded) return;
      if (waiting) {
        const { badge } = await claim({ data: { badge: waiting.badge.id } });
        setWaitingPick(waiting.gift, null);
        const mine = badgeOf(badge);
        if (mine) toast.success(`Your ${mine.name} badge is on your page now.`);
      }
      for (const win of wins) {
        if ((await keepWin(win)) === "kept") toast.success(`${chestOfWin(win).name}: it's on your page now.`);
      }
    })().catch(() => { /* It stays on the device for the next page. */ }).finally(() => { busy = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return null;
}
