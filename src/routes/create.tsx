import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AppShell } from "@/components/shell/AppShell";
import { PieceById } from "@/components/chess/PieceGlyph";
import type { PieceDef } from "@/game/types";
import { loadSavedGames, deleteSavedGame, type SavedGame } from "@/game/library";
import { listMyPublishedGames, unpublishGame } from "@/lib/social.functions";
import { myGames } from "@/lib/my-games";
import { listMyPieces, deletePiece } from "@/lib/piece-builder.functions";
import { getAccountUser } from "@/lib/guest";
import { publishedDesign as designOf } from "@/lib/published-design";
import { ImagePlus, Lock, Play, Users } from "@/components/icons";
import { RowMenu } from "@/components/social/RowMenu";
import { LikedList } from "@/components/social/LikedList";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { gamePost, piecePost } from "@/lib/post";
import { savedAsMine } from "@/lib/share-ask";
import { openShareMine, useSocial } from "@/lib/social-store";
import { ask } from "@/components/ui/ask";
import { EmptyState } from "@/components/ui/empty-state";
import { GameCover } from "@/components/GameCover";
import { CarryOn } from "@/components/make/CarryOn";
import { MakeGame } from "@/components/make/GameWizard";
import { MakePiece } from "@/components/make/MakePiece";
import { BoardThumb } from "@/components/profile/BoardThumb";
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
      { name: "description", content: "Make your own chess game or piece: start from a board or a piece, or ask the Wizard. Your games and pieces wait here." },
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
/** So many show before "Show all". */
const SHORT = 5;

