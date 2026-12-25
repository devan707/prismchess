import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AppShell } from "@/components/shell/AppShell";
import { PieceById } from "@/components/chess/PieceGlyph";
import type { PieceDef } from "@/game/types";
import { loadSavedGames, deleteSavedGame, type SavedGame } from "@/game/library";
import { listMyPublishedGames, unpublishGame, listMyLikedGames, toggleLike } from "@/lib/social.functions";
import { listMyPieces, listMyLikedPieces, deletePiece, unlikePiece } from "@/lib/piece-builder.functions";
import { getAccountUser } from "@/lib/guest";
import { publishedDesign as designOf } from "@/lib/published-design";
import { Hammer, Play, Crown, Heart, MessageSquare } from "@/components/icons";
import { RowMenu } from "@/components/social/RowMenu";
import { ask } from "@/components/ui/ask";
import { EmptyState } from "@/components/ui/empty-state";
import { Templates } from "@/components/make/Templates";
import { startOf } from "@/lib/playable";
import { mayReplaceWork } from "@/components/designer/mayReplaceWork";
import { openWhereMade, useEditShared } from "@/components/designer/openWhereMade";
import { saveWork, unfinishedWork } from "@/lib/sandbox-work";
import { toast } from "sonner";

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Create · Prism Chess" },
      { name: "description", content: "Your custom games, pieces, drafts, and favorites." },
    ],
  }),
  component: Create,
});

type MyGame = Awaited<ReturnType<typeof listMyPublishedGames>>[number];
type LikedGame = Awaited<ReturnType<typeof listMyLikedGames>>[number];
type MyPiece = Awaited<ReturnType<typeof listMyPieces>>[number];
type LikedPiece = Awaited<ReturnType<typeof listMyLikedPieces>>[number];

