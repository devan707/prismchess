import { createFileRoute, Link } from "@tanstack/react-router";
import { RealmMap } from "@/components/realm/RealmMap";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { canonical, shareMeta } from "@/lib/share";
import { realmOf } from "@/quests/realms";

export const Route = createFileRoute("/realms/$id")({
  head: ({ params }) => {
    const r = realmOf(params.id);
    if (!r) return { meta: [{ title: "Chess Quests | Prism Chess" }] };
    return {
      links: canonical(`/realms/${r.id}`),
      meta: shareMeta({
        title: `${r.subtitle ? `${r.name}: ${r.subtitle}` : r.name}, a realm of chess quests | Prism Chess`,
        description: `${r.line} Chess Quests, for one player.`,
        path: `/realms/${r.id}`,
        image: r.share,
        imageAlt: `The cover of ${r.name}`,
      }),
    };
  },
  component: RealmPage,
});

/** Open to everyone, like the quests on it. */
function RealmPage() {
  const { id } = Route.useParams();
  const realm = realmOf(id);
  if (realm) return <RealmMap key={realm.id} realm={realm} />;
  return (
    <AppShell title="Not found" back="/lobby">
      <EmptyState art="lost" title="No realm by that name" line="It may have moved.">
        <Button asChild><Link to="/lobby">See the games</Link></Button>
      </EmptyState>
    </AppShell>
  );
}
