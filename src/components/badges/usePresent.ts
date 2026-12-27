import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAccountUser } from "@/lib/guest";
import { giftFor, type Badge, type Gift } from "@/lib/badges";
import type { Design } from "@/game/types";

export interface Present {
  gift: Gift;
  /** Ready to keep a badge: signed in, with a name chosen. */
  ready: boolean;
  /** Has an account but hasn't finished setting it up. */
  halfway: boolean;
  /** The badge they just kept, once they have. */
  kept?: { badge: Badge; before: boolean };
}

async function look(gift: Gift): Promise<Present | null> {
  const user = await getAccountUser();
  if (!user) return { gift, ready: false, halfway: false };
  const { data: profile } = await supabase.rpc("get_my_profile");
  if ((profile as { onboarded?: boolean } | null)?.onboarded === false) return { gift, ready: false, halfway: true };
  // One each. Someone who has theirs, or can't be looked up, is shown nothing.
  const { data, error } = await supabase.from("player_badges").select("badge").eq("user_id", user.id).eq("gift", gift.id);
  return error || data.length ? null : { gift, ready: true, halfway: false };
}

/** The present a finished game brings, or null, and what to call once a badge is kept.
 *  `finished` says it was really played to an end. */
export function usePresent(design: Design, finished: boolean): [Present | null, (kept: Present["kept"]) => void] {
  const [present, setPresent] = useState<Present | null>(null);
  // The present itself, not the board: an online game's board can arrive again.
  const gift = finished ? giftFor(design) : null;
  useEffect(() => {
    setPresent(null);
    if (!gift) return;
    let alive = true;
    look(gift).then((p) => { if (alive) setPresent(p); }).catch(() => {});
    return () => { alive = false; };
  }, [gift]);
  return [present, (kept) => setPresent((p) => p && { ...p, kept })];
}
