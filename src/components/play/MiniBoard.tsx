import { useMemo } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { PIECE_LIBRARY } from "@/game/pieces";
import { standardDesign } from "@/game/standard";
import { squareStyle, useLooks } from "@/looks/context";

/** The normal starting position, small, in the set and board the player uses. */
export function MiniBoard({ className = "" }: { className?: string }) {
  const { board } = useLooks();
  const at = useMemo(
    () => new Map(standardDesign().placements.map((p) => [p.r * 8 + p.c, p])),
    [],
  );
  return (
    <span aria-hidden className={`grid aspect-square grid-cols-8 overflow-hidden rounded-sm ${className}`}>
      {Array.from({ length: 64 }, (_, i) => {
        const r = 7 - Math.floor(i / 8);
        const c = i % 8;
        const p = at.get(r * 8 + c);
        return (
          <span key={i} className="flex aspect-square items-center justify-center" style={squareStyle(board, (r + c) % 2 === 1)}>
            {p && <PieceById id={p.pieceId} color={p.color} def={PIECE_LIBRARY[p.pieceId]} className="text-[0.9rem]" />}
          </span>
        );
      })}
    </span>
  );
}
