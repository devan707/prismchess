import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PieceById } from "@/components/chess/PieceGlyph";
import { FullScreen } from "@/components/make/FullScreen";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useBackCloses } from "@/hooks/useBackCloses";
import type { PieceDef } from "@/game/types";
import { listMyPieces } from "@/lib/piece-builder.functions";
import type { SharedCard } from "@/lib/shared-cards.server";
import { piecePost } from "@/lib/post";

type Mine = Awaited<ReturnType<typeof listMyPieces>>[number];

/** One of their own pieces that everyone can open. `all`: also the ones only they can see. */
export function PiecePicker({ all, onPick, onClose }: { all?: boolean; onPick: (card: SharedCard) => void; onClose: () => void }) {
  useBackCloses(true, onClose);
  const list = useServerFn(listMyPieces);
  const [pieces, setPieces] = useState<Mine[] | "failed" | null>(null);
  useEffect(() => {
    let alive = true;
    list().then((p) => { if (alive) setPieces(p); }).catch(() => { if (alive) setPieces("failed"); });
    return () => { alive = false; };
  }, [list]);
  const shared = Array.isArray(pieces) ? pieces.filter((p) => all || p.visibility === "public") : [];
  return (
    <FullScreen title="Pick a piece" line={all ? "All the pieces you made." : "Pieces you made and shared with everyone."} onClose={onClose} narrow>
      {pieces === null ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        : pieces === "failed" ? <EmptyState art="offline" title="Couldn't load your pieces" line="Check your connection, then try again." />
        : shared.length === 0 ? (
          <EmptyState art="nothing" title={pieces.length ? "None of your pieces is shared yet" : "No pieces yet"} line={all ? "The ones you make show here." : pieces.length ? "Share one with everyone, then it can go in a post." : "Make one and share it, then it can go in a post."}>
            <Button asChild variant="outline"><Link to="/create">Go to Create</Link></Button>
          </EmptyState>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {shared.map((p) => {
              const own = p.def as unknown as PieceDef;
              return (
                <button key={p.id} type="button" onClick={() => onPick({ post: piecePost(p), line: p.description, by: null, cover: null, piece: { def: p.def, image_url: p.image_url } })}
                  className="prism-panel cursor-pointer overflow-hidden rounded-lg border text-center text-xs font-medium transition hover:border-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex aspect-square items-center justify-center bg-piece-tile"><PieceById id={own.id} color="w" def={{ ...own, imageUrl: p.image_url ?? own.imageUrl }} className="text-6xl" /></span>
                  <span className="block truncate p-2">{p.name}</span>
                </button>
              );
            })}
          </div>
        )}
    </FullScreen>
  );
}
