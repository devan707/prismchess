import { useRef, useState } from "react";
import { Info, Sparkles } from "@/components/icons";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { inShort } from "@/game/explain";
import { abilitiesOf, isAction, isSteady, POWERS, readyLine } from "@/game/powers";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Piece, PieceDef } from "@/game/types";
import { getPiecePoints } from "@/game/pieceValue";
import { useBackCloses } from "@/hooks/useBackCloses";
import { cardRead } from "@/hooks/usePieceHint";
import { cn } from "@/lib/utils";
import { buildDiagram } from "./diagrams";
import { MAGIC, MoveDiagram } from "./MoveDiagram";
import { KeyMark, ShootMark } from "./MoveMarks";
import { PieceById } from "./PieceGlyph";

/** The one thing about it that no move shows: it shoots, or it works some magic. */
function Gift({ id, def }: { id: string; def: PieceDef }) {
  const does = [...new Set(abilitiesOf(def).flatMap((p) => (p.does === "dash" ? ["Special move"] : isAction(p) && !isSteady(p) ? [POWERS[p.does].short] : [])))];
  if (does.length)
    return (
      <span className="flex items-center gap-1 font-normal">
        <Sparkles aria-hidden className="h-4 w-4 text-[var(--color-board-magic)]" /> {does.join(", ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}
      </span>
    );
  const diagram = PIECE_LIBRARY[id] ? buildDiagram(id) : null;
  const shoots = diagram ? diagram.markers.some((m) => m.type === "s") : !!def.rangedCapture?.spec.leaps?.length || abilitiesOf(def).some(isSteady);
  if (!shoots && !diagram?.magic) return null;
  return (
    <span className="flex items-center gap-1 font-normal">
      <KeyMark>{shoots ? <ShootMark className="h-full w-full" /> : MAGIC[diagram!.magic!.mark]}</KeyMark> {shoots ? "Shoots" : diagram!.magic!.words}
    </span>
  );
}

const nameOf = (piece: Piece, def: PieceDef) => `${piece.color === "w" ? "White" : "Black"} ${def.name}`;
const worthOf = (piece: Piece, def: PieceDef) => {
  const points = getPiecePoints(piece.id, def);
  return points ? `${points} ${points === 1 ? "point" : "points"}` : null;
};

/** The whole card: where it goes, in a picture and in words. */
function PieceCard({ piece, def, extra, className }: { piece: Piece; def: PieceDef; extra?: string[]; className?: string }) {
  const worth = worthOf(piece, def);
  // The maker's own words. Ours are the lines.
  const story = PIECE_LIBRARY[piece.id] ? null : def.description;
  const ready = readyLine(piece, def);
  return (
    <div className={cn("space-y-3", className)}>
      {PIECE_LIBRARY[piece.id] && buildDiagram(piece.id) ? (
        <MoveDiagram id={piece.id} color={piece.color} maxSize={220} />
      ) : (
        <div className="mx-auto w-[220px]">
          <PieceReachPreview def={def} size={9} />
        </div>
      )}
      {ready && <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles aria-hidden className="h-4 w-4 text-[var(--color-board-magic)]" /> {ready}</p>}
      <HowItMoves def={def} extra={extra} />
      {story && <p className="text-sm">{story}</p>}
      {worth && <p className="text-sm">Worth {worth}.</p>}
    </div>
  );
}

/** The card of the piece in hand, beside the board where there's room for it. */
export function PieceBeside({ piece, def, extra }: { piece: Piece; def: PieceDef; extra?: string[] }) {
  return (
    <section aria-live="polite" className="prism-panel rounded-xl border p-4">
      <h2 className="title-card flex items-center gap-2">
        <PieceById id={piece.id} color={piece.color} def={def} className="h-9 w-9 shrink-0" />
        {nameOf(piece, def)}
      </h2>
      <PieceCard piece={piece} def={def} extra={extra} className="mt-3" />
    </section>
  );
}

/** What the piece in hand does, in the space of a name bar. A tap opens the whole tip. */
export function PieceTip({
  piece,
  def,
  extra,
  hint,
}: {
  piece: Piece;
  def: PieceDef;
  /** What else the card says in this game. */
  extra?: string[];
  /** Says that a tap shows more, for someone who hasn't found the card yet. */
  hint?: boolean;
}) {
  const name = nameOf(piece, def);
  const worth = worthOf(piece, def);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useBackCloses(open, close);
  const from = useRef<{ x: number; y: number } | null>(null);
  return (
    <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (o) cardRead(); }}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="-ml-1 flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-piece-tile">
            <PieceById id={piece.id} color={piece.color} def={def} className="h-7 w-7" />
          </span>
          <span className={cn("min-w-0", !hint && "flex-1")}>
            {/* One line. What doesn't fit goes under it whole, out of sight, last things first. */}
            <span className="flex h-5 flex-wrap gap-x-1.5 overflow-hidden text-sm font-semibold leading-5">
              <span className="max-w-full truncate">{name}</span>
              <Gift id={piece.id} def={def} />
              {worth && !hint && <span className="font-normal text-muted-foreground">{worth}</span>}
            </span>
            <span className="block truncate text-xs leading-4 text-muted-foreground">{readyLine(piece, def) ?? inShort(def)}</span>
          </span>
          {/* "Tap for more" gets the room that the piece leaves: all of it, only "more", or none. */}
          <span className={cn("flex h-7 min-w-7 flex-wrap items-center gap-x-1 overflow-hidden", hint ? "flex-1 flex-row-reverse" : "shrink-0")}>
            <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-secondary text-foreground", hint ? "border-primary" : "border-foreground/40")}>
              <Info aria-hidden className="h-4 w-4" />
            </span>
            {hint && ["more", "Tap for"].map((word) => <span key={word} className="h-7 shrink-0 whitespace-nowrap text-xs font-semibold leading-7 text-foreground">{word}</span>)}
          </span>
        </button>
      </SheetTrigger>
      <SheetContent
        aria-describedby={undefined}
        className="overflow-y-auto overscroll-contain max-sm:w-full max-sm:max-w-none max-sm:border-0 sideways:w-full sideways:max-w-none"
        onTouchStart={(e) => {
          const t = e.touches.length === 1 ? e.touches[0] : null;
          from.current = t && { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          // A swipe to the right puts it back where it came from.
          const t = e.changedTouches[0];
          if (from.current && t.clientX - from.current.x > 80 && Math.abs(t.clientY - from.current.y) < 50) close();
          from.current = null;
        }}
      >
        <SheetHeader>
          <SheetTitle>{name}</SheetTitle>
        </SheetHeader>
        <PieceCard piece={piece} def={def} extra={extra} className="mx-auto mt-4 max-w-lg" />
      </SheetContent>
    </Sheet>
  );
}
