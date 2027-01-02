import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GameCover } from "@/components/GameCover";
import { ChevronRight } from "@/components/icons";
import { SetupScreen } from "@/components/play/SetupScreen";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { findPlayable, STANDARD_GAME, type PlayableGame } from "@/lib/playable";
import { forgetGame } from "@/lib/recent-games";

export const Route = createFileRoute("/start")({
  head: () => ({ meta: [{ title: "Start a game · Prism Chess" }, { name: "description", content: "Play a chess variant with the computer, a friend, or its maker on Prism Chess." }, { property: "og:title", content: "Start a game · Prism Chess" }, { property: "og:description", content: "Play a chess variant with the computer, a friend, or its maker on Prism Chess." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  validateSearch: (search: Record<string, unknown>) => ({ game: typeof search.game === "string" ? search.game : "" }),
  component: StartPage,
});

/** The choices for one game: who, how strong, how fast and which color. */
function StartPage() {
  const { game: id } = Route.useSearch();
  const [game, setGame] = useState<PlayableGame | null>(null);
  const [problem, setProblem] = useState<"gone" | "offline" | null>(null);

  useEffect(() => {
    let alive = true;
    setGame(null);
    setProblem(null);
    if (id === STANDARD_GAME) return;
    findPlayable(id)
      .then((g) => {
        if (!alive) return;
        if (g) return setGame(g);
        forgetGame(id);
        setProblem("gone");
      })
      .catch(() => { if (alive) setProblem("offline"); });
    return () => { alive = false; };
  }, [id]);

  if (id === STANDARD_GAME) return <Navigate to="/chess" replace />;
  return (
    <AppShell title="Start a game" back="/lobby" width="cards">
      {game ? (
        <>
          <Head game={game} />
          <SetupScreen key={game.id} game={game} />
        </>
      ) : problem === "gone" ? (
        <EmptyState art="lost" title="This game isn't here" line="It may have been deleted, or made on another device.">
          <Button asChild><Link to="/lobby">Pick a game</Link></Button>
        </EmptyState>
      ) : problem === "offline" ? (
        <EmptyState art="offline" title="Couldn't load this game" line="Check your connection and try again.">
          <Button asChild><Link to="/lobby">Pick a game</Link></Button>
        </EmptyState>
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">Loading…</p>
      )}
    </AppShell>
  );
}

function Head({ game }: { game: PlayableGame }) {
  return (
    <div className="mb-5 space-y-2 lg:mb-6 lg:flex lg:items-center lg:gap-5 lg:space-y-0">
      <GameCover
        as="h2" name={game.name} id={game.id} src={game.cover} className="aspect-[5/2] w-full rounded-xl border lg:w-96 lg:shrink-0"
        corner={`${game.design.rows}×${game.design.cols}`}
      />
      <div className="px-1 text-sm text-muted-foreground lg:max-w-2xl lg:text-base">
        {game.by && <p>by {game.by}</p>}
        {game.description && <p className="line-clamp-3">{game.description}</p>}
        {game.page && (
          <Link to={game.page as never} className="inline-flex min-h-11 items-center gap-0.5 font-medium text-primary">
            About this game <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
