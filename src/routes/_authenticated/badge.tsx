import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { supabase } from "@/integrations/supabase/client";
import { anyWaitingPick, badgeOf, setWaitingPick, type Badge } from "@/lib/badges";
import { claimBadge } from "@/lib/badges.functions";

export const Route = createFileRoute("/_authenticated/badge")({
  head: () => ({ meta: [{ title: "Your badge · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: BadgePage,
});

/** Where someone lands after signing in to keep a badge. By now they have an account with a
 *  name, so the pick waiting on this device becomes theirs. With nothing waiting it goes on
 *  to their own page. */
function BadgePage() {
  const navigate = useNavigate();
  const claim = useServerFn(claimBadge);
  const [name, setName] = useState<string | null>(null);
  const [kept, setKept] = useState<{ badge: Badge; before: boolean } | null>(null);
  const [problem, setProblem] = useState<"over" | "failed" | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      setProblem(null);
      const { data: profile } = await supabase.rpc("get_my_profile");
      const username = (profile as { username?: string } | null)?.username;
      if (!alive || !username) return;
      setName(username);
      const waiting = anyWaitingPick();
      if (!waiting) return void navigate({ to: "/u/$username", params: { username }, replace: true });
      const { badge } = await claim({ data: { badge: waiting.badge.id } });
      setWaitingPick(waiting.gift, null);
      if (!alive) return;
      const mine = badgeOf(badge);
      if (mine) setKept({ badge: mine, before: mine.id !== waiting.badge.id });
      else setProblem("over");
    })().catch(() => { if (alive) setProblem("failed"); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);

  const myPage = name && (
    <Button asChild><Link to="/u/$username" params={{ username: name }}>See my page</Link></Button>
  );
  return (
    <AppShell title="Your badge" back="/" width="narrow">
      {problem === "failed" ? (
        <EmptyState art="offline" title="That didn't save" line="Your pick is still on this device.">
          <Button onClick={() => setTries((n) => n + 1)}>Try again</Button>
        </EmptyState>
      ) : problem === "over" ? (
        <EmptyState art="lost" title="This present is over" line="The badge isn't being given out any more.">{myPage}</EmptyState>
      ) : kept ? (
        <div role="status" className="py-8 text-center">
          <BadgePicture badge={kept.badge} className="mx-auto h-32 w-32" />
          <h2 className="mt-4 font-display text-2xl font-bold first-letter:uppercase">{kept.badge.called} is yours</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {kept.before ? "You picked this one before, so it stays." : "It shows on your page and by your name in the forum."}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            {myPage}
            <Button asChild variant="outline"><Link to="/lobby">Play again</Link></Button>
          </div>
        </div>
      ) : (
        <p role="status" className="py-24 text-center text-sm text-muted-foreground">Keeping your badge…</p>
      )}
    </AppShell>
  );
}
