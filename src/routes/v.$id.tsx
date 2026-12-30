import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Play, MessagesSquare } from "@/components/icons";
import { BUILTIN_GAMES } from "@/game/library";
import { startOf } from "@/lib/playable";
import { GamePreview } from "@/components/chess/GamePreview";
import { CommentsSection } from "@/components/social/CommentsSection";
import { SocialRow } from "@/components/social/SocialRow";
import { builtinPost } from "@/lib/post";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { shareImagePath, canonical, shareMeta } from "@/lib/share";

export const Route = createFileRoute("/v/$id")({
  head: ({ params }) => {
    const g = BUILTIN_GAMES.find((x) => x.id === params.id);
    if (!g) return { meta: [{ title: "Variant | Prism Chess" }] };
    return {
      links: canonical(`/v/${g.id}`),
      meta: shareMeta({
        title: `${g.name}, a chess variant to play free | Prism Chess`,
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
  const game = useMemo(() => BUILTIN_GAMES.find((g) => g.id === id), [id]);
  const design = useMemo(() => (game ? game.build() : null), [game]);

  if (!game || !design) {
    return (
      <AppShell title="Not found" back="/lobby">
        <EmptyState art="lost" title="No game by that name" line="It may have moved.">
          <Button asChild><Link to="/lobby">See the games</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }

  const post = builtinPost(game);
  return (
    <AppShell title={game.name} back="/lobby" width="cards">
      <div className="space-y-4 beside-board">
        <p className="px-1 text-sm">{game.description}</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="flex-1"><Link {...startOf(`builtin:${game.id}`)}><Play /> Play</Link></Button>
          <InviteButton name={game.name} design={design} size="default" className="flex-1" />
          <InviteButton name={game.name} design={design} lobby size="default" className="flex-1" />
        </div>
        <SocialRow post={post} className="-mx-1 border-y py-0.5"
          onComments={() => document.getElementById("comments")?.scrollIntoView({ block: "start", behavior: "smooth" })} />
        <Card className="the-board p-4"><GamePreview design={design} large /></Card>
        <CommentsSection post={post} />
        <Button asChild variant="ghost" className="w-full"><Link to="/forum"><MessagesSquare /> Talk about it in the forum</Link></Button>
      </div>
    </AppShell>
  );
}
