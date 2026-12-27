import { buildDiagram } from "@/components/chess/diagrams";
import { MoveDiagram } from "@/components/chess/MoveDiagram";
import { PieceById } from "@/components/chess/PieceGlyph";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceReachPreview } from "@/components/pieces/PieceReachPreview";
import { PieceWorthBadge } from "@/components/pieces/PieceWorthBadge";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { PieceDef } from "@/game/types";

interface Props {
  def: PieceDef;
  name: string;
  description?: string | null;
  movementSummary?: string | null;
  /** Reach preview grid size. Defaults to 9. */
  previewSize?: number;
  /** Glyph size override. */
  glyphSize?: "sm" | "md" | "lg";
  /** Hide the description block (e.g. when shown elsewhere). */
  hideDescription?: boolean;
  /** Hide the picture and name, on a page that already shows them. */
  hideHeader?: boolean;
}

/**
 * Reusable card showing a custom piece's glyph, technical movement diagram,
 * how it moves in plain words, and (optionally) the author's description.
 * Used in the piece detail page, the in-design library panel info popup,
 * and the in-game tutorial.
 */
export function PieceInfoView({
  def,
  name,
  description,
  movementSummary,
  previewSize = 9,
  glyphSize = "md",
  hideDescription,
  hideHeader,
}: Props) {
  const glyphClass =
    glyphSize === "lg" ? "text-7xl" : glyphSize === "sm" ? "text-3xl" : "text-5xl";
  const tile =
    glyphSize === "lg" ? "w-28 h-28" : glyphSize === "sm" ? "w-12 h-12" : "w-16 h-16";

  return (
    <div className="space-y-4">
      {!hideHeader && <div className="flex items-start gap-4">
        <div className={`${tile} rounded-lg bg-piece-tile flex items-center justify-center shrink-0`}>
          <PieceById id={def.id} color="w" def={def} className={glyphClass} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="title-card truncate">{name}</h3>
            <PieceWorthBadge id={def.id} def={def} />
          </div>
          {!hideDescription && description && !PIECE_LIBRARY[def.id] && (
            <p className="text-sm text-foreground/90 mt-1">{description}</p>
          )}
        </div>
      </div>}

      <div className="space-y-3">
        <h4 className="title-card">How it moves</h4>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {PIECE_LIBRARY[def.id] && buildDiagram(def.id) ? <MoveDiagram id={def.id} maxSize={220} /> : <PieceReachPreview def={def} size={previewSize} />}
          <HowItMoves def={def} summary={movementSummary} />
        </div>
      </div>
    </div>
  );
}
