import type { Color, Design, PieceDef, PieceId, Placement, Square } from "@/game/types";
import { PIECE_LIBRARY } from "@/game/pieces";
import { PieceGlyph } from "@/components/chess/PieceGlyph";
import { JuggernautGlyph } from "@/components/chess/JuggernautGlyph";
import { juggernautPose } from "@/components/chess/juggernautPose";
import { juggernautPairs } from "@/game/juggernautPairs";
import { squareStyle, useLooks } from "@/looks/context";

interface Props {
  design: Design;
  registry: Record<PieceId, PieceDef>;
  /** A piece was dropped on a square, or with null, dragged off the board. */
  onWrite?: (sq: Square, pieceId: PieceId | null, color: Color) => void;
  selectedSquare: Square | null;
  onSelectSquare: (sq: Square | null) => void;
  /** Pieces can be tapped but not dragged. */
  still?: boolean;
}

export function DesignerBoard({ design, registry, onWrite, selectedSquare, onSelectSquare, still }: Props) {
  const { board: theme } = useLooks();
  const { rows, cols } = design;
  const grid: (Placement | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null));
  for (const p of design.placements) {
    if (p.r >= 0 && p.r < rows && p.c >= 0 && p.c < cols) grid[p.r][p.c] = p;
  }

  const handleDrop = (e: React.DragEvent, sq: Square) => {
    e.preventDefault();
    const data = e.dataTransfer.getData("application/x-piece");
    if (!data) return;
    const [pieceId, color] = data.split("|") as [PieceId, Color];
    onWrite?.(sq, pieceId, color);
    onSelectSquare(null);
  };

  const handleClick = (sq: Square) => {
    if (selectedSquare && selectedSquare.r === sq.r && selectedSquare.c === sq.c) {
      onSelectSquare(null);
    } else {
      onSelectSquare(sq);
    }
  };

  const juggPairs = juggernautPairs(rows, cols, (r, c) => {
    const p = grid[r]?.[c];
    return p?.pieceId === "J" ? p.color : null;
  });

  const rowOrder = Array.from({ length: rows }, (_, i) => rows - 1 - i);
  const colOrder = Array.from({ length: cols }, (_, i) => i);

  return (
    <div
      className="grid w-full max-w-[min(92vw,640px)] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-border"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        aspectRatio: `${cols} / ${rows}`,
        containerType: "inline-size",
        fontSize: `${60 / cols}cqw`,
      }}
    >
      {rowOrder.map((r) =>
        colOrder.map((c) => {
          const light = (r + c) % 2 === 1;
          const placement = grid[r][c];
          const def = placement ? (registry[placement.pieceId] ?? PIECE_LIBRARY[placement.pieceId]) : undefined;
          const twin = juggPairs.get(`${r},${c}`);
          const isSelected = selectedSquare?.r === r && selectedSquare?.c === c;
          return (
            <div
              key={`${r}-${c}`}
              className={`relative flex items-center justify-center select-none cursor-pointer ${isSelected ? "ring-2 ring-inset ring-primary z-10" : ""}`}
              style={squareStyle(theme, light)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, { r, c })}
              onClick={() => handleClick({ r, c })}
            >
              {placement && def && (
                <span
                  draggable={!still}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-piece", `${placement.pieceId}|${placement.color}`);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={(e) => {
                    if (e.dataTransfer.dropEffect === "none") onWrite?.({ r, c }, null, "w");
                  }}
                  className={`relative flex items-center justify-center w-full h-full pointer-events-auto ${still ? "" : "cursor-grab"}`}
                >
                  {/* One big piece over both squares, drawn from the left or upper half. */}
                  {twin ? (
                    (twin.r < r || twin.c > c) && (
                      <JuggernautGlyph color={placement.color} {...juggernautPose(rows, cols, placement.color)} />
                    )
                  ) : (
                    <PieceGlyph
                      piece={{ id: placement.pieceId, color: placement.color }}
                      def={def}
                      className="h-[94%] w-[94%] text-[clamp(1.6rem,7vw,3.5rem)]"
                    />
                  )}
                </span>
              )}
            </div>
          );
        }),
      )}
    </div>
  );
}