function Create() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [drafts, setDrafts] = useState<SavedGame[]>([]);
  const [mine, setMine] = useState<MyGame[]>([]);
  const [myPieces, setMyPieces] = useState<MyPiece[]>([]);
  const [loading, setLoading] = useState(false);
  const [all, setAll] = useState(false);
  const [tab, setTab] = useState<string | null>(null);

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
        setMine(g);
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
      if (signedIn) fetchMyGames().then(setMine).catch(() => { /* on the next visit */ });
    }
    wasSharing.current = !!sharingMine;
  }, [sharingMine, signedIn, fetchMyGames]);
  /** The shared copy of a saved game. One saved before we kept track is known by its name. */
  const sharedCopy = (g: SavedGame) => (signedIn && !loading
    ? mine.find((x) => x.id === g.sharedId) ?? mine.find((x) => x.name.trim().toLowerCase() === g.name.trim().toLowerCase())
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
    if (!(await ask({ title: `Delete ${g.name}?`, line: "Players won't find it any more, and this can't be undone. A copy on this device stays.", yes: "Delete", danger: true }))) return;
    try {
      await unpublishFn({ data: { gameId: g.id } });
      setMine((prev) => prev.filter((x) => x.id !== g.id));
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

  const games = myGames(drafts, mine), shownGames = all ? games : games.slice(0, SHORT), shownPieces = all ? myPieces : myPieces.slice(0, SHORT);
  // Until they pick one: games, or pieces for someone who only made those.
  const shown = tab ?? (!games.length && myPieces.length ? "pieces" : "games");
  const count = (n: number) => n > 0 && <span className="font-normal text-muted-foreground">{n}</span>;
  const showAll = (n: number) => !all && n > SHORT && <Button variant="outline" className="w-full" onClick={() => setAll(true)}>Show all {n}</Button>;

  return (
    <AppShell title="Create" width="cards" aside={<CreateChest />}>
      <div className="space-y-3">
        <CarryOn />
        <div className="grid gap-3 lg:grid-cols-2 lg:gap-5"><MakePiece /><MakeGame /></div>
      </div>
      <div className="mt-7 space-y-7 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8 lg:space-y-0">
        <section className="space-y-3">
          <h2 className="title-section">Your games and pieces</h2>
          <Tabs value={shown} onValueChange={(v) => { setTab(v); setAll(false); }}>
            <TabsList>
              <TabsTrigger value="games">Games{count(games.length)}</TabsTrigger>
              <TabsTrigger value="pieces">Pieces{count(myPieces.length)}</TabsTrigger>
              <TabsTrigger value="favorites">Liked</TabsTrigger>
            </TabsList>

            {/* ============ GAMES ============ */}
            <TabsContent value="games" className="space-y-3">
              {loading ? <Loading /> : games.length === 0 ? (
                <EmptyState art="games" title="No games yet" line={signedIn === false ? "Tap Build a game to make your first. Shared some before? Sign in to see them." : "Tap Build a game to make your first."}>
                  {signedIn === false && <SignIn />}
                </EmptyState>
              ) : (
                <Card className="divide-y">
                  {shownGames.map(({ shared: g, saved }) => g ? (
                    <div key={g.id}>
                      <div className="flex items-center gap-3 p-3 pb-0">
                        <Link to="/g/$slug" params={{ slug: g.slug }} tabIndex={-1} aria-hidden className="w-14 shrink-0">
                          {g.cover_url || !saved ? <GameCover bare name={g.name} id={g.id} src={g.cover_url} className="aspect-square rounded-md" /> : <BoardThumb design={saved.design} />}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link to="/g/$slug" params={{ slug: g.slug }} className="title-card block truncate hover:underline">{g.name}</Link>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            {g.cover_draft ? <><Lock className="h-3.5 w-3.5 shrink-0" aria-hidden /> Not published yet</> : <><Users className="h-3.5 w-3.5 shrink-0" aria-hidden /> Shared with everyone</>}
                          </p>
                          {!g.cover_url && !g.cover_waiting && <Link to="/g/$slug" params={{ slug: g.slug }} hash="cover" className="-mb-2 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline"><ImagePlus className="h-3.5 w-3.5" aria-hidden /> Add a cover</Link>}
                        </div>
                        <Button variant="secondary" onClick={() => void playShared(g.slug)}><Play /> Play</Button>
                        <RowMenu
                          name={g.name}
                          page={`/g/${g.slug}`}
                          onEdit={() => void editPublished(g.id)}
                          onEditSaved={saved && (() => void editDraft(saved))}
                          onDuplicate={() => void navigate({ to: "/sandbox", search: { duplicate: g.id } as never })}
                          invite={() => designOf(g.slug)}
                          share={g.cover_draft ? undefined : gamePost(g)}
                          onDelete={() => void handleDeleteGame(g)}
                        />
                      </div>
                      {g.cover_draft ? <div className="h-3" /> : <SocialRow post={gamePost(g)} given={countsOf(g)} off={g.comments_off} className={LIST_ROW} />}
                    </div>
                  ) : saved && (
                    <div key={saved.id} className="flex items-center gap-3 p-3">
                      <div className="w-14 shrink-0"><BoardThumb design={saved.design} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="title-card truncate">{saved.name}</div>
                        {sharedCopy(saved)
                          ? <p className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5 shrink-0" aria-hidden /> A copy on this device</p>
                          : (
                            <button type="button" onClick={() => openShareMine(savedAsMine(saved))} className="-my-2 inline-flex min-h-11 cursor-pointer items-center gap-1 text-left text-xs text-muted-foreground hover:text-foreground">
                              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden /> <span>Only you. <span className="font-semibold text-primary">Share it</span></span>
                            </button>
                          )}
                      </div>
                      <Button variant="secondary" onClick={() => playDraft(saved)}><Play /> Play</Button>
                      <RowMenu name={saved.name} onEdit={() => void editDraft(saved)} invite={saved.design} onDelete={() => void removeDraft(saved)} />
                    </div>
                  ))}
                </Card>
              )}
              {!loading && showAll(games.length)}
              {signedIn === false && games.length > 0 && <p className="px-1 text-sm text-muted-foreground">These are on this device. <Link to="/auth" search={{ redirect: "/create" } as never} className="font-medium text-primary underline underline-offset-4">Sign in</Link> to see the ones you shared.</p>}
            </TabsContent>

            {/* ============ PIECES ============ */}
            <TabsContent value="pieces" className="space-y-3">
              {signedIn === false ? (
                <EmptyState art="pieces" title="You're not signed in" line="Sign in to see the pieces you've made."><SignIn /></EmptyState>
              ) : loading ? (
                <Loading />
              ) : myPieces.length === 0 ? (
                <EmptyState art="pieces" title="No pieces yet" line="Tap Build a piece to make your first." />
              ) : (
                <Card className="divide-y">
                  {shownPieces.map((p) => {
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
              {signedIn && !loading && showAll(myPieces.length)}
            </TabsContent>

            {/* ============ FAVORITES ============ */}
            <TabsContent value="favorites" className="space-y-4">
              <LikedList />
            </TabsContent>
          </Tabs>
        </section>

        <aside className="space-y-7">
          <NewBoards />
          <TopMakers />
        </aside>
      </div>
    </AppShell>
  );
}

const Loading = () => <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>;

const SignIn = () => <Button asChild><Link to="/auth" search={{ redirect: "/create" } as never}>Sign in</Link></Button>;
