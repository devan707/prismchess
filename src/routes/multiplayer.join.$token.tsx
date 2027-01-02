import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { longTimeControl } from "@/lib/time-control";
import { Button } from "@/components/ui/button";
import { GamePreview } from "@/components/chess/GamePreview";
import { getChallengePreview, joinMatch } from "@/lib/multiplayer.functions";
import { useGuestsOn } from "@/hooks/useGuestsOn";
import { keepFriend } from "@/lib/friend-link";
import { ensurePlayer, GuestsOffError, isGuestUser } from "@/lib/guest";
import { shareImagePath, shareMeta } from "@/lib/share";
import { supabase } from "@/integrations/supabase/client";
import type { Design } from "@/game/types";

export const Route = createFileRoute("/multiplayer/join/$token")({
  loader: ({ params }) => getChallengePreview({ data: { token: params.token } }),
  head: ({ params, loaderData }) => {
    const m = loaderData?.match;
    const host = loaderData?.host?.display_name ?? loaderData?.host?.username ?? "A friend";
    return {
      meta: [
        ...shareMeta({
          title: m ? `${host} challenged you to ${m.design_name}` : "Invite to play on Prism Chess",
          description: "Tap to play in your browser. It's free.",
          path: `/multiplayer/join/${encodeURIComponent(params.token)}`,
          image: shareImagePath("m", params.token),
          imageAlt: m ? `The starting board of ${m.design_name}` : "Prism Chess",
        }),
        // Private invites stay out of search results.
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: JoinPage,
});

/** Set when someone chose to sign in first, so they join without a second tap. */
const PENDING_KEY = "pendingJoinToken";

type Me = { kind: "loading" } | { kind: "nobody" } | { kind: "guest" } | { kind: "account" };

function JoinPage() {
  const { token } = Route.useParams();
  const { match: m, host, from } = Route.useLoaderData();
  const navigate = useNavigate();
  const join = useServerFn(joinMatch);
  const [me, setMe] = useState<Me>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [guestsOff, setGuestsOff] = useState(false);
  const guestsOn = useGuestsOn();

  const signIn = () => {
    try { sessionStorage.setItem(PENDING_KEY, token); } catch { /* private mode */ }
    navigate({ to: "/auth", search: { redirect: `/multiplayer/join/${encodeURIComponent(token)}` } as never });
  };

  const play = async () => {
    setBusy(true);
    try {
      await ensurePlayer();
      const res = await join({ data: { token } });
      try { sessionStorage.removeItem(PENDING_KEY); } catch { /* private mode */ }
      navigate({ to: "/multiplayer/$matchId", params: { matchId: res.id } });
    } catch (e) {
      if (e instanceof GuestsOffError) setGuestsOff(true);
      else toast.error(e instanceof Error ? e.message : "Couldn't join");
      setBusy(false);
    }
  };

  useEffect(() => {
    keepFriend(from);
    supabase.auth.getUser().then(({ data }) => {
      setMe({ kind: !data.user ? "nobody" : isGuestUser(data.user) ? "guest" : "account" });
      if (!data.user) return;
      // Came back from sign-in, or already sitting in this game: go straight in.
      let pending: string | null = null;
      try { pending = sessionStorage.getItem(PENDING_KEY); } catch { /* private mode */ }
      if (m && ((pending === token && !isGuestUser(data.user)) || m.state !== "open")) {
        join({ data: { token } })
          .then((res) => {
            try { sessionStorage.removeItem(PENDING_KEY); } catch { /* private mode */ }
            navigate({ to: "/multiplayer/$matchId", params: { matchId: res.id }, replace: true });
          })
          .catch(() => { /* not theirs: the page says so */ });
      }
    });
    // Once per link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const hostName = host?.display_name ?? host?.username ?? "A friend";

  if (!m || m.state !== "open") {
    return (
      <Shell>
        <h1 className="title-page">
          {m?.state === "taken" ? "This game already has two players" : "This invite has ended"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {m?.state === "taken"
            ? "Someone else took the seat. You can still try the game yourself."
            : "It was taken back, or nobody joined in time. Ask for a new one, or have a look around."}
        </p>
        <Button asChild className="w-full"><Link to="/">See the games</Link></Button>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="title-page">{hostName} wants to play you</h1>
      <div className="space-y-1">
        <p className="font-semibold">{m.design_name}</p>
        <p className="text-sm text-muted-foreground">
          {longTimeControl(m.time_control)}. You play {m.host_color === "w" ? "black" : "white"}.
        </p>
      </div>
      {!guestsOn || guestsOff || me.kind === "account" ? null : (
        <p className="text-sm">No account needed.</p>
      )}
      {guestsOff ? (
        <>
          <Button onClick={signIn} className="h-12 w-full text-base">Make a free account to play</Button>
          <p className="text-xs text-muted-foreground">It takes a minute, then you go straight to the board.</p>
        </>
      ) : (
        <Button onClick={play} disabled={busy || me.kind === "loading"} className="h-12 w-full text-base">
          {busy ? "Setting up the board…" : "Play now"}
        </Button>
      )}
      {!guestsOff && (me.kind === "nobody" || me.kind === "guest") && (
        <button type="button" onClick={signIn} className="text-sm underline min-h-11 px-2">
          I have an account, sign me in
        </button>
      )}
      <GamePreview design={m.design as unknown as Design} maxBoardPx={300} />
      {me.kind !== "account" && (
        <p className="text-xs text-muted-foreground">
          By playing you agree to the <Link to="/terms" className="underline">Terms</Link> and{" "}
          <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <AppShell width="narrow" prompts={false}>
      <Card className="space-y-4 p-5 text-center">{children}</Card>
    </AppShell>
  );
}
