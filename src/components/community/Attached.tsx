import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { Eye, Play } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { AskedHim } from "@/components/pieces/maker/AskedHim";
import { MakerLink } from "@/components/social/MakerLink";
import { Button } from "@/components/ui/button";
import type { Design, PieceDef } from "@/game/types";
import type { Json } from "@/integrations/supabase/types";
import type { BoardMeta, BoardPost } from "@/lib/board-post";
import { readBoard } from "@/lib/feed.functions";
import { findPlayable, putOnBoard, startOf } from "@/lib/playable";
import { pageOf, type Post } from "@/lib/post";
import type { SharedCard } from "@/lib/shared-cards.server";
import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";
import { boardRoom, OnSight, Room } from "./OnSight";
import { LiveBoard, type CountsAs } from "./LiveBoard";
import { MomentClip } from "./MomentClip";

const PANEL = "overflow-hidden rounded-xl border";

/** Fetches once, and lets someone try again when it didn't work. */
function useFetched<T>(get: () => Promise<T | null>) {
  const [got, setGot] = useState<T | "gone" | "failed" | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    setGot(null);
    get().then((x) => { if (alive) setGot(x ?? "gone"); }).catch(() => { if (alive) setGot("failed"); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  return { got, again: () => setTurn((n) => n + 1) };
}

function Missing({ gone, again }: { gone: boolean; again: () => void }) {
  return (
    <div className={`${PANEL} flex min-h-16 items-center justify-between gap-3 p-3`}>
      <p role="status" className="text-sm text-muted-foreground">{gone ? "This board isn't here anymore." : "Couldn't load the board."}</p>
      {!gone && <Button variant="outline" onClick={again}>Try again</Button>}
    </div>
  );
}

/** A game's board, ready to play, found by the id it starts with. */
export function GameBoardHere({ id, shape, countsAs }: { id: string; shape: { rows: number; cols: number }; countsAs?: CountsAs }) {
  const { got, again } = useFetched<Design>(() => findPlayable(id).then((g) => g?.design ?? null));
  if (got === null) return <Room shape={boardRoom(shape.rows, shape.cols)} />;
  return typeof got === "string" ? <Missing gone={got === "gone"} again={again} /> : <LiveBoard design={got} countsAs={countsAs} />;
}

const playId = (p: Pick<Post, "kind" | "slug">) => `${p.kind === "game" ? "published" : "builtin"}:${p.slug}`;
export const countsAs = (p: Pick<Post, "kind" | "id">): CountsAs => (p.kind === "game" ? { gameId: p.id } : { builtinId: p.id });

/** A game in the feed: its cover, then the board itself once someone taps Play it here. */
export function GameInFeed({ post, cover, by, rows, cols }: { post: Post; cover?: string | null; by?: SharedCard["by"]; rows?: number | null; cols?: number | null }) {
  const [on, setOn] = useState(false);
  const page = { to: pageOf(post) } as { to: "/" };
  if (on) {
    return (
      <div>
        <p className="mb-2 flex items-baseline justify-between gap-2"><Link {...page} className="title-card min-w-0 truncate hover:underline">{post.name}</Link></p>
        <GameBoardHere id={playId(post)} shape={{ rows: rows ?? 8, cols: cols ?? 8 }} countsAs={countsAs(post)} />
      </div>
    );
  }
  return (
    <div className={PANEL}>
      <Link {...page} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <GameCover as="p" id={post.kind === "game" ? `pub:${post.id}` : post.id} name={post.name} src={cover ?? (post.kind === "builtin" ? menuPicture(post.id) : undefined)} corner={rows && cols ? `${rows}×${cols}` : undefined} className="aspect-[16/10]" />
      </Link>
      {by && <MakerLink maker={by} className="mx-3 -mb-1" />}
      <div className="flex gap-2 p-2">
        {/* A quest fills the screen, and so does a realm's map, so neither opens inside a post. */}
        {post.kind === "builtin" && (questOf(post.id) ?? realmOf(post.id)) ? <Button asChild className="flex-1"><Link {...page}><Play /> {questOf(post.id) ? "Play" : "See the map"}</Link></Button> : (
          <>
            <Button className="flex-1" onClick={() => setOn(true)}><Play /> Play it here</Button>
            <Button asChild variant="outline"><Link {...page} aria-label={`See ${post.name}`}><Eye /> View</Link></Button>
          </>
        )}
      </div>
    </div>
  );
}

/** A piece with the squares it can reach, and one tap to its page. */
export function PieceInFeed({ post, def: raw, image, by }: { post: Post; def: Json; image?: string | null; by?: SharedCard["by"] }) {
  const def = useMemo<PieceDef>(() => { const own = raw as unknown as PieceDef; return { ...own, imageUrl: image ?? own.imageUrl }; }, [raw, image]);
  return (
    <div className={`${PANEL} grid grid-cols-2 items-start gap-3 p-2.5`}>
      <PieceReachPreview def={def} size={7} />
      <div className="flex h-full min-w-0 flex-col">
        <p className="title-card break-words">{post.name}</p>
        {by && <MakerLink maker={by} />}
        <Button asChild variant="secondary" className="mt-auto w-full"><Link {...({ to: pageOf(post) } as { to: "/" })} aria-label={`See ${post.name}`}><Eye /> View</Link></Button>
      </div>
    </div>
  );
}

/** A game or piece that everyone can open, in a post. */
export function SharedInPost({ card: { post, by, cover, piece, wish } }: { card: SharedCard }) {
  return (
    <>
      {piece ? <PieceInFeed post={post} def={piece.def} image={piece.image_url} by={by} /> : <GameInFeed post={post} cover={cover} by={by} />}
      <AskedHim wish={wish} makes={piece ? "piece" : "game"} className="mt-3" />
    </>
  );
}

/** The board from a game they played, at the moment they picked. */
export function BoardInPost({ topicId, meta }: { topicId: string; meta: BoardMeta }) {
  const shape = boardRoom(meta.rows, meta.cols);
  return <OnSight shape={shape}><Fetched topicId={topicId} shape={shape} /></OnSight>;
}
function Fetched({ topicId, shape }: { topicId: string; shape: ReturnType<typeof boardRoom> }) {
  const { got, again } = useFetched<BoardPost>(() => readBoard({ data: { topicId } }));
  if (got === null) return <Room shape={shape} />;
  return typeof got === "string" ? <Missing gone={got === "gone"} again={again} /> : <LiveBoard design={got.design} moves={got.moves} puzzle={got.meta.puzzle} />;
}

/** An awesome moment from a game they played, playing by itself, and one tap to play that game. */
export function MomentInPost({ topicId, meta, card }: { topicId: string; meta: BoardMeta; card: SharedCard | null }) {
  const shape = boardRoom(meta.rows, meta.cols);
  return <OnSight shape={shape}><Clip topicId={topicId} meta={meta} card={card} shape={shape} /></OnSight>;
}
function Clip({ topicId, meta, card, shape }: { topicId: string; meta: BoardMeta; card: SharedCard | null; shape: ReturnType<typeof boardRoom> }) {
  const navigate = useNavigate();
  const { got, again } = useFetched<BoardPost>(() => readBoard({ data: { topicId } }));
  if (got === null) return <Room shape={shape} />;
  if (typeof got === "string") return <Missing gone={got === "gone"} again={again} />;
  const name = card?.post.name ?? meta.name;
  const own = () => {
    const id = `topic:${topicId}`;
    putOnBoard({ id, name, design: got.design });
    void navigate(startOf(id));
  };
  return (
    <div>
      <MomentClip design={got.design} moves={got.moves} from={meta.clip!.from} side={meta.clip!.side} />
      <div className="flex min-h-12 items-center justify-between gap-3 pt-2">
        {card ? <Link {...({ to: pageOf(card.post) } as { to: "/" })} className="title-card min-w-0 truncate hover:underline">{name}</Link> : <p className="title-card min-w-0 truncate">{name}</p>}
        {/* A shared game that was taken down since can't be played from here either. */}
        {card ? <Button asChild className="shrink-0"><Link {...startOf(playId(card.post))}><Play /> Play this game</Link></Button>
          : meta.own && <Button className="shrink-0" onClick={own}><Play /> Play this game</Button>}
      </div>
    </div>
  );
}

/** A game of the writer's own that isn't shared: only players can open it. */
export function OwnGameInPost({ topicId, name, join }: { topicId: string; name: string; join?: ReactNode }) {
  const navigate = useNavigate();
  const [on, setOn] = useState(false);
  const { got, again } = useFetched<BoardPost>(() => (join ? Promise.resolve(null) : readBoard({ data: { topicId } })));
  if (on) {
    if (got === null) return <Room shape={boardRoom(8, 8)} />;
    if (typeof got === "string") return <Missing gone={got === "gone"} again={again} />;
    const full = () => {
      // Without its own name the board would carry the last game's.
      const id = `topic:${topicId}`;
      putOnBoard({ id, name, design: got.design });
      void navigate(startOf(id));
    };
    return (
      <div>
        <p className="title-card mb-2 truncate">{name}</p>
        <LiveBoard design={got.design} />
        <Button variant="outline" className="w-full" onClick={full}><Play /> Play a full game</Button>
      </div>
    );
  }
  return (
    <div className={PANEL}>
      <GameCover as="p" id={`topic:${topicId}`} name={name} className="aspect-[16/10]" />
      <div className="grid p-2">{join ?? <Button onClick={() => setOn(true)}><Play /> Play it here</Button>}</div>
    </div>
  );
}
