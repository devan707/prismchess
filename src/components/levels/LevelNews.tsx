import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { Star } from "@/components/icons";
import { addNews, BUSY, giftComing, noNews, onNews, waitingFor, type RewardNews } from "@/components/rewards/news";
import type { Me } from "@/components/rewards/RewardScreen";
import { supabase } from "@/integrations/supabase/client";
import { badgesOf } from "@/lib/badges";
import { isGuestUser } from "@/lib/guest";
import { DID, toNext, type Did } from "@/lib/levels";
import { checkIn } from "@/lib/levels.functions";
import { openChest } from "@/lib/chest.functions";
import { pauseRewards, reward, rewardShards, smallOnes } from "./reward";

type Screen = ComponentType<{ news: RewardNews; level: number; me: Me | null; onClose: () => void; onSeeBadges: () => void }>;
interface Up { Screen: Screen; news: RewardNews; level: number; me: Me | null }

/** Somebody in the middle of a sentence isn't interrupted. */
const writing = () => { const e = document.activeElement; return (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) && !!e.value.trim(); };
/** Not over a game, a box that's open, or the small ones. */
const free = () => !BUSY.test(window.location.pathname) && !document.hidden && !smallOnes() && !giftComing() && !writing() && !document.querySelector('[role="dialog"], [role="alertdialog"]');

/** Tells a player what they just got: points and shards in a bar, right after what gave them, and
 *  new badges, a new level or a gift on a screen of its own, all in one go. Once when they open the
 *  app, for what came while they were away. */
export function LevelNews() {
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [some, setSome] = useState(false);
  const [up, setUp] = useState<Up | null>(null);
  const me = useRef<string | null>(null);
  /** Their level, from the last look, and how many looks are still on their way. */
  const level = useRef<number | null>(null), looking = useRef(0);

  useEffect(() => {
    let gone = false;
    let queue = Promise.resolve();
    const check = () => setSome(!!me.current && !!waitingFor(me.current));
    const look = async (did?: Did) => {
      const uid = me.current;
      if (!uid || gone) return;
      // A piece from the first lessons, made before they had an account, earns its badge now.
      if (!did) await import("@/lib/keep-first-piece").then((m) => m.keepFirstPiece()).catch(() => {});
      const news = await checkIn({ data: did?.set ? { set: did.set } : {} });
      if (!news || gone || me.current !== uid) return;
      level.current = news.level;
      const badges = badgesOf(news.badges).map((b) => b.id), rose = news.level > news.from_level;
      if (badges.length || rose) addNews({ ...noNews(uid), badges, level: rose ? { from: news.from_level, to: news.level, points: news.points } : null });
      if (did && news.gained > 0) {
        const now = toNext(news.points, news.level), before = toNext(news.points - news.gained, news.from_level);
        reward({ picture: <Star className="h-5 w-5" aria-hidden />, got: `+${news.gained} ${news.gained === 1 ? "point" : "points"}`, why: did.what, progress: now && before ? [rose ? 0 : before.part, now.part] : undefined, ms: 3500 });
      }
      // The chest may have filled up since the last look, and every badge and new level brings some.
      const packs = news.badges.length > 0 || rose || !!did && /^You shared/.test(did.what);
      // Their first finished game may bring one for a friend's link.
      if (!did || packs || /^You finished/.test(did.what)) {
        const chest = await openChest({ data: { known: !packs } }).catch(() => null);
        if (!chest) return;
        // What came for a badge or a level flies into the chest on their screen.
        const big = badges.length > 0 || rose;
        if (big) addNews({ ...noNews(uid), won: chest.won, size: chest.size });
        if (!gone) rewardShards(big ? { ...chest, won: [] } : chest, () => void router.navigate({ to: "/points", search: { show: "shards" } }));
      }
    };
    // One after the other, so two quick things don't both claim the same points. It never gets
    // in the way: whatever isn't told now is told next time.
    const next = (did?: Did) => { looking.current++; queue = queue.then(() => look(did)).catch(() => {}).finally(() => { looking.current--; level.current ??= 1; }); };
    const onDid = (e: Event) => next((e as CustomEvent<Did>).detail);
    window.addEventListener(DID, onDid);
    const off = onNews(check);
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user && !isGuestUser(session.user) ? session.user.id : null;
      // Not inside this call: it holds the sign-in's lock.
      if (user && user !== me.current) { level.current = null; setTimeout(next, 1200); }
      me.current = user;
      check();
    });
    return () => { gone = true; window.removeEventListener(DID, onDid); off(); sub.subscription.unsubscribe(); };
  }, [router]);

  useEffect(() => {
    if (!some || up) return;
    let gone = false, busy = false;
    const may = () => !gone && !looking.current && level.current !== null && free();
    const show = async () => {
      const uid = me.current, news = uid && waitingFor(uid);
      // Another tab may have shown it.
      if (!uid || !news) { setSome(false); return; }
      const [{ RewardScreen, runOf }, { picturesOf, soundsOf }, { getReady }, { data: p }] = await Promise.all([
        import("@/components/rewards/RewardScreen"), import("@/components/rewards/stage"), import("@/components/rewards/how"),
        supabase.from("profiles").select("username, display_name, avatar, avatar_url").eq("id", uid).maybeSingle(),
      ]);
      const run = runOf(news, level.current ?? 1, () => document.createElement("span"), () => 0);
      await getReady(soundsOf(run), picturesOf(run));
      // They may have gone on to a game in the meantime, or won something more.
      if (!may() || me.current !== uid || JSON.stringify(waitingFor(uid)) !== JSON.stringify(news)) return;
      pauseRewards(true);
      setUp({ Screen: RewardScreen, news, level: level.current ?? 1, me: p && { username: p.username, name: p.display_name || p.username, avatar: p.avatar, avatar_url: p.avatar_url } });
    };
    const t = setInterval(() => {
      if (busy || !may()) return;
      busy = true;
      void show().catch(() => {}).finally(() => { busy = false; });
    }, 700);
    return () => { gone = true; clearInterval(t); };
  }, [some, up, path]);

  if (!up) return null;
  const close = () => { setUp(null); setSome(!!me.current && !!waitingFor(me.current)); pauseRewards(false); };
  return <up.Screen news={up.news} level={up.level} me={up.me} onClose={close} onSeeBadges={() => { close(); void router.navigate({ to: "/badges" }); }} />;
}
