import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/share";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { AppShell } from "@/components/shell/AppShell";
import { CommunityTabs } from "@/components/community/CommunityTabs";
import { Feed } from "@/components/community/Feed";
import { GameCard, type SharedGame } from "@/components/social/GameCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminDeletePublishedGame, adminSetPublishedGameFlags } from "@/lib/admin.functions";
import { PieceCard } from "@/components/social/PieceCard";
import { readFeed } from "@/lib/feed.functions";
import { listByMaker, listDiscoveryGames } from "@/lib/social.functions";
import { useViewer } from "@/lib/social-store";

export const Route = createFileRoute("/discover")({
  head: () => ({
    links: canonical("/discover"),
    meta: [
      { title: "Community · Prism Chess" },
      { name: "description", content: "Games and pieces made by players, and the forum where they talk." },
    ],
  }),
  // ?by=<name>: everything one maker shared, for someone who can't open player pages.
  // ?show=games: only the games, by newest and most liked.
  validateSearch: (search: Record<string, unknown>): { by?: string; show?: "games" } =>
    typeof search.by === "string" && search.by ? { by: search.by.slice(0, 40) } : search.show === "games" ? { show: "games" } : {},
  loaderDeps: ({ search }) => ({ feed: !search.by && !search.show }),
  // As in the forum: the first page someone opens comes with its posts.
  loader: async ({ deps }) => (import.meta.env.SSR && deps.feed ? await readFeed({ data: {} }).catch(() => null) : null),
  component: Community,
});

function Community() {
  const { by, show } = Route.useSearch();
  const first = Route.useLoaderData();
  if (by) return <ByMaker by={by} />;
  if (show) return <Discover />;
  return (
    <AppShell title="Community" width="cards" intro="What players make, play and talk about.">
      <CommunityTabs at="feed" />
      <Feed first={first} />
    </AppShell>
  );
}

/** What one player shared, games and pieces, with or without an account. */
function ByMaker({ by }: { by: string }) {
  const visitor = useViewer() === "visitor";
  const [made, setMade] = useState<Awaited<ReturnType<typeof listByMaker>> | "failed">();
  useEffect(() => {
    let alive = true;
    setMade(undefined);
    listByMaker({ data: { username: by } }).then((m) => { if (alive) setMade(m); }).catch(() => { if (alive) setMade("failed"); });
    return () => { alive = false; };
  }, [by]);
  const got = made && made !== "failed" ? made : null;
  const name = got ? (got.maker.display_name ?? got.maker.username) : "Player";
  return (
    <AppShell title={name} back="/discover" width="cards" intro={got ? "Everything they shared with everyone." : undefined}>
      {made === undefined ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : !got ? (
        <EmptyState art={made === "failed" ? "offline" : "lost"} title={made === "failed" ? "Couldn't load this" : "No player by that name"} line={made === "failed" ? "Check your connection, then try again." : "They may have changed their name."}>
          <Button asChild><Link to="/discover" search={{ show: "games" }}>See all games</Link></Button>
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {got.games.length + got.pieces.length === 0 && <EmptyState art="games" title="Nothing shared yet" line="Games and pieces they share will show up here." />}
          {got.games.length > 0 && (
            <section className="space-y-2">
              <h2 className="title-section">Games</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{got.games.map((g) => <GameCard key={g.id} game={g} />)}</div>
            </section>
          )}
          {got.pieces.length > 0 && (
            <section className="space-y-2">
              <h2 className="title-section">Pieces</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{got.pieces.map((p) => <PieceCard key={p.id} piece={p} />)}</ul>
            </section>
          )}
          {visitor ? (
            <p className="px-1 text-sm text-muted-foreground">
              <Link to="/auth" search={{ redirect: `/u/${got.maker.username}` } as never} className="font-medium text-foreground underline">Sign in</Link> to see their own page too.
            </p>
          ) : (
            <Button asChild variant="outline"><Link to="/u/$username" params={{ username: got.maker.username }}>Open their page</Link></Button>
          )}
        </div>
      )}
    </AppShell>
  );
}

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
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{games.map((g) => <GameCard key={g.id} game={g} staff={staff(g)} />)}</div>
  );

  return (
    <AppShell title="Community" width="cards" intro="Games and pieces made by players, and the forum.">
      <CommunityTabs at="games" />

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
