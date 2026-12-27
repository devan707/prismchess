import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BackArrow } from "@/components/shell/PageBar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useStillPage } from "@/hooks/useStillPage";
import { keep, myPrivateGames, openPrivateGame } from "@/lib/private-games";

export const Route = createFileRoute("/_authenticated/own/$id")({
  head: () => ({ meta: [{ title: "Your game · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: OwnGame,
});

/** A private game of the signed-in player. Anyone else gets the same answer as for a game
 *  that doesn't exist. */
function OwnGame() {
  const { id } = Route.useParams();
  const [game, setGame] = useState<{ name: string; html: string } | null>(null);
  const [problem, setProblem] = useState<"none" | "failed" | null>(null);
  const [tries, setTries] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  useStillPage(!!game);

  useEffect(() => {
    let alive = true;
    setProblem(null);
    (async () => {
      const mine = (await myPrivateGames()).find((g) => g.id === id);
      if (!mine) return void (alive && setProblem("none"));
      const html = await openPrivateGame(mine);
      if (alive) setGame({ name: mine.name, html });
    })().catch(() => { if (alive) setProblem("failed"); });
    return () => { alive = false; };
  }, [id, tries]);

  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source && e.source === frame.current?.contentWindow) keep(id, (e.data as { kept?: unknown } | null)?.kept);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, [id]);

  return (
    <div className="flex h-dvh flex-col text-foreground">
      {/* The game brings its own name and buttons, so this only leads back. */}
      <header className="shrink-0 border-b border-foreground/10 bg-background pt-[env(safe-area-inset-top)]">
        <div className="flex h-11 items-center pl-1 pr-3">
          <BackArrow to="/lobby" />
          <h1 className="sr-only">{game?.name ?? "Your game"}</h1>
          {game && <p className="text-xs text-muted-foreground">Only you can see this</p>}
        </div>
      </header>
      {game ? (
        <iframe
          ref={frame}
          title={game.name}
          srcDoc={game.html}
          // Its own closed-off corner: it can't reach the account or anything the site keeps.
          sandbox="allow-scripts"
          allow="autoplay"
          className="block w-full min-h-0 flex-1 border-0 bg-black"
        />
      ) : problem === "none" ? (
        <EmptyState art="lost" title="This game isn't here" line="The link may be old." />
      ) : problem === "failed" ? (
        <EmptyState art="offline" title="The game didn't load" line="Check your connection and try again.">
          <Button onClick={() => setTries((n) => n + 1)}>Try again</Button>
        </EmptyState>
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">Loading your game…</p>
      )}
    </div>
  );
}
