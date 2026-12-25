import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { parseTimeControl } from "@/lib/chess-setup";
import { shortTimeControl } from "@/lib/time-control";
import { Button } from "@/components/ui/button";
import { canPutBack, myTap } from "@/lib/home";
import { listMyMatches } from "@/lib/multiplayer.functions";
import { ChallengeDetails } from "@/components/multiplayer/ChallengeDetails";
import { useOpenChallenges, type Challenge } from "@/components/multiplayer/useOpenChallenges";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ChevronRight, Plus, Clock, Hourglass, Zap } from "@/components/icons";

export const Route = createFileRoute("/_authenticated/multiplayer/")({
  head: () => ({ meta: [{ title: "Online games · Prism Chess" }] }),
  component: LobbyPage,
});

type MyMatch = Awaited<ReturnType<typeof listMyMatches>>[number];

function TimeControlLabel({ tc }: { tc: string }) {
  const minutes = parseTimeControl(tc)?.minutes ?? null;
  const Icon = minutes === null ? Hourglass : minutes <= 3 ? Zap : Clock;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-3 w-3" /> {shortTimeControl(tc)}
    </span>
  );
}

function LobbyPage() {
  const fetchMine = useServerFn(listMyMatches);
  const lobby = useOpenChallenges();
  const { open, refresh: refreshOpen, join, cancel, busy } = lobby;
  const [looking, setLooking] = useState<Challenge | null>(null);
  const [mine, setMine] = useState<MyMatch[]>([]);

  const refreshMine = useCallback(async () => {
    try {
      setMine(await fetchMine({}));
    } catch { /* the next look may work */ }
  }, [fetchMine]);
  const refresh = () => { void refreshOpen(); void refreshMine(); };

  useEffect(() => {
    void refreshMine();
    const t = setInterval(refreshMine, 8000);
    return () => clearInterval(t);
  }, [refreshMine]);

  const readyMine = mine.filter((m) => m.status === "ready_check");
  const down = mine.filter((m) => canPutBack(m));
  const activeMine = [...readyMine, ...mine.filter((m) => m.status === "active" || m.status === "open"), ...down];
  const finishedMine = mine.filter((m) => (m.status === "finished" || m.status === "aborted") && !down.includes(m));

  return (
    <AppShell title="Online games" back="/lobby" actions={<CreateChallengeButton onCreated={refresh} />}>
      <div className="space-y-6">
        {activeMine.length > 0 && (
          <section className="space-y-2">
            <h2 className="title-section">Your games</h2>
            {readyMine.some(myTap) && <p className="px-1 text-sm text-muted-foreground">Someone is waiting to play you. Open the game and tap Ready.</p>}
            {activeMine.map((m) => <MyMatchRow key={m.id} m={m} />)}
          </section>
        )}

        <section className="space-y-2">
          <h2 className="title-section">Open challenges</h2>
          {!open ? (
            <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : open.length === 0 ? (
            <EmptyState art="nothing" title="Nobody is waiting right now" line="Start a game, and the next player here can join you." />
          ) : (
            <Card>
              <ul className="divide-y">
                {open.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="title-card truncate">{c.game}</h3>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{c.mine ? "Your game" : `with ${c.who ?? "a guest"}`}</span>
                        <TimeControlLabel tc={c.time} />
                        <span>{c.mine === (c.color === "b") ? "You play White" : "You play Black"}</span>
                      </div>
                    </div>
                    <Button variant="outline" className="px-3" onClick={() => setLooking(c)} aria-label={`Details of ${c.game}`}>Details</Button>
                    {c.mine ? (
                      <Button variant="ghost" className="px-3" onClick={async () => { await cancel(c); void refreshMine(); }}>Cancel</Button>
                    ) : (
                      <Button disabled={busy !== null} onClick={() => join(c)}>Join</Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </section>

        {finishedMine.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="title-section">Finished</h2>
              <Link to="/history" className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-primary">All <ChevronRight className="h-4 w-4" /></Link>
            </div>
            {finishedMine.slice(0, 5).map((m) => <MyMatchRow key={m.id} m={m} />)}
          </section>
        )}
      </div>
      {looking && <ChallengeDetails challenge={looking} lobby={lobby} onClose={() => setLooking(null)} />}
    </AppShell>
  );
}

function MyMatchRow({ m }: { m: MyMatch }) {
  const opponent = m.i_am === "host" ? m.guest : m.host;
  const myColor = m.i_am === "host" ? m.host_color : (m.host_color === "w" ? "b" : "w");
  const resultLabel =
    m.status === "finished"
      ? m.result === "draw"
        ? "Draw"
        : m.result === myColor
          ? "You won"
          : "You lost"
      : canPutBack(m)
        ? "Put it back up"
      : m.status === "aborted"
        ? "Not played"
      : m.status === "open"
        ? "Waiting"
      : m.status === "ready_check"
        ? (myTap(m) ? "Tap Ready" : "About to start")
        : (m.turn === myColor ? "Your move" : "Their move");
  return (
    <Link
      to="/multiplayer/$matchId"
      params={{ matchId: m.id }}
      className={`prism-panel block rounded-xl border p-3 transition hover:border-foreground/40 ${m.status === "ready_check" && myTap(m) ? "prism-edge" : ""}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="title-card truncate">{m.design_name}</h3>
          <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 mt-0.5">
            <span>vs {opponent?.display_name ?? opponent?.username ?? "nobody yet"}</span>
            <TimeControlLabel tc={m.time_control} />
            <span>You play {myColor === "w" ? "White" : "Black"}</span>
          </div>
        </div>
        <div className="shrink-0 text-right text-sm font-medium">{resultLabel}</div>
      </div>
    </Link>
  );
}

function CreateChallengeButton({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" className="h-11" onClick={() => setOpen(true)}><Plus /> New game</Button>
      <CreateChallengeDialog open={open} onOpenChange={setOpen} onCreated={onCreated} />
    </>
  );
}
