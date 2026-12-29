import { useMemo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { MovesPeek } from "@/components/pieces/MovesPeek";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import type { PieceDef } from "@/game/types";
import type { listDiscoveryPieces } from "@/lib/piece-builder.functions";
import { piecePost } from "@/lib/post";

export type SharedPiece = Awaited<ReturnType<typeof listDiscoveryPieces>>["newest"][number];

/** A piece someone shared, as a post: its picture, and a tiny board with how it moves. A tap on the
 *  board shows it large, and a tap anywhere else on the top part opens the piece's page. For a list. */
export function PieceCard({ piece: p, staff }: { piece: SharedPiece; staff?: ReactNode }) {
  const def = useMemo<PieceDef>(() => { const own = p.def as unknown as PieceDef; return { ...own, imageUrl: p.image_url ?? own.imageUrl }; }, [p.def, p.image_url]);
  return (
    <li className="prism-panel @container flex flex-col rounded-xl border transition hover:border-foreground/40">
      {/* The board stands at the right, or beside the picture with the words under both on a narrow card. */}
      <div className="relative flex flex-1 flex-wrap content-start items-start gap-3 p-3 pb-1 @xs:flex-nowrap">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-piece-tile">
          <PieceById id={def.id} color="w" def={def} className="text-6xl" />
        </span>
        <span className="order-last min-w-0 flex-1 basis-full pt-0.5 @xs:order-none @xs:basis-0">
          {/* Stretched over all of it, under the board. */}
          <Link to="/pieces/$slug" params={{ slug: p.slug }} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
            <span className="title-card line-clamp-2 break-words">{p.name}</span>
          </Link>
          {p.description && <span className="mt-0.5 line-clamp-3 text-xs text-muted-foreground">{p.description}</span>}
        </span>
        <MovesPeek def={def} post={piecePost(p)} className="relative h-18 w-18 shrink-0" />
      </div>
      {(p.author || staff) && (
        <div className="flex items-center justify-between gap-2 pl-3 pr-1">
          {p.author ? <MakerLink maker={p.author} /> : <span />}
          {staff}
        </div>
      )}
      <SocialRow post={piecePost(p)} given={countsOf(p)} off={p.comments_off} />
    </li>
  );
}
