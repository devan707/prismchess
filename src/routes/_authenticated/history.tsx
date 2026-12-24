import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { ask } from "@/components/ui/ask";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Trash2, Swords, Bot } from "@/components/icons";
import { listGameHistory, deleteSoloGame, type HistoryEntry } from "@/lib/history.functions";
import { END_REASON_LABEL } from "@/game/rules";
import { levelName } from "@/game/chess/levels";
import { shortTimeControl } from "@/lib/time-control";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Past games · Prism Chess" },
      { name: "description", content: "Review your past Prism Chess games against the computer or other players." },
    ],
  }),
  component: HistoryPage,
});

type Filter = "all" | "multiplayer" | "solo";

function HistoryPage() {
  const fetchHistory = useServerFn(listGameHistory);
  const deleteSolo = useServerFn(deleteSoloGame);
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    fetchHistory()
      .then(setEntries)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load history"));
  };
  useEffect(load, [fetchHistory]);

  const filtered = useMemo(() => {
    if (!entries) return [];
    if (filter === "all") return entries;
    return entries.filter((e) => e.source === filter);
  }, [entries, filter]);

  const handleDelete = async ({ id, designName }: HistoryEntry) => {
    if (!(await ask({ title: `Delete this ${designName} game?`, line: "You won't be able to look back at it.", yes: "Delete", danger: true }))) return;
    try {
      await deleteSolo({ data: { id } });
      setEntries((prev) => prev?.filter((e) => !(e.source === "solo" && e.id === id)) ?? null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  return (
    <AppShell title="Past games" back="/more">
      <div className="space-y-4">
        <div role="group" aria-label="Which games" className="grid grid-cols-3 gap-1.5">
          {([["all", "All"], ["multiplayer", "Online"], ["solo", "Computer"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className="pick px-2">{label}</button>
          ))}
        </div>

        {error ? (
          <EmptyState art="offline" title="Couldn't load your games" line="Check your connection, then try again.">
            <Button onClick={load}>Try again</Button>
          </EmptyState>
        ) : !entries ? (
          <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <EmptyState art="games" title="No games here yet" line="Finish a game and you can look back at it here.">
            <Button asChild><Link to="/lobby">Play a game</Link></Button>
          </EmptyState>
        ) : (
          <Card>
            <ul className="divide-y">
              {filtered.map((e) => (
                <li key={`${e.source}:${e.id}`}>
                  <HistoryRow entry={e} onDelete={e.source === "solo" ? () => handleDelete(e) : undefined} />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

const OUTCOME: Record<HistoryEntry["outcome"], string> = { win: "Won", loss: "Lost", draw: "Draw", unfinished: "Playing" };

function HistoryRow({ entry, onDelete }: { entry: HistoryEntry; onDelete?: () => void }) {
  const when = new Date(entry.endedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const reason = entry.outcome !== "unfinished" && entry.resultReason ? END_REASON_LABEL[entry.resultReason] ?? entry.resultReason : null;
  const online = entry.source === "multiplayer";
  const against = online
    ? `${entry.opponentName ?? "Opponent"}${entry.timeControl ? `, ${shortTimeControl(entry.timeControl)}` : ""}`
    : `Computer, ${levelName(entry.difficulty ?? "")}`;
  const Icon = online ? Swords : Bot;
  return (
    <div className="flex items-center">
      <Link
        to={online ? "/multiplayer/$matchId" : "/history/$id"}
        params={(online ? { matchId: entry.id } : { id: entry.id }) as never}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <Icon aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="title-card block truncate">{entry.designName}</span>
          <span className="block truncate text-xs text-muted-foreground">{against}</span>
          <span className="block truncate text-xs text-muted-foreground">{when}{reason ? ` · ${reason}` : ""}</span>
        </span>
        <span className={`shrink-0 text-sm font-semibold ${entry.outcome === "win" ? "text-foreground" : "text-muted-foreground"}`}>{OUTCOME[entry.outcome]}</span>
      </Link>
      {onDelete && (
        <Button variant="ghost" size="icon" aria-label={`Delete ${entry.designName}`} className="mr-1 shrink-0" onClick={onDelete}><Trash2 /></Button>
      )}
    </div>
  );
}
