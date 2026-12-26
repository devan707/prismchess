import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { GameCover } from "@/components/GameCover";
import { Play } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { MakerLink, type Maker } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { BUILTIN_GAMES } from "@/game/library";
import type { PieceDef } from "@/game/types";
import { listMyLikedPieces } from "@/lib/piece-builder.functions";
import { startOf } from "@/lib/playable";
import { builtinPost, gamePost, pageOf, piecePost, type Counts, type Post } from "@/lib/post";
import { listMyLikedGames } from "@/lib/social.functions";
import { useSocial, useViewer } from "@/lib/social-store";

type Games = Awaited<ReturnType<typeof listMyLikedGames>>;
type Pieces = Awaited<ReturnType<typeof listMyLikedPieces>>;

/** Every game and piece this player gave a heart. Only they can see it. A heart taken back
 *  stays in the list until the next visit, so a slip of the thumb is easy to undo. */
export function LikedList() {
  const viewer = useViewer();
  const { likes } = useSocial();
  const [games, setGames] = useState<Games | null>(null);
  const [pieces, setPieces] = useState<Pieces | null>(null);
  const [ours, setOurs] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const player = viewer === "player";

  useEffect(() => {
    if (!player) return;
    let alive = true;
    setOurs((o) => o ?? [...likes].filter((k) => k.startsWith("builtin:")).map((k) => k.slice(8)));
    Promise.all([listMyLikedGames(), listMyLikedPieces()])
      .then(([g, p]) => { if (alive) { setGames(g); setPieces(p); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
    // Once: the list stays put while hearts are tapped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  if (viewer === "visitor" || viewer === "setup") {
    return (
      <EmptyState title="Your liked list" line="Sign in to keep the games and pieces you like in one place.">
        <Button asChild><Link to={viewer === "setup" ? "/onboarding" : "/auth"} search={{ redirect: "/liked" } as never}>Sign in</Link></Button>
      </EmptyState>
    );
  }
  if (failed) return <EmptyState art="offline" title="Couldn't load your list" line="Check your connection, then try again."><Button onClick={() => window.location.reload()}>Try again</Button></EmptyState>;
  if (!games || !pieces) return <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>;

  const mine = BUILTIN_GAMES.filter((g) => ours?.includes(g.id));
  if (!games.length && !pieces.length && !mine.length) {
    return (
      <EmptyState art="nothing" title="Nothing here yet" line="Tap the heart on a game or a piece to keep it here. Only you can see this list.">
        <Button asChild variant="outline"><Link to="/discover" search={{ show: "games" }}>Find games</Link></Button>
        <Button asChild variant="outline"><Link to="/pieces">Find pieces</Link></Button>
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      {(games.length > 0 || mine.length > 0) && (
        <section className="space-y-2">
          <h2 className="title-section">Games</h2>
          <Card className="divide-y">
            {games.map((g) => <Game key={g.id} post={gamePost(g)} given={countsOf(g)} off={g.comments_off} cover={g.cover_url} maker={g.author} id={`published:${g.slug}`} />)}
            {mine.map((g) => <Game key={g.id} post={builtinPost(g)} cover={menuPicture(g.id)} id={`builtin:${g.id}`} />)}
          </Card>
        </section>
      )}
      {pieces.length > 0 && (
        <section className="space-y-2">
          <h2 className="title-section">Pieces</h2>
          <Card className="divide-y">
            {pieces.map((p) => {
              const own = p.def as unknown as PieceDef;
              const def: PieceDef = { ...own, imageUrl: p.image_url ?? own.imageUrl };
              return (
                <div key={p.id}>
                  <Link to="/pieces/$slug" params={{ slug: p.slug }} className="flex items-center gap-3 p-3 pb-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-piece-tile"><PieceById id={def.id} color="w" def={def} className="text-4xl" /></span>
                    <span className="title-card min-w-0 flex-1 truncate">{p.name}</span>
                  </Link>
                  <SocialRow post={piecePost(p)} given={countsOf(p)} off={p.comments_off} className="justify-start gap-2" />
                </div>
              );
            })}
          </Card>
        </section>
      )}
    </div>
  );
}

function Game({ post, given, off, cover, maker, id }: { post: Post; given?: Counts; off?: boolean; cover?: string | null; maker?: Maker | null; id: string }) {
  return (
    <div>
      <div className="flex items-center gap-3 p-3 pb-0">
        <Link to={pageOf(post) as never} aria-label={post.name} className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {cover
            ? <img src={cover} alt="" loading="lazy" className="h-14 w-[5.25rem] rounded-md object-cover" />
            : <GameCover as="span" name={post.name} id={`pub:${post.id}`} className="h-14 w-[5.25rem] rounded-md" />}
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={pageOf(post) as never} className="title-card block truncate hover:underline">{post.name}</Link>
          {maker && <MakerLink maker={maker} className="-my-2" />}
        </div>
        <Button asChild variant="secondary" className="shrink-0"><Link {...startOf(id)} aria-label={`Play ${post.name}`}><Play /> Play</Link></Button>
      </div>
      <SocialRow post={post} given={given} off={off} className="justify-start gap-2" />
    </div>
  );
}
