import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Play, MessagesSquare } from "@/components/icons";
import { BUILTIN_GAMES, tutorialForBuiltin } from "@/game/library";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { GamePreview } from "@/components/chess/GamePreview";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { shareImagePath, shareMeta } from "@/lib/share";

export const Route = createFileRoute("/v/$id")({
  head: ({ params }) => {
    const g = BUILTIN_GAMES.find((x) => x.id === params.id);
    if (!g) return { meta: [{ title: "Variant | Prism Chess" }] };
    return {
      meta: shareMeta({
        title: `${g.name} | Prism Chess`,
        description: g.description,
        path: `/v/${g.id}`,
        image: shareImagePath("v", g.id),
        imageAlt: `The starting board of ${g.name}`,
      }),
    };
  },
  component: VariantPage,
});

function VariantPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const game = useMemo(() => BUILTIN_GAMES.find((g) => g.id === id), [id]);
  const design = useMemo(() => (game ? game.build() : null), [game]);

  if (!game || !design) {
    return (
      <AppShell title="Not found" back="/variants">
        <EmptyState art="lost" title="No game by that name" line="It may have moved.">
          <Button asChild><Link to="/variants">See the games</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }

  const handlePlay = () => {
    saveDesign(design);
    saveCurrentMeta({
      id: `builtin:${game.id}`,
      name: game.name,
      description: game.description,
      tutorial: tutorialForBuiltin(game),
    });
    navigate({ to: "/play" });
  };

  return (
    <AppShell title={game.name} back="/variants">
      <div className="space-y-4">
        <p className="px-1 text-sm">{game.description}</p>
        <div className="flex flex-wrap gap-2">
          <Button className="flex-1" onClick={handlePlay}><Play /> Play</Button>
          <InviteButton name={game.name} design={design} size="default" className="flex-1" />
          <InviteButton name={game.name} design={design} lobby size="default" className="flex-1" />
          <ShareGameButton path={`/v/${game.id}`} name={game.name} size="default" />
        </div>
        <Card className="p-4"><GamePreview design={design} /></Card>
        <Button asChild variant="ghost" className="w-full"><Link to="/forum"><MessagesSquare /> Talk about it in the community</Link></Button>
      </div>
    </AppShell>
  );
}
