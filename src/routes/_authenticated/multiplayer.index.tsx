import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { parseTimeControl } from "@/lib/chess-setup";
import { shortTimeControl } from "@/lib/time-control";
import { Button } from "@/components/ui/button";
import {
  listOpenChallenges,
  listMyMatches,
  joinMatch,
  cancelChallenge,
} from "@/lib/multiplayer.functions";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ChevronRight, Plus, Clock, Hourglass, Zap } from "@/components/icons";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/multiplayer/")({
  head: () => ({ meta: [{ title: "Online games — Prism Chess" }] }),
  component: LobbyPage,
});

type OpenChallenge = Awaited<ReturnType<typeof listOpenChallenges>>[number];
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
  const navigate = useNavigate();
  const fetchOpen = useServerFn(listOpenChallenges);
  const fetchMine = useServerFn(listMyMatches);
  const accept = useServerFn(joinMatch);
  const cancel = useServerFn(cancelChallenge);

  const [open, setOpen] = useState<OpenChallenge[]>([]);
  const [mine, setMine] = useState<MyMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const [o, m] = await Promise.all([fetchOpen({}), fetchMine({})]);
      setOpen(o);
      setMine(m);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load the games");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAccept = async (id: string) => {
    try {
      await accept({ data: { matchId: id } });
      navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not join");
      refresh();
    }
  };

  const onCancel = async (id: string) => {
    try {
      await cancel({ data: { matchId: id } });
      toast.success("Game canceled");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const readyMine = mine.filter((m) => m.status === "ready_check");
  const activeMine = [...readyMine, ...mine.filter((m) => m.status === "active" || m.status === "open")];
  const finishedMine = mine.filter((m) => m.status === "finished" || m.status === "aborted");

  return (
    <AppShell title="Online games" back="/lobby" actions={<CreateChallengeButton onCreated={refresh} />}>
      <div className="space-y-6">
        {activeMine.length > 0 && (
          <section className="space-y-2">
            <h2 className="title-section">Your games</h2>
            {readyMine.length > 0 && <p className="px-1 text-sm text-muted-foreground">Someone is waiting to play you. Open the game and tap Ready.</p>}
            {activeMine.map((m) => <MyMatchRow key={m.id} m={m} />)}
          </section>
        )}

        <section className="space-y-2">
          <h2 className="title-section">Players looking for a game</h2>
          {loading ? (
            <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : open.length === 0 ? (
            <EmptyState art="nothing" title="Nobody is waiting right now" line="Start a game, and the next player here can join you." />
          ) : (
            <Card>
              <ul className="divide-y">
                {open.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="title-card truncate">{c.design_name}</h3>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{c.is_mine ? "Your game" : `with ${c.host?.display_name ?? c.host?.username ?? "a guest"}`}</span>
                        <TimeControlLabel tc={c.time_control} />
                        <span>{c.is_mine === (c.host_color === "w") ? "You play White" : "You play Black"}</span>
                      </div>
                    </div>
                    {c.is_mine ? (
                      <Button variant="ghost" onClick={() => onCancel(c.id)}>Cancel</Button>
                    ) : (
                      <Button onClick={() => onAccept(c.id)}>Play</Button>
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
      : m.status === "aborted"
        ? "Not played"
      : m.status === "open"
        ? "Waiting"
      : m.status === "ready_check"
        ? "Ready to start"
        : (m.turn === myColor ? "Your move" : "Their move");
  return (
    <Link
      to="/multiplayer/$matchId"
      params={{ matchId: m.id }}
      className={`prism-panel block rounded-xl border p-3 transition hover:border-foreground/40 ${m.status === "ready_check" ? "prism-edge" : ""}`}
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
