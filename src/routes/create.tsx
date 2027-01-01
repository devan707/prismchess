import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AppShell } from "@/components/shell/AppShell";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { PieceDef } from "@/game/types";
import { loadSavedGames, deleteSavedGame, type SavedGame } from "@/game/library";
import { listMyPublishedGames, unpublishGame } from "@/lib/social.functions";
import { IDEA_LINE } from "@/lib/slogan";
import { listMyPieces, deletePiece } from "@/lib/piece-builder.functions";
import { getAccountUser } from "@/lib/guest";
import { publishedDesign as designOf } from "@/lib/published-design";
import { ChevronRight, ImagePlus, Lock, Play, Users } from "@/components/icons";
import { RowMenu } from "@/components/social/RowMenu";
import { LikedList } from "@/components/social/LikedList";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { gamePost, piecePost } from "@/lib/post";
import { savedAsMine } from "@/lib/share-ask";
import { openShareMine, useSocial } from "@/lib/social-store";
import { ask } from "@/components/ui/ask";
import { EmptyState } from "@/components/ui/empty-state";
import { MakeGame } from "@/components/make/GameWizard";
import { TopMakers } from "@/components/leaders/TopMakers";
import { NewBoards } from "@/components/make/NewBoards";
import { CreateChest } from "@/components/pieces/maker/CreateChest";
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
  // ?share=<saved game>: back from signing in to share it.
  validateSearch: (s: Record<string, unknown>): { share?: string } => (typeof s.share === "string" ? { share: s.share } : {}),
  component: Create,
});

type MyGame = Awaited<ReturnType<typeof listMyPublishedGames>>[number];
type MyPiece = Awaited<ReturnType<typeof listMyPieces>>[number];
/** What players did with one of yours, under its line in the list. */
const LIST_ROW = "justify-start gap-2";

