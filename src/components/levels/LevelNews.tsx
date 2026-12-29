import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Star } from "@/components/icons";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { supabase } from "@/integrations/supabase/client";
import { badgesOf } from "@/lib/badges";
import { isGuestUser } from "@/lib/guest";
import { DID, type Did } from "@/lib/levels";
import { checkIn } from "@/lib/levels.functions";
import { openChest } from "@/lib/chest.functions";
import { bringsShards } from "@/lib/shards";
import { reward, rewardShards } from "./reward";
import { LevelUp, type Reached } from "./LevelUp";

const POINT = <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary"><Star className="h-5 w-5" aria-hidden /></span>;

/** Where a new level waits: nobody wants a screen over their game, or over making an account. */
const BUSY = /^\/(play|own|quests|sandbox|auth|onboarding|badge|reset-password|multiplayer\/.+)(\/|$)/;

/** Tells a player what they just got: points right after what gave them, a new badge, and a new
 *  level on a screen of its own. Once when they open the app, for what came while they were away. */
export function LevelNews() {
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [waiting, setWaiting] = useState<Reached | null>(null);
  const [shown, setShown] = useState(false);
  const me = useRef<string | null>(null);

  useEffect(() => {
    let gone = false;
    let queue = Promise.resolve();
    const look = async (did?: Did) => {
      const uid = me.current;
      if (!uid || gone) return;
      // A piece from the first lessons, made before they had an account, earns its badge now.
      if (!did) await import("@/lib/keep-first-piece").then((m) => m.keepFirstPiece()).catch(() => {});
      const news = await checkIn({ data: did?.set ? { set: did.set } : {} });
      if (!news || gone || me.current !== uid) return;
      if (did && news.gained > 0) reward({ picture: POINT, got: `+${news.gained} ${news.gained === 1 ? "point" : "points"}`, why: did.what, ms: 3500 });
      const badges = badgesOf(news.badges);
      if (badges.length) reward({
        picture: <BadgePicture badge={badges[0]} className="h-11 w-11" />,
        got: badges.length > 1 ? `${badges.length} new badges` : badges[0].name, why: badges.length > 1 ? badges.map((b) => b.name).join(", ") : "New badge",
        onSee: () => void router.navigate({ to: "/badges" }), ms: 6000,
      });
      // The chest fills up on the first look of a day, and some badges bring a pack.
      const packs = news.badges.some(bringsShards) || !!did && /^You shared/.test(did.what);
      // Their first finished game may bring one for a friend's link.
      if (!did || packs || /^You finished/.test(did.what)) {
        const chest = await openChest({ data: { known: !packs } }).catch(() => null);
        if (chest && !gone) rewardShards(chest, () => void router.navigate({ to: "/points", search: { show: "shards" } }));
      }
      if (news.level > news.from_level) {
        const { data } = await supabase.from("profiles").select("username, display_name, avatar, avatar_url").eq("id", uid).maybeSingle();
        if (gone) return;
        setWaiting((w) => ({
          from: w?.from ?? news.from_level, level: news.level, points: news.points,
          me: data && { name: data.display_name || data.username, avatar: data.avatar, avatar_url: data.avatar_url },
        }));
      }
    };
    // One after the other, so two quick things don't both claim the same points. It never gets
    // in the way: whatever isn't told now is told next time.
    const next = (did?: Did) => { queue = queue.then(() => look(did)).catch(() => {}); };
    const onDid = (e: Event) => next((e as CustomEvent<Did>).detail);
    window.addEventListener(DID, onDid);
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user && !isGuestUser(session.user) ? session.user.id : null;
      // Not inside this call: it holds the sign-in's lock.
      if (user && user !== me.current) setTimeout(next, 1200);
      me.current = user;
    });
    return () => { gone = true; window.removeEventListener(DID, onDid); sub.subscription.unsubscribe(); };
  }, [router]);

  // Not over a game, and not over a box that's open.
  useEffect(() => {
    if (!waiting || shown) return;
    const t = setInterval(() => {
      if (!BUSY.test(path) && !document.hidden && !document.querySelector('[role="dialog"], [role="alertdialog"]')) setShown(true);
    }, 700);
    return () => clearInterval(t);
  }, [waiting, shown, path]);

  return waiting && shown ? <LevelUp reached={waiting} onClose={() => { setShown(false); setWaiting(null); }} /> : null;
}
