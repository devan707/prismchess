import { Info } from "@/components/icons";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { movesInWords } from "@/game/explain";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Piece, PieceDef } from "@/game/types";
import { getPiecePoints } from "@/game/pieceValue";
import { buildDiagram } from "./diagrams";
import { MoveDiagram } from "./MoveDiagram";
import { MagicMark, ShootMark } from "./MoveMarks";
import { PieceById } from "./PieceGlyph";

/** The one thing about it that no move shows: it shoots, or it works some magic. */
function Gift({ id, def }: { id: string; def: PieceDef }) {
  const diagram = PIECE_LIBRARY[id] ? buildDiagram(id) : null;
  const shoots = diagram ? diagram.markers.some((m) => m.type === "s") : !!def.rangedCapture?.spec.leaps?.length;
  const words = shoots ? "Shoots" : diagram?.magic;
  if (!words) return null;
  const Mark = shoots ? ShootMark : MagicMark;
  return (
    <span className="font-normal">
      {" "}
      <Mark className="ml-0.5 inline h-3.5 w-3.5 align-[-0.15rem]" /> {words}
    </span>
  );
}

/** What the piece in hand does, in the space of a name bar. A tap opens the whole tip. */
export function PieceTip({
  piece,
  def,
  more = def.description,
}: {
  piece: Piece;
  def: PieceDef;
  /** The whole text about it, for the sheet. */
  more?: string;
}) {
  const points = getPiecePoints(piece.id, def);
  const name = `${piece.color === "w" ? "White" : "Black"} ${def.name}`;
  const worth = points ? `${points} ${points === 1 ? "point" : "points"}` : null;
  // A player's own piece can come with a long story. Its moves in plain words say it sooner.
  const short = movesInWords(def)?.join(" ") || def.description || def.movementSummary;
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className="-ml-1 flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-piece-tile">
            <PieceById id={piece.id} color={piece.color} def={def} className="h-7 w-7" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold leading-4">
              {name}
              {worth && <span className="font-normal text-muted-foreground"> · {worth}</span>}
              <Gift id={piece.id} def={def} />
            </span>
            <span className="line-clamp-2 text-xs leading-[0.95rem] text-muted-foreground">
              {short}
            </span>
          </span>
          <Info aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{name}</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-3">
          {PIECE_LIBRARY[piece.id] && buildDiagram(piece.id) ? (
            <MoveDiagram id={piece.id} color={piece.color} maxSize={220} />
          ) : (
            <div className="w-[220px]">
              <PieceReachPreview def={def} size={9} />
            </div>
          )}
          <HowItMoves def={def} />
          {more && <p className="text-sm">{more}</p>}
          {worth && <p className="text-sm">Worth {worth}.</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
