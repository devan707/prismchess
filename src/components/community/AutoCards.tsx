import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { GameCover } from "@/components/GameCover";
import sharedChest from "@/assets/shards/community-chest.webp";
import { Clock, Gamepad2, Heart, MessageSquare, Sparkles, Star, Swords } from "@/components/icons";
import { menuPicture, pictureOf } from "@/components/menuPicture";
import type { Challenge } from "@/components/multiplayer/useOpenChallenges";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { BUILTIN_GAMES } from "@/game/library";
import type { PieceDef } from "@/game/types";
import type { DayGame, FeedGame, FeedItem, FeedPiece } from "@/lib/feed.functions";
import { AskedHim } from "@/components/pieces/maker/AskedHim";
import { builtinPost, gamePost, pageOf, piecePost } from "@/lib/post";
import { openComments } from "@/lib/social-store";
import { drawings } from "@/lib/gifts";
import { count } from "@/lib/shards";
import { shortTimeControl } from "@/lib/time-control";
import { when } from "@/lib/when";
import { countsAs, GameBoardHere, GameInFeed, PieceInFeed } from "./Attached";
import { boardRoom, OnSight } from "./OnSight";
import { fitsInCard, PieceBoard, withPicture } from "./PieceBoard";

/** Something the game posts by itself: slimmer than a player's post. */
function Auto({ icon, kind, at, foot, children }: { icon: ReactNode; kind: string; at: string; foot?: ReactNode; children: ReactNode }) {
  return (
    <article className="prism-panel rounded-xl border">
      <div className={foot ? "p-3 pb-1" : "p-3"}>
        <h3 className="mb-2.5 flex items-center gap-2 text-xs font-normal text-muted-foreground">
          <span className="text-foreground/80 [&_svg]:h-4 [&_svg]:w-4" aria-hidden>{icon}</span>
          <span><span className="font-medium text-foreground">{kind}</span> · {at}</span>
        </h3>
        {children}
      </div>
      {foot}
    </article>
  );
}

const TILE = "block min-w-0 overflow-hidden rounded-md border text-center text-xs font-medium transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
/** More than this from one day, and the rest is on their page. */
const TILES = 6;

export function NewGames({ item: { games, at } }: { item: Extract<FeedItem, { kind: "games" }> }) {
  const [g] = games;
  if (games.length === 1) return <OneGame game={g} kind="New game" at={when(at)} />;
  return (
    <Auto icon={<Gamepad2 />} kind={`${games.length} new games`} at={when(at)}>
      {g.author && <MakerLink maker={g.author} className="-mt-2.5" />}
      <div className="grid grid-cols-2 gap-2">
        {games.slice(0, TILES).map((x) => (
          <Link key={x.id} to="/g/$slug" params={{ slug: x.slug }} className={TILE}><GameCover as="span" id={`pub:${x.id}`} name={x.name} src={x.cover_url} className="aspect-[4/3]" /></Link>
        ))}
      </div>
    </Auto>
  );
}
function OneGame({ game: g, kind, at }: { game: FeedGame; kind: string; at: string }) {
  const post = gamePost(g);
  return (
    <Auto icon={<Gamepad2 />} kind={kind} at={at} foot={<SocialRow post={post} given={countsOf(g)} off={g.comments_off} image={g.cover_url ?? undefined} />}>
      {g.description && <p className="mb-2.5 line-clamp-3 break-words text-sm text-foreground/85">{g.description}</p>}
      <GameInFeed post={post} cover={g.cover_url} by={g.author} rows={g.rows} cols={g.cols} />
      <AskedHim wish={g.wish} makes="game" className="mt-3" />
    </Auto>
  );
}

/** New pieces by one maker, with the chosen one on a small board where it can be moved. */
export function NewPieces({ item: { pieces, at } }: { item: Extract<FeedItem, { kind: "pieces" }> }) {
  const [picked, setPicked] = useState(pieces[0]?.id);
  const p = pieces.find((x) => x.id === picked) ?? pieces[0];
  const def = useMemo(() => p && withPicture(p.def, p.image_url), [p]);
  if (!p || !def) return null;
  const post = piecePost(p);
  return (
    <Auto icon={<Sparkles />} kind={pieces.length > 1 ? `${pieces.length} new pieces` : "New piece"} at={when(at)} foot={<SocialRow post={post} given={countsOf(p)} off={p.comments_off} />}>
      {fitsInCard(def) ? (
        <>
          <p className="title-card break-words text-base"><Link to="/pieces/$slug" params={{ slug: p.slug }} className="hover:underline">{p.name}</Link></p>
          {p.author && <MakerLink maker={p.author} className="-my-1" />}
          {p.description && <p className="mt-1 line-clamp-3 break-words text-sm text-foreground/85">{p.description}</p>}
          <div className="mx-auto mt-2.5 max-w-[min(100%,58svh)]"><PieceBoard key={p.id} def={def} /></div>
        </>
      ) : (
        <>
          {p.description && <p className="mb-2.5 line-clamp-3 break-words text-sm text-foreground/85">{p.description}</p>}
          <PieceInFeed post={post} def={p.def} image={p.image_url} by={p.author} />
        </>
      )}
      {pieces.length > 1 && (
        <div role="group" aria-label="Which piece to try" className="mt-1 grid grid-cols-6 gap-1.5">
          {pieces.slice(0, TILES).map((x) => <PieceTile key={x.id} piece={x} on={x.id === p.id} onPick={() => setPicked(x.id)} />)}
        </div>
      )}
      {pieces.length > TILES && <p className="pt-2 text-xs text-muted-foreground">And {pieces.length - TILES} more on their page.</p>}
      <AskedHim wish={p.wish} makes="piece" className="mt-3" />
    </Auto>
  );
}
function PieceTile({ piece: p, on, onPick }: { piece: FeedPiece; on: boolean; onPick: () => void }) {
  const def = withPicture(p.def, p.image_url);
  return (
    <button type="button" aria-pressed={on} aria-label={`Try ${p.name}`} title={p.name} onClick={onPick} className={`${TILE} cursor-pointer aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary`}>
      <span className="flex aspect-square items-center justify-center bg-piece-tile"><PieceById id={def.id} color="w" def={def} className="text-4xl" /></span>
    </button>
  );
}

