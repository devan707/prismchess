import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getAccountUser } from "@/lib/guest";
import { cancelChallenge, joinMatch, listOpenChallenges, peekOpenChallenges } from "@/lib/multiplayer.functions";

/** One game in the public lobby. */
export interface Challenge {
  id: string;
  game: string;
  time: string;
  /** The color whoever joins gets. */
  color: "w" | "b";
  who: string | null;
  mine: boolean;
  /** Which game it is, when it still is one of ours or a shared one. */
  picture: { builtin: string | null; cover: string | null };
}

/** Sits down at someone's open game, or sends a visitor to sign in first. */
export function useJoin() {
  const navigate = useNavigate();
  const accept = useServerFn(joinMatch);
  const [busy, setBusy] = useState<string | null>(null);
  /** True when there's nothing more to do here. */
  const join = async (id: string): Promise<boolean> => {
    if (!(await getAccountUser())) {
      toast.message("Joining a game needs a free account.");
      navigate({ to: "/auth", search: { redirect: window.location.pathname + window.location.search } as never });
      return true;
    }
    setBusy(id);
    try {
      await accept({ data: { matchId: id } });
      navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't join that game.");
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { join, busy };
}

const PLAYER_EVERY = 8_000;
const VISITOR_EVERY = 30_000;

/** The public lobby, kept up to date while the page is showing. Null while it loads. With `live`
 *  off it only looks when the page comes into view, for a page that people leave open. */
export function useOpenChallenges(live = true) {
  const list = useServerFn(listOpenChallenges);
  const peek = useServerFn(peekOpenChallenges);
  const cancelGame = useServerFn(cancelChallenge);
  const [open, setOpen] = useState<Challenge[] | null>(null);
  const [player, setPlayer] = useState<boolean | null>(null);
  const { join: sitDown, busy } = useJoin();

  useEffect(() => {
    let alive = true;
    getAccountUser().then((u) => alive && setPlayer(!!u)).catch(() => alive && setPlayer(false));
    return () => { alive = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (player === null) return;
    try {
      const rows: Challenge[] = player
        ? (await list()).map((r) => ({
            id: r.id, game: r.design_name, time: r.time_control, mine: r.is_mine, picture: r.picture,
            who: r.host?.display_name || r.host?.username || null, color: r.host_color === "w" ? "b" : "w",
          }))
        : (await peek()).map((r) => ({
            id: r.id, game: r.design_name, time: r.time_control, mine: false, picture: r.picture, who: null, color: r.host_color === "w" ? "b" : "w",
          }));
      setOpen(rows);
    } catch {
      setOpen((o) => o ?? []); // keep what's showing until the next try
    }
  }, [player, list, peek]);

  useEffect(() => {
    if (player === null) return;
    const look = () => { if (!document.hidden) void refresh(); };
    look();
    const t = live ? setInterval(look, player ? PLAYER_EVERY : VISITOR_EVERY) : undefined;
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, [player, refresh, live]);

  /** True when they're on their way to the board, or to sign in. */
  const join = async (c: Challenge): Promise<boolean> => {
    const done = await sitDown(c.id);
    if (!done) await refresh();
    return done;
  };
  const cancel = async (c: Challenge) => {
    try {
      await cancelGame({ data: { matchId: c.id } });
      toast.success("Game canceled");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel it. Try again.");
    }
    await refresh();
  };
  return { open, refresh, join, cancel, busy };
}
