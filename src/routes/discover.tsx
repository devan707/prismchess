import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { GameCard, type SharedGame } from "@/components/social/GameCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminDeletePublishedGame, adminSetPublishedGameFlags } from "@/lib/admin.functions";
import { listDiscoveryGames } from "@/lib/social.functions";

export const Route = createFileRoute("/discover")({
  head: () => ({
    meta: [
      { title: "Community · Prism Chess" },
      { name: "description", content: "Games and pieces made by players, and the forum where they talk." },
    ],
  }),
  component: Discover,
});

function Discover() {
  type DiscoveryRes = Awaited<ReturnType<typeof listDiscoveryGames>>;
  const [discovery, setDiscovery] = useState<DiscoveryRes | null>(null);
  const [failed, setFailed] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const { isModOrAdmin } = useIsAdmin();
  const setFlags = useServerFn(adminSetPublishedGameFlags);
  const del = useServerFn(adminDeletePublishedGame);
  const reload = () => listDiscoveryGames()
    .then((d) => { setDiscovery(d); setFailed(false); })
    .catch(() => setFailed(true));
  useEffect(() => { void reload(); }, []);

  const staff = (g: SharedGame) => (
    <AdminMenu
      show={isModOrAdmin}
      actions={[
        { label: "Hide from feeds", onClick: async () => { await setFlags({ data: { gameId: g.id, isHidden: true } }); reload(); } },
        { label: "Feature", onClick: async () => { await setFlags({ data: { gameId: g.id, isFeatured: true } }); reload(); } },
        { label: "Delete permanently", destructive: true, confirm: `Delete "${g.name}"? This can't be undone.`, onClick: async () => { await del({ data: { gameId: g.id } }); reload(); } },
      ]}
    />
  );
  const grid = (games: SharedGame[]) => (
    <div className="grid gap-3 sm:grid-cols-2">{games.map((g) => <GameCard key={g.id} game={g} staff={staff(g)} />)}</div>
  );

  return (
    <AppShell title="Community" intro="Games and pieces made by players, and the forum.">
      <nav aria-label="Community" className="mb-6 grid grid-cols-3 gap-1.5">
        <span aria-current="page" className="pick px-2">Games</span>
        <Link to="/pieces" className="pick px-2">Pieces</Link>
        <Link to="/forum" className="pick px-2">Forum</Link>
      </nav>

      {failed ? (
        <EmptyState art="offline" title="Couldn't load the games" line="Check your connection, then try again.">
          <Button onClick={reload}>Try again</Button>
        </EmptyState>
      ) : !discovery ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="title-section">New</h2>
            {discovery.newest.length === 0 ? (
              <EmptyState art="games" title="No shared games yet" line="Make one, and players will find it here.">
                <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>
              </EmptyState>
            ) : grid(discovery.newest)}
          </section>
          {discovery.popular.length > 0 && (
            <section className="space-y-2">
              <h2 className="title-section">Popular</h2>
              {grid(discovery.popular)}
            </section>
          )}
          {discovery.archive.length > 0 && (
            <section className="space-y-2">
              <h2 className="title-section">Older</h2>
              {showArchive ? grid(discovery.archive) : (
                <Button variant="outline" className="w-full" onClick={() => setShowArchive(true)}>
                  Show {discovery.archive.length} older {discovery.archive.length === 1 ? "game" : "games"}
                </Button>
              )}
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
