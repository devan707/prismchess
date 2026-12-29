import { useMemo, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { TinyReach } from "@/components/pieces/PieceReachPreview";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import type { PieceDef } from "@/game/types";
import type { listDiscoveryPieces } from "@/lib/piece-builder.functions";
import { piecePost } from "@/lib/post";

export type SharedPiece = Awaited<ReturnType<typeof listDiscoveryPieces>>["newest"][number];

/** A piece someone shared, as a post: its picture, and a tiny board with how it moves. For a list. */
export function PieceCard({ piece: p, staff }: { piece: SharedPiece; staff?: ReactNode }) {
  const def = useMemo<PieceDef>(() => { const own = p.def as unknown as PieceDef; return { ...own, imageUrl: p.image_url ?? own.imageUrl }; }, [p.def, p.image_url]);
  return (
    <li className="prism-panel @container flex flex-col rounded-xl border transition hover:border-foreground/40">
      {/* The board stands at the right, or beside the picture with the words under both on a narrow card. */}
      <Link to="/pieces/$slug" params={{ slug: p.slug }} className="flex flex-1 flex-wrap content-start items-start gap-3 rounded-xl p-3 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @xs:flex-nowrap">
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-piece-tile">
          <PieceById id={def.id} color="w" def={def} className="text-6xl" />
        </span>
        <TinyReach def={def} className="h-18 w-18 shrink-0 @xs:order-last" />
        <span className="min-w-0 flex-1 basis-full pt-0.5 @xs:basis-0">
          <span className="title-card line-clamp-2 break-words">{p.name}</span>
          {p.description && <span className="mt-0.5 line-clamp-3 text-xs text-muted-foreground">{p.description}</span>}
        </span>
      </Link>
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
