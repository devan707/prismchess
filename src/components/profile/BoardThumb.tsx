import { useMemo } from "react";
import { OnSquare } from "@/components/chess/BigGlyph";
import { PieceById } from "@/components/chess/PieceGlyph";
import { partsOf } from "@/game/big";
import { buildRegistry } from "@/game/pieces";
import { goneAt, isShaped } from "@/game/squares";
import type { BoardPicture } from "@/lib/player-page.functions";

/** A small picture of a variant's starting position. */
export function BoardThumb({ design }: { design: BoardPicture }) {
  const registry = useMemo(() => buildRegistry(design.customPieces ?? []), [design.customPieces]);
  const byCell = useMemo(
    () => new Map((design.placements ?? []).map((p) => [`${p.r},${p.c}`, p])),
    [design.placements],
  );
  const { rows, cols } = design;
  const gone = goneAt(design), parts = useMemo(() => partsOf(design, registry), [design, registry]);
  return (
    <div
      aria-hidden="true"
      className={`grid w-full overflow-hidden rounded-md ${isShaped(design) ? "" : "border"}`}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, aspectRatio: `${cols} / ${rows}`, containerType: "inline-size" }}
    >
      {Array.from({ length: rows * cols }, (_, i) => {
        // Row 0 is White's back row, so it goes at the bottom, as on the real board.
        const r = rows - 1 - Math.floor(i / cols);
        const c = i % cols;
        if (gone(r, c)) return <div key={i} />;
        const cell = byCell.get(`${r},${c}`), part = parts.get(`${r},${c}`);
        return (
          <div
            key={i}
            className={`relative ${part ? "" : "overflow-hidden"} ${(r + c) % 2 === 1 ? "bg-board-dark" : "bg-board-light"}`}
          >
            {cell && part ? (
              <span className="absolute inset-0" style={{ fontSize: `${60 / cols}cqw` }}><OnSquare piece={{ id: cell.pieceId, color: cell.color, part }} def={registry[cell.pieceId]} /></span>
            ) : cell ? (
              <span className="absolute inset-[8%] flex items-center justify-center" style={{ fontSize: `${70 / cols}cqw` }}>
                <PieceById id={cell.pieceId} color={cell.color} def={registry[cell.pieceId]} className="h-full w-full leading-none" />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
