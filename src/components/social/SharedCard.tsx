import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { GameCover } from "@/components/GameCover";
import { ChevronRight, Play } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { MovesPeek } from "@/components/pieces/MovesPeek";
import { MakerLink } from "@/components/social/MakerLink";
import { Button } from "@/components/ui/button";
import type { PieceDef } from "@/game/types";
import { startOf } from "@/lib/playable";
import { pageOf } from "@/lib/post";
import type { SharedCard as Shared } from "@/lib/shared-cards.server";

/** A game or piece in a forum post: small, and one tap from playing it. */
export function SharedCard({ card: { post, line, by, cover, piece } }: { card: Shared }) {
  const page = { to: pageOf(post) } as { to: "/" };
  const own = (piece?.def ?? {}) as unknown as PieceDef;
  const def: PieceDef = { ...own, imageUrl: piece?.image_url ?? own.imageUrl };
  const src = cover ?? (post.kind === "builtin" ? menuPicture(post.id) : undefined);
  return (
    <div className="prism-panel mt-4 flex items-center gap-3 overflow-hidden rounded-xl border pr-2">
      <Link {...page} aria-label={post.name} className="shrink-0 self-stretch focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        {piece ? (
          <span className="flex h-full min-h-20 w-20 items-center justify-center bg-piece-tile"><PieceById id={def.id} color="w" def={def} className="text-5xl" /></span>
        ) : src ? (
          <img src={src} alt="" loading="lazy" className="h-full min-h-20 w-28 object-cover" />
        ) : (
          <GameCover as="span" name={post.name} id={`pub:${post.id}`} lines={3} className="h-full min-h-20 w-28" />
        )}
      </Link>
      <div className="min-w-0 flex-1 py-2">
        <Link {...page} className="title-card block truncate hover:underline">{post.name}</Link>
        {by ? <MakerLink maker={by} className="-my-1.5" /> : <p className="line-clamp-2 text-xs text-muted-foreground">{line}</p>}
      </div>
      {piece
        ? <div className="flex shrink-0 items-center py-2.5"><MovesPeek def={def} post={post} className="h-16 w-16" /><Link {...page} aria-label={`See ${post.name}`} className="-mr-2 flex h-16 w-11 items-center justify-center text-muted-foreground hover:text-foreground"><ChevronRight className="h-4 w-4" aria-hidden /></Link></div>
        : <Button asChild variant="secondary" className="shrink-0"><Link {...startOf(`${post.kind === "game" ? "published" : "builtin"}:${post.slug}`)} aria-label={`Play ${post.name}`}><Play /> Play</Link></Button>}
    </div>
  );
}
