import { useState } from "react";
import { PIECE_LIBRARY } from "@/game/pieces";
import type { Color, PieceDef, PieceId } from "@/game/types";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Eraser, X } from "@/components/icons";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceWorthBadge } from "@/components/pieces/PieceWorthBadge";

interface Props {
  pieces: PieceDef[];
  color: Color;
  onColorChange: (c: Color) => void;
  reserves: { w: Record<PieceId, number>; b: Record<PieceId, number> };
  onReserveChange: (pieceId: PieceId, color: Color, count: number) => void;
  /** "erase" = clear-square tool, otherwise a piece id */
  selectedPiece: PieceId | "erase" | null;
  onSelectPiece: (id: PieceId | "erase" | null) => void;
  /** Whether a board square is currently selected — drives the helper hint. */
  hasSquareSelected: boolean;
  /** Ids of pieces that can be removed from this design's palette (custom pieces added via the library). */
  removableIds?: string[];
  onRemovePiece?: (id: PieceId) => void;
}

export function PiecePalette({
  pieces, color, onColorChange, reserves, onReserveChange,
  selectedPiece, onSelectPiece, hasSquareSelected, removableIds, onRemovePiece,
}: Props) {
  const [hovered, setHovered] = useState<PieceId | null>(null);
  return (
    <div className="prism-panel rounded-lg border p-3 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="title-card">Pieces</h3>
        <div className="flex gap-2">
          <button type="button" className="pick" aria-pressed={color === "w"} onClick={() => onColorChange("w")}>White</button>
          <button type="button" className="pick" aria-pressed={color === "b"} onClick={() => onColorChange("b")}>Black</button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {hasSquareSelected
          ? "Now tap a piece to put it on that square, or Empty to clear it."
          : "Tap a piece, then a square. You can also drag it there."}
      </p>
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => onSelectPiece(selectedPiece === "erase" ? null : "erase")}
          className={`relative rounded-md border bg-background/60 hover:bg-accent/40 transition flex flex-col items-center justify-center p-2 ${selectedPiece === "erase" ? "prism-edge" : ""}`}
          title="Clears the square you pick"
        >
          <Eraser className="h-7 w-7 text-muted-foreground" />
          <span className="mt-1 text-xs text-muted-foreground">Empty</span>
        </button>
        {pieces.map((def) => {
          const reserveCount = def.defaultReserve != null ? reserves[color][def.id] ?? 0 : null;
          const isSelected = selectedPiece === def.id;
          const canRemove = !!removableIds?.includes(def.id) && !!onRemovePiece;
          return (
            <div
              key={def.id}
              className={`relative rounded-md border bg-background/60 hover:bg-accent/40 transition flex flex-col items-center justify-center p-2 cursor-pointer ${isSelected ? "prism-edge" : ""}`}
              draggable
              onClick={() => onSelectPiece(isSelected ? null : def.id)}
              onDragStart={(e) => {
                e.dataTransfer.setData("application/x-piece", `${def.id}|${color}`);
                e.dataTransfer.effectAllowed = "copy";
              }}
              onMouseEnter={() => setHovered(def.id)}
              onMouseLeave={() => setHovered((h) => (h === def.id ? null : h))}
              title={`${def.name}${def.description ? `: ${def.description}` : ""}`}
            >
              {canRemove && (
                <button
                  type="button"
                  aria-label={`Remove ${def.name} from this game`}
                  className="absolute -top-1.5 -left-1.5 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow hover:scale-110 transition"
                  onClick={(e) => { e.stopPropagation(); onRemovePiece!(def.id); }}
                  title="Remove from this game"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              <span className="flex rounded-sm bg-piece-tile px-1.5 py-0.5">
                <PieceById id={def.id} color={color} def={def} className="text-3xl" />
              </span>
              <span className="mt-1 text-xs text-muted-foreground truncate w-full text-center">{def.name}</span>
              {reserveCount !== null && (
                <div className="absolute top-1 right-1 flex items-center gap-0.5">
                  <button
                    type="button" className="h-6 w-6 rounded bg-muted text-xs hover:bg-muted/80"
                    onClick={(e) => { e.stopPropagation(); onReserveChange(def.id, color, Math.max(0, reserveCount - 1)); }}
                  >−</button>
                  <span className="text-[10px] font-mono w-4 text-center">{reserveCount}</span>
                  <button
                    type="button" className="h-6 w-6 rounded bg-muted text-xs hover:bg-muted/80"
                    onClick={(e) => { e.stopPropagation(); onReserveChange(def.id, color, Math.min(5, reserveCount + 1)); }}
                  >+</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {hovered && (() => {
        const def = pieces.find((p) => p.id === hovered);
        if (!def) return null;
        return (
          <div className="border-t pt-2 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold">{def.name}</span>
              <PieceWorthBadge id={def.id} def={def} />
            </div>
            <div className="text-muted-foreground [&_li]:text-xs [&_p]:text-xs"><HowItMoves def={def} /></div>
            {!PIECE_LIBRARY[def.id] && def.description && (
              <p className="text-xs text-muted-foreground">{def.description}</p>
            )}
          </div>
        );
      })()}
    </div>
  );
}
