import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { MakerLink } from "@/components/social/MakerLink";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import type { PieceDef } from "@/game/types";
import type { listDiscoveryPieces } from "@/lib/piece-builder.functions";
import { piecePost } from "@/lib/post";

export type SharedPiece = Awaited<ReturnType<typeof listDiscoveryPieces>>["newest"][number];

/** A piece someone shared, as a post. For a list. */
export function PieceCard({ piece: p, staff }: { piece: SharedPiece; staff?: ReactNode }) {
  const own = p.def as unknown as PieceDef;
  const def: PieceDef = { ...own, imageUrl: p.image_url ?? own.imageUrl };
  return (
    <li className="prism-panel flex flex-col rounded-xl border transition hover:border-foreground/40">
      <div className="flex flex-1 items-start pr-1">
        <Link to="/pieces/$slug" params={{ slug: p.slug }} className="flex min-w-0 flex-1 items-start gap-3 rounded-xl p-3 pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-piece-tile">
            <PieceById id={def.id} color="w" def={def} className="text-6xl" />
          </span>
          <span className="min-w-0 pt-0.5">
            <span className="title-card block truncate">{p.name}</span>
            {p.description && <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{p.description}</span>}
          </span>
        </Link>
        {staff && <span className="pt-2">{staff}</span>}
      </div>
      {p.author && <MakerLink maker={p.author} className="mx-3 self-start" />}
      <SocialRow post={piecePost(p)} given={countsOf(p)} off={p.comments_off} />
    </li>
  );
}