function Create() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [drafts, setDrafts] = useState<SavedGame[]>([]);
  const [myGames, setMyGames] = useState<MyGame[]>([]);
  const [myPieces, setMyPieces] = useState<MyPiece[]>([]);
  const [likedGames, setLikedGames] = useState<LikedGame[]>([]);
  const [likedPieces, setLikedPieces] = useState<LikedPiece[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMyGames = useServerFn(listMyPublishedGames);
  const fetchMyPieces = useServerFn(listMyPieces);
  const fetchLikedGames = useServerFn(listMyLikedGames);
  const fetchLikedPieces = useServerFn(listMyLikedPieces);
  const unpublishFn = useServerFn(unpublishGame);
  const deletePieceFn = useServerFn(deletePiece);
  const unlikeGameFn = useServerFn(toggleLike);
  const unlikePieceFn = useServerFn(unlikePiece);

  useEffect(() => { setDrafts(loadSavedGames()); }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const authed = !!(await getAccountUser());
      if (cancelled) return;
      setSignedIn(authed);
      if (!authed) return;
      setLoading(true);
      try {
        const [g, p, lg, lp] = await Promise.all([
          fetchMyGames(),
          fetchMyPieces(),
          fetchLikedGames(),
          fetchLikedPieces(),
        ]);
        if (cancelled) return;
        setMyGames(g);
        setMyPieces(p);
        setLikedGames(lg);
        setLikedPieces(lp);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Couldn't load your creations");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [fetchMyGames, fetchMyPieces, fetchLikedGames, fetchLikedPieces]);

  const playDraft = (g: SavedGame) => navigate(startOf(`saved:${g.id}`));
  const editDraft = async (g: SavedGame) => {
    const made = await openWhereMade(g.id, async () => ({ name: g.name, about: g.description || undefined, design: g.design, guide: g.tutorial, savedId: g.id }));
    if (made === "stay") return;
    if (made) return void navigate({ to: "/make", search: made });
    // Changes to this very game that weren't saved yet are what they want back.
    if (unfinishedWork()?.savedId !== g.id) {
      if (!(await mayReplaceWork())) return;
      saveWork({ name: g.name, description: g.description, design: g.design, guide: g.tutorial, savedId: g.id });
    }
    navigate({ to: "/sandbox", search: { open: "work" } });
  };
  const removeDraft = async (g: SavedGame) => {
    if (!(await ask({ title: `Delete ${g.name}?`, line: "It's only on this device, so this can't be undone.", yes: "Delete", danger: true }))) return;
    deleteSavedGame(g.id);
    setDrafts(loadSavedGames());
  };

  const playShared = (slug: string) => navigate(startOf(`published:${slug}`));

  const editPublished = useEditShared();
  const handleDeleteGame = async (g: MyGame) => {
    if (!(await ask({ title: `Delete ${g.name}?`, line: "Players won't find it in Community any more, and this can't be undone. A copy on this device stays.", yes: "Delete", danger: true }))) return;
    try {
      await unpublishFn({ data: { gameId: g.id } });
      setMyGames((prev) => prev.filter((x) => x.id !== g.id));
      toast.success("Deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  const handleDeletePiece = async (p: MyPiece) => {
    if (!(await ask({ title: `Delete ${p.name}?`, line: "Games that already use it keep their copy. This can't be undone.", yes: "Delete", danger: true }))) return;
    try {
      await deletePieceFn({ data: { pieceId: p.id } });
      setMyPieces((prev) => prev.filter((x) => x.id !== p.id));
      toast.success("Deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  const handleUnlikeGame = async (g: LikedGame) => {
    try {
      await unlikeGameFn({ data: { gameId: g.id } });
      setLikedGames((prev) => prev.filter((x) => x.id !== g.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't unlike");
    }
  };
  const handleUnlikePiece = async (p: LikedPiece) => {
    try {
      await unlikePieceFn({ data: { pieceId: p.id } });
      setLikedPieces((prev) => prev.filter((x) => x.id !== p.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't unlike");
    }
  };

  return (
    <AppShell title="Create">
      <div className="space-y-6">
        <Templates />

        <section className="space-y-3">
          <h2 className="title-section">Or build your own</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/sandbox">
              <Card className="flex h-32 flex-col items-center justify-center gap-1.5 p-3 text-center transition hover:border-foreground/40">
                <Hammer className="h-8 w-8 text-primary" />
                <div className="title-card">Design a game</div>
                <div className="text-xs text-muted-foreground">Board and pieces</div>
              </Card>
            </Link>
            <Link to="/pieces/new">
              <Card className="flex h-32 flex-col items-center justify-center gap-1.5 p-3 text-center transition hover:border-foreground/40">
                <Crown className="h-8 w-8 text-primary" />
                <div className="title-card">Design a piece</div>
                <div className="text-xs text-muted-foreground">How it moves and looks</div>
              </Card>
            </Link>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="title-section">Your games and pieces</h2>
          <Tabs defaultValue="games">
            <TabsList>
              <TabsTrigger value="games">Games</TabsTrigger>
              <TabsTrigger value="pieces">Pieces</TabsTrigger>
              <TabsTrigger value="favorites">Liked</TabsTrigger>
            </TabsList>

            {/* ============ GAMES ============ */}
            <TabsContent value="games" className="space-y-4">
              {/* Drafts (local) */}
              <div className="space-y-2">
                <div className="flex items-end justify-between px-1">
                  <h3 className="title-card">On this device</h3>
                </div>
                {drafts.length === 0 ? (
                  <EmptyState art="games" title="No games yet" line="Start with a template to make your first." />
                ) : (
                  <Card className="divide-y">
                    {drafts.map((g) => (
                      <div key={g.id} className="flex items-center gap-2 p-3">
                        <div className="flex-1 min-w-0">
                          <div className="title-card truncate">{g.name}</div>
                          <div className="text-xs text-muted-foreground">{g.design.rows}×{g.design.cols} · saved {new Date(g.createdAt).toLocaleDateString()}</div>
                        </div>
                        <Button variant="secondary" onClick={() => playDraft(g)}><Play /> Play</Button>
                        <RowMenu name={g.name} onEdit={() => void editDraft(g)} invite={g.design} onDelete={() => void removeDraft(g)} />
                      </div>
                    ))}
                  </Card>
                )}
              </div>

              {/* Published */}
              <div className="space-y-2">
                <div className="flex items-end justify-between px-1">
                  <h3 className="title-card">Shared with everyone</h3>
                </div>
                {signedIn === false ? (
                  <SignInPrompt msg="Sign in to see the games you've shared." />
                ) : loading ? (
                  <Loading />
                ) : myGames.length === 0 ? (
                  <EmptyState title="Nothing shared yet" line="Edit one of your games, then tap Save and Share with everyone." />
                ) : (
                  <Card className="divide-y">
                    {myGames.map((g) => (
                      <div key={g.id} className="flex items-center gap-2 p-3">
                        <div className="flex-1 min-w-0">
                          <Link to="/g/$slug" params={{ slug: g.slug }} className="title-card block truncate hover:underline">{g.name}</Link>
                          <div className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5">
                            <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {g.like_count}</span>
                            <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" /> {g.comment_count}</span>
                            <span>· {new Date(g.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <Button variant="secondary" onClick={() => void playShared(g.slug)}><Play /> Play</Button>
                        <RowMenu
                          name={g.name}
                          page={`/g/${g.slug}`}
                          onEdit={() => void editPublished(g.id)}
                          onDuplicate={() => void navigate({ to: "/sandbox", search: { duplicate: g.id } as never })}
                          invite={() => designOf(g.slug)}
                          share
                          onDelete={() => void handleDeleteGame(g)}
                        />
                      </div>
                    ))}
                  </Card>
                )}
              </div>
            </TabsContent>

            {/* ============ PIECES ============ */}
            <TabsContent value="pieces" className="space-y-2">
              {signedIn === false ? (
                <SignInPrompt msg="Sign in to see the pieces you've made." />
              ) : loading ? (
                <Loading />
              ) : myPieces.length === 0 ? (
                <EmptyState art="pieces" title="No pieces yet" line="Tap Design a piece to make your first." />
              ) : (
                <Card className="divide-y">
                  {myPieces.map((p) => {
                    const def: PieceDef = { ...(p.def as unknown as PieceDef), imageUrl: p.image_url ?? (p.def as unknown as PieceDef).imageUrl };
                    return (
                      <div key={p.id} className="flex items-center gap-3 p-3">
                        <div className="w-10 h-10 rounded bg-piece-tile flex items-center justify-center flex-shrink-0">
                          <PieceById id={def.id} color="w" def={def} className="text-2xl" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link to="/pieces/$slug" params={{ slug: p.slug }} className="title-card block truncate hover:underline">{p.name}</Link>
                          <div className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5">
                            <span>{p.visibility === "public" ? "Shared" : "Only you"}</span>
                            <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {p.like_count}</span>
                          </div>
                        </div>
                        <RowMenu
                          name={p.name}
                          page={`/pieces/${p.slug}`}
                          onEdit={() => void navigate({ to: "/pieces/$slug/edit", params: { slug: p.slug } })}
                          onDuplicate={() => void navigate({ to: "/pieces/new", search: { from: p.slug } })}
                          share={p.visibility === "public"}
                          onDelete={() => void handleDeletePiece(p)}
                        />
                      </div>
                    );
                  })}
                </Card>
              )}
            </TabsContent>

            {/* ============ FAVORITES ============ */}
            <TabsContent value="favorites" className="space-y-4">
              {signedIn === false ? (
                <SignInPrompt msg="Sign in to keep the games and pieces you like." />
              ) : (
                <>
                  <div className="space-y-2">
                    <h3 className="title-card px-1">Liked games</h3>
                    {loading ? (
                      <Loading />
                    ) : likedGames.length === 0 ? (
                      <EmptyState art="nothing" title="No liked games yet" line="Tap the heart on a game to keep it here.">
                        <Button asChild variant="outline"><Link to="/discover">Find games</Link></Button>
                      </EmptyState>
                    ) : (
                      <Card className="divide-y">
                        {likedGames.map((g) => (
                          <div key={g.id} className="flex items-center gap-2 p-3">
                            <div className="flex-1 min-w-0">
                              <Link to="/g/$slug" params={{ slug: g.slug }} className="title-card block truncate hover:underline">{g.name}</Link>
                              <div className="text-xs text-muted-foreground">
                                {g.author ? `by ${g.author.display_name ?? g.author.username}` : ""} · <Heart className="inline h-3 w-3" /> {g.like_count}
                              </div>
                            </div>
                            <Button variant="secondary" onClick={() => void playShared(g.slug)}><Play /> Play</Button>
                            <Button size="icon" variant="ghost" onClick={() => handleUnlikeGame(g)} aria-label={`Unlike ${g.name}`}>
                              <Heart className="fill-current" />
                            </Button>
                          </div>
                        ))}
                      </Card>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="title-card px-1">Liked pieces</h3>
                    {loading ? (
                      <Loading />
                    ) : likedPieces.length === 0 ? (
                      <EmptyState title="No liked pieces yet" line="Tap the heart on a piece to keep it here.">
                        <Button asChild variant="outline"><Link to="/pieces">Find pieces</Link></Button>
                      </EmptyState>
                    ) : (
                      <Card className="divide-y">
                        {likedPieces.map((p) => {
                          const def: PieceDef = { ...(p.def as unknown as PieceDef), imageUrl: p.image_url ?? (p.def as unknown as PieceDef).imageUrl };
                          return (
                            <div key={p.id} className="flex items-center gap-3 p-3">
                              <div className="w-10 h-10 rounded bg-piece-tile flex items-center justify-center flex-shrink-0">
                                <PieceById id={def.id} color="w" def={def} className="text-2xl" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <Link to="/pieces/$slug" params={{ slug: p.slug }} className="title-card block truncate hover:underline">{p.name}</Link>
                                <div className="text-xs text-muted-foreground"><Heart className="inline h-3 w-3" /> {p.like_count}</div>
                              </div>
                              <Button size="icon" variant="ghost" onClick={() => handleUnlikePiece(p)} aria-label={`Unlike ${p.name}`}>
                                <Heart className="fill-current" />
                              </Button>
                            </div>
                          );
                        })}
                      </Card>
                    )}
                  </div>
                </>
              )}
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </AppShell>
  );
}

const Loading = () => <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>;

function SignInPrompt({ msg }: { msg: string }) {
  return (
    <EmptyState title="You're not signed in" line={msg}>
      <Button asChild><Link to="/auth" search={{ redirect: "/create" } as never}>Sign in</Link></Button>
    </EmptyState>
  );
}
