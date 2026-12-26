import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { QuestPlay } from "@/components/play/QuestPlay";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { questOf } from "@/quests/quests";
import { shareMeta } from "@/lib/share";

export const Route = createFileRoute("/quests/$id")({
  head: ({ params }) => {
    const q = questOf(params.id);
    if (!q) return { meta: [{ title: "Chess Quests | Prism Chess" }] };
    return {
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

/** Open to everyone. An account is only needed to keep a chest. */
function QuestPage() {
  const { id } = Route.useParams();
  const quest = questOf(id);
  if (quest) return <QuestPlay key={quest.id} quest={quest} />;
  return (
    <AppShell title="Not found" back="/lobby">
      <EmptyState art="lost" title="No quest by that name" line="It may have moved.">
        <Button asChild><Link to="/lobby">See the games</Link></Button>
      </EmptyState>
    </AppShell>
  );
}