function Create() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [drafts, setDrafts] = useState<SavedGame[]>([]);
  const [myGames, setMyGames] = useState<MyGame[]>([]);
  const [myPieces, setMyPieces] = useState<MyPiece[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMyGames = useServerFn(listMyPublishedGames);
  const fetchMyPieces = useServerFn(listMyPieces);
  const unpublishFn = useServerFn(unpublishGame);
  const deletePieceFn = useServerFn(deletePiece);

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
        const [g, p] = await Promise.all([
          fetchMyGames(),
          fetchMyPieces(),
        ]);
        if (cancelled) return;
        setMyGames(g);
        setMyPieces(p);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Couldn't load your creations");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [fetchMyGames, fetchMyPieces]);

  const { share } = Route.useSearch();
  useEffect(() => {
    if (!share || signedIn === null) return;
    const g = loadSavedGames().find((x) => x.id === share);
    void navigate({ to: "/create", search: {}, replace: true });
    if (g && signedIn) openShareMine(savedAsMine(g));
  }, [share, signedIn, navigate]);
  // Sharing one from here puts it in the other list.
  const { mine: sharingMine } = useSocial();
  const wasSharing = useRef(false);
  useEffect(() => {
    if (wasSharing.current && !sharingMine) {
      setDrafts(loadSavedGames());
      if (signedIn) fetchMyGames().then(setMyGames).catch(() => { /* on the next visit */ });
    }
    wasSharing.current = !!sharingMine;
  }, [sharingMine, signedIn, fetchMyGames]);
  /** The shared copy of a saved game. One saved before we kept track is known by its name. */
  const sharedCopy = (g: SavedGame) => (signedIn && !loading
    ? myGames.find((x) => x.id === g.sharedId) ?? myGames.find((x) => x.name.trim().toLowerCase() === g.name.trim().toLowerCase())
    : g.sharedId ? { id: g.sharedId } : undefined);

  const playDraft = (g: SavedGame) => navigate(startOf(`saved:${g.id}`));
  const editDraft = async (g: SavedGame) => {
    const made = await openWhereMade(g.id, async () => ({ name: g.name, about: g.description || undefined, design: g.design, guide: g.tutorial, savedId: g.id, sharedId: sharedCopy(g)?.id }));
    if (made === "stay") return;
    if (made) return void navigate({ to: "/make", search: made });
    // Changes to this very game that weren't saved yet are what they want back.
    if (unfinishedWork()?.savedId !== g.id) {
      if (!(await mayReplaceWork())) return;
      saveWork({ name: g.name, description: g.description, design: g.design, guide: g.tutorial, savedId: g.id, publishedId: sharedCopy(g)?.id, remixedFromId: g.remixedFromId });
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

  return (
    <AppShell title="Create" width="cards" intro={`Got an idea? ${IDEA_LINE}`}>
      <div className="space-y-6">
        <CreateChest />
        <MakeGame />

        <section className="space-y-3">
          <h2 className="title-section">Make a piece</h2>
          <Link to="/pieces/new" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="flex items-center gap-3 p-3 transition hover:border-foreground/40">
              <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-piece-tile text-[2.6rem]"><PieceById id="D" color="w" def={PIECE_LIBRARY.D} /></span>
              <span className="min-w-0 flex-1">
                <span className="title-card block">Design a piece</span>
                <span className="block text-sm text-muted-foreground">Build it yourself, or ask the Wizard.</span>
              </span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
            </Card>
          </Link>
        </section>

        <NewBoards />
        <TopMakers />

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
                <div className="px-1">
                  <h3 className="title-card">On this device</h3>
                  {drafts.length > 0 && <p className="text-xs text-muted-foreground">Games you saved. Nobody else sees one until you share it.</p>}
                </div>
                {drafts.length === 0 ? (
                  <EmptyState art="games" title="No games yet" line="Pick a board above to make your first." />
                ) : (
                  <Card className="divide-y">
                    {drafts.map((g) => (
                      <div key={g.id} className="flex items-center gap-2 p-3">
                        <div className="flex-1 min-w-0">
                          <div className="title-card truncate">{g.name}</div>
                          <div className="text-xs text-muted-foreground">{g.design.rows}×{g.design.cols} · saved {new Date(g.createdAt).toLocaleDateString()}</div>
                          {sharedCopy(g)
                            ? <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" aria-hidden /> Shared with everyone</p>
                            : (
                              <button type="button" onClick={() => openShareMine(savedAsMine(g))} className="-mb-2 inline-flex min-h-11 cursor-pointer items-center gap-1 text-left text-xs text-muted-foreground hover:text-foreground">
                                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden /> <span>Only you. <span className="font-semibold text-primary">Share it</span></span>
                              </button>
                            )}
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
                  <h3 className="title-card">Your games on Prism Chess</h3>
                </div>
                {signedIn === false ? (
                  <SignInPrompt msg="Sign in to see the games you've shared." />
                ) : loading ? (
                  <Loading />
                ) : myGames.length === 0 ? (
                  <EmptyState title="Nothing shared yet" line={drafts.length ? "Tap Share it on one of your games above." : "Make a game, then share it so anyone can play it."} />
                ) : (
                  <Card className="divide-y">
                    {myGames.map((g) => (
                      <div key={g.id}><div className="flex items-center gap-2 p-3 pb-0">
                        <div className="flex-1 min-w-0">
                          <Link to="/g/$slug" params={{ slug: g.slug }} className="title-card block truncate hover:underline">{g.name}</Link>
                          <div className="mt-0.5 text-xs text-muted-foreground">{new Date(g.created_at).toLocaleDateString()}</div>
                          {g.cover_draft && <p className="text-xs font-medium text-muted-foreground">Private — add a cover, then publish</p>}
                          {!g.cover_url && !g.cover_waiting && <Link to="/g/$slug" params={{ slug: g.slug }} hash="cover" className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline"><ImagePlus className="h-3.5 w-3.5" aria-hidden /> Add a cover</Link>}
                        </div>
                        <Button variant="secondary" onClick={() => void playShared(g.slug)}><Play /> Play</Button>
                        <RowMenu
                          name={g.name}
                          page={`/g/${g.slug}`}
                          onEdit={() => void editPublished(g.id)}
                          onDuplicate={() => void navigate({ to: "/sandbox", search: { duplicate: g.id } as never })}
                          invite={() => designOf(g.slug)}
                          share={g.cover_draft ? undefined : gamePost(g)}
                          onDelete={() => void handleDeleteGame(g)}
                        />
                      </div>{!g.cover_draft && <SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} className={LIST_ROW} />}</div>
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
                    const shared = p.visibility === "public";
                    return (
                      <div key={p.id}><div className={`flex items-center gap-3 p-3 ${shared ? "pb-0" : ""}`}>
                        <div className="w-10 h-10 rounded bg-piece-tile flex items-center justify-center flex-shrink-0">
                          <PieceById id={def.id} color="w" def={def} className="text-2xl" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link to="/pieces/$slug" params={{ slug: p.slug }} className="title-card block truncate hover:underline">{p.name}</Link>
                          <div className="text-xs text-muted-foreground flex items-center gap-3 mt-0.5">
                            <span>{shared ? "Shared" : "Only you"}</span>
                          </div>
                        </div>
                        <RowMenu
                          name={p.name}
                          page={`/pieces/${p.slug}`}
                          onEdit={() => void navigate({ to: "/pieces/$slug/edit", params: { slug: p.slug } })}
                          onDuplicate={() => void navigate({ to: "/pieces/new", search: { from: p.slug } })}
                          share={shared && piecePost(p)}
                          onDelete={() => void handleDeletePiece(p)}
                        />
                      </div>{shared && <SocialRow post={piecePost(p)} given={countsOf(p)} off={p.comments_off} className={LIST_ROW} />}</div>
                    );
                  })}
                </Card>
              )}
            </TabsContent>

            {/* ============ FAVORITES ============ */}
            <TabsContent value="favorites" className="space-y-4">
              <LikedList />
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