/** What people said about one game or piece that day. Tapping opens the whole talk. */
export function Said({ item: { card, comments, at } }: { item: Extract<FeedItem, { kind: "comments" }> }) {
  const { post, cover, piece } = card;
  const own = (piece?.def ?? {}) as unknown as PieceDef;
  const src = cover ?? (post.kind === "builtin" ? menuPicture(post.id) : undefined);
  return (
    <Auto icon={<MessageSquare />} kind={comments.length > 1 ? `${comments.length} new comments` : "New comment"} at={when(at)}>
      <div className="flex gap-3">
        <Link {...({ to: pageOf(post) } as { to: "/" })} aria-label={post.name} className="h-16 w-20 shrink-0 overflow-hidden rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {piece ? <span className="flex h-full items-center justify-center bg-piece-tile"><PieceById id={own.id} color="w" def={{ ...own, imageUrl: piece.image_url ?? own.imageUrl }} className="text-5xl" /></span>
            : src ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            : <GameCover as="span" id={`pub:${post.id}`} name={post.name} lines={3} className="h-full" />}
        </Link>
        <button type="button" onClick={() => openComments(post)} aria-label={`Open the comments on ${post.name}`} className="min-w-0 flex-1 cursor-pointer rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="title-card block truncate">{post.name}</span>
          {comments.slice(0, 3).map((c) => (
            <span key={c.id} className="mt-1.5 block text-sm">
              <span className="font-medium">{c.author ? (c.author.display_name ?? c.author.username) : "A player"}</span>
              {c.maker && <span className="ml-1.5 rounded bg-primary/15 px-1 py-px text-[11px]">Maker</span>}
              <span className="line-clamp-2 break-words text-foreground/85">{c.body}</span>
            </span>
          ))}
        </button>
      </div>
      <Button variant="ghost" className="-mb-2 mt-1 w-full" onClick={() => openComments(post)}>{comments.length > 3 ? "See all comments" : "Reply"}</Button>
    </Auto>
  );
}

/** A gift to the community chest, by somebody who wants their name on it. */
export function GiftGiven({ item: { by, shards, weekly, at } }: { item: Extract<FeedItem, { kind: "gift" }> }) {
  return (
    <Auto icon={<Heart />} kind="Community chest" at={when(at)}>
      <div className="flex items-center gap-3 pb-1">
        <img src={sharedChest} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0" />
        <p className="min-w-0 break-words text-sm">
          <strong>{by.display_name || by.username}</strong> {weekly ? "gives" : "gave"} {count(shards)} shards{weekly && " every week"}. That's {count(drawings(shards))} drawings for everyone.
        </p>
      </div>
    </Auto>
  );
}

/** Someone waiting for an opponent. Leaves the feed by itself once somebody takes it. */
export function OpenChallenge({ challenge: c, busy, onJoin }: { challenge: Challenge; busy: boolean; onJoin: () => void }) {
  return (
    <Auto icon={<Swords />} kind="Open challenge" at="right now">
      <div className="flex items-center gap-3">
        <GameCover as="p" id={c.game} name={c.game} src={pictureOf(c.picture)} lines={3} className="aspect-[4/3] w-28 shrink-0 rounded-md border" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm"><strong>{c.who ?? "A player"}</strong> is waiting for someone to play.</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" aria-hidden /> {shortTimeControl(c.time)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">You play {c.color === "w" ? "White" : "Black"}</p>
        </div>
      </div>
      <Button className="mt-3 w-full" disabled={busy} onClick={onJoin}>Accept</Button>
    </Auto>
  );
}

/** One game a day, the same for everybody, with its board right here. */
export function GameOfTheDay({ day }: { day: DayGame }) {
  const ours = "builtin" in day ? BUILTIN_GAMES.find((g) => g.id === day.builtin) : undefined;
  const theirs = "game" in day ? day.game : undefined;
  if (!ours && !theirs) return null;
  const post = ours ? builtinPost(ours) : gamePost(theirs!);
  const shape = { rows: ours?.rows ?? theirs?.rows ?? 8, cols: ours?.cols ?? theirs?.cols ?? 8 };
  return (
    <Auto icon={<Star />} kind="Game of the day" at="today"
      foot={<SocialRow post={post} given={theirs && countsOf(theirs)} off={theirs?.comments_off} image={theirs?.cover_url ?? undefined} />}>
      <p className="title-card text-base"><Link {...({ to: pageOf(post) } as { to: "/" })} className="hover:underline">{post.name}</Link></p>
      {theirs?.author && <MakerLink maker={theirs.author} className="-mt-1.5" />}
      <p className="mb-2.5 mt-0.5 line-clamp-3 text-sm text-foreground/85">{ours?.description ?? theirs?.description}</p>
      <OnSight shape={boardRoom(shape.rows, shape.cols)}>
        <GameBoardHere id={ours ? `builtin:${ours.id}` : `published:${theirs!.slug}`} shape={shape} countsAs={countsAs(post)} />
      </OnSight>
    </Auto>
  );
}
