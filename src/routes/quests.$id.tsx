import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { QuestPlay } from "@/components/play/QuestPlay";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useQuestProgress } from "@/quests/progress";
import { questOf, type Quest } from "@/quests/quests";
import { closedBy } from "@/quests/realms";
import { canonical, shareMeta } from "@/lib/share";

export const Route = createFileRoute("/quests/$id")({
  head: ({ params }) => {
    const q = questOf(params.id);
    if (!q) return { meta: [{ title: "Chess Quests | Prism Chess" }] };
    return {
      links: canonical(`/quests/${q.id}`),
      meta: shareMeta({
        title: `${q.name}, a chess quest | Prism Chess`,
        description: `${q.line} Chess Quests, for one player.`,
        path: `/quests/${q.id}`,
        image: q.share,
        imageAlt: `The cover of ${q.name}`,
      }),
    };
  },
  component: QuestPage,
});

/** An account is only needed to keep a chest. A quest later in a realm's story opens once the one before is won. */
function QuestPage() {
  const { id } = Route.useParams();
  const quest = questOf(id);
  if (quest) return closedBy(quest.id, []) ? <InOrder key={quest.id} quest={quest} /> : <QuestPlay key={quest.id} quest={quest} />;
  return (
    <AppShell title="Not found" back="/lobby">
      <EmptyState art="lost" title="No quest by that name" line="It may have moved.">
        <Button asChild><Link to="/lobby">See the games</Link></Button>
      </EmptyState>
    </AppShell>
  );
}

/** A quest that opens in its turn. Someone with a link to it hears what to win first. */
function InOrder({ quest }: { quest: Quest }) {
  const progress = useQuestProgress();
  const won = Object.keys(progress?.won ?? {}).filter((id) => progress!.won[id].length);
  const closed = closedBy(quest.id, won, progress?.begun);
  if (progress && !closed) return <QuestPlay quest={quest} />;
  return (
    <AppShell title={quest.name} back="/lobby">
      {progress?.sure && closed ? (
        <EmptyState title={`Win ${closed.first.name} first`} line={`${quest.name} comes later in ${closed.realm.name}. A win on any level opens it.`}>
          <Button asChild><Link to="/quests/$id" params={{ id: closed.first.id }}>Play {closed.first.name}</Link></Button>
          <Button asChild variant="outline"><Link to="/realms/$id" params={{ id: closed.realm.id }}>See the map</Link></Button>
        </EmptyState>
      ) : <p role="status" className="py-16 text-center text-sm text-muted-foreground">Opening {quest.name}…</p>}
    </AppShell>
  );
}
