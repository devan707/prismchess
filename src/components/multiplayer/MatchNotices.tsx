import { useRouter, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isGuestUser } from "@/lib/guest";
import { signLiveUpdates } from "@/lib/live-updates";
import { gameOnPage, isFreshNotice, isYourTurnNow, NOTICES_CHANGED, SOUND_OF, type GameRow } from "@/lib/match-notices";
import { listMyNotifications, markLinkRead, type Notification } from "@/lib/notifications.functions";
import { READY_MS } from "@/lib/ready-step";
import { sfx } from "@/lib/sfx";

const SHOWN_FOR = 15_000;
/** They have this long to tap Ready, or someone waits for their answer, so the way there stays in reach. */
const JOINED_FOR = READY_MS;

/** News from a player's online games, wherever they are: someone joined, is ready, backed out
 *  or wrote, and when it's their move. Someone looking at that game sees it on the board, so
 *  there it's only marked as read. */
export function MatchNotices() {
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const list = useServerFn(listMyNotifications);
  const readLink = useServerFn(markLinkRead);
  const here = useRef(path);
  here.current = path;

  /** They're on this game's page, with the page showing. */
  const lookingAt = (link: string) => !document.hidden && here.current.replace(/\/$/, "") === link;

  // Opening a game answers what the bell said about it.
  const me = useRef<string | null>(null);
  const seen = useRef(new Set<string>());
  const read = (link: string) => {
    if (!me.current) return;
    readLink({ data: { link } })
      .then(() => window.dispatchEvent(new Event(NOTICES_CHANGED)))
      .catch(() => {}); // the bell still has it
  };
  useEffect(() => {
    const id = gameOnPage(path);
    if (id) {
      toast.dismiss(`game:${id}`);
      toast.dismiss(`game:${id}:chat`);
      read(`/multiplayer/${id}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    let gone = false;
    let stop: (() => void) | undefined;

    const open = (to: string) => void router.navigate({ to: to as never });
    const tell = (n: Pick<Notification, "id" | "kind" | "title" | "body" | "link" | "metadata">) => {
      if (seen.current.has(n.id)) return;
      seen.current.add(n.id);
      window.dispatchEvent(new Event(NOTICES_CHANGED));
      if (!n.kind.startsWith("match_") || !n.link) return;
      const link = n.link;
      const { match: about, now } = (n.metadata ?? {}) as { match?: string; now?: boolean };
      if (lookingAt(link) || (about && lookingAt(`/multiplayer/${about}`))) return read(link);
      if (document.hidden) {
        seen.current.delete(n.id); // when they come back
        return;
      }
      const game = gameOnPage(link);
      toast(n.title, {
        id: game ? `game:${game}${n.kind === "match_chat" ? ":chat" : ""}` : n.id,
        description: n.body ?? undefined,
        duration: n.kind === "match_joined" || now ? JOINED_FOR : SHOWN_FOR,
        action: { label: n.kind === "match_challenge" ? "See it" : game ? "Open" : "See games", onClick: () => open(link) },
      });
      const sound = SOUND_OF[n.kind];
      if (sound) sfx.play(sound);
    };

    const catchUp = async () => {
      if (document.hidden || !me.current) return;
      const id = gameOnPage(here.current);
      if (id) read(`/multiplayer/${id}`);
      try {
        const { items } = await list({});
        if (gone) return;
        // Oldest first, so the newest ends up on top.
        for (const n of items.filter((n) => isFreshNotice(n)).reverse()) tell(n);
      } catch {
        /* the bell asks again by itself */
      }
    };

    const start = async (uid: string) => {
      if (me.current === uid) return;
      stop?.();
      me.current = uid;
      await signLiveUpdates(supabase);
      if (gone || me.current !== uid) return;
      const onGame = ({ new: row }: { new: unknown }) => {
        const g = row as GameRow;
        const link = `/multiplayer/${g.id}`;
        if (!isYourTurnNow(g, uid) || lookingAt(link) || document.hidden) return;
        toast("Your move", { id: `game:${g.id}`, description: g.design_name, duration: SHOWN_FOR, action: { label: "Open", onClick: () => open(link) } });
      };
      const channel = supabase
        .channel(`notices:${uid}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, ({ new: row }) => tell(row as Notification))
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches", filter: `host_id=eq.${uid}` }, onGame)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches", filter: `guest_id=eq.${uid}` }, onGame)
        .subscribe((state) => { if (state === "SUBSCRIBED") void catchUp(); });
      stop = () => void supabase.removeChannel(channel);
    };
    const end = () => {
      stop?.();
      stop = undefined;
      me.current = null;
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // Guests have their one game and no bell. Not inside this call: it holds the sign-in's lock.
      const user = session?.user;
      setTimeout(() => {
        if (gone) return;
        if (user && !isGuestUser(user)) void start(user.id);
        else end();
      }, 0);
    });
    const onShow = () => void catchUp();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      gone = true;
      end();
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onShow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
