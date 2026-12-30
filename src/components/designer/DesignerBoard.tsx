import { useRef } from "react";
import type { Color, Design, PieceDef, PieceId, Placement, Square } from "@/game/types";
import { PIECE_LIBRARY } from "@/game/pieces";
import { OnSquare } from "@/components/chess/BigGlyph";
import { PieceGlyph } from "@/components/chess/PieceGlyph";
import { bodyAt, partsOf } from "@/game/big";
import { JuggernautGlyph } from "@/components/chess/JuggernautGlyph";
import { juggernautPose } from "@/components/chess/juggernautPose";
import { juggernautPairs } from "@/game/juggernautPairs";
import { bareBoard, goalSquares, goneAt, isShaped } from "@/game/squares";
import { goalMarks, goalsFor } from "@/game/game-rules";
import { GoalMark } from "@/components/chess/GoalMark";
import { edgeStyle, gapStyle, squareStyle, useLooks } from "@/looks/context";

interface Props {
  design: Design;
  registry: Record<PieceId, PieceDef>;
  /** A piece was dropped on a square, or with null, dragged off the board. */
  onWrite?: (sq: Square, pieceId: PieceId | null, color: Color) => void;
  selectedSquare: Square | null;
  onSelectSquare: (sq: Square | null) => void;
  /** Pieces can be tapped but not dragged. */
  still?: boolean;
  /** Set while the maker cuts squares out: a tap or a stroke over the board does that and nothing else. */
  onCut?: (cells: Square[], gone: boolean) => void;
  /** The same for marking the squares to get to. */
  onMark?: (cells: Square[], on: boolean) => void;
}

export function DesignerBoard({ design, registry, onWrite, selectedSquare, onSelectSquare, still, onCut: cut, onMark }: Props) {
  const { board: theme } = useLooks();
  const { rows, cols } = design;
  const gone = goneAt(design);
  const shaped = isShaped(design);
  const marked = new Set(goalSquares(design).map((s) => `${s.r},${s.c}`));
  const bare = bareBoard(design);
  const goals = goalMarks(onMark || design.rules?.goal ? { w: goalsFor(design, bare, "w"), b: goalsFor(design, bare, "b") } : undefined, design.rules);
  const onCut = cut ?? onMark;
  const done = cut ? gone : (r: number, c: number) => marked.has(`${r},${c}`);
  const real = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && !gone(r, c);
  // A stroke does one thing: it cuts, or it brings back, as its first square did.
  const stroke = useRef<{ gone: boolean; r: number; c: number } | null>(null);
  const cutUnder = (e: React.PointerEvent<HTMLDivElement>, start: boolean) => {
    if (!onCut || (!start && !stroke.current)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const c = Math.floor(((e.clientX - box.left) / box.width) * cols);
    const r = rows - 1 - Math.floor(((e.clientY - box.top) / box.height) * rows);
    if (!(r >= 0 && r < rows && c >= 0 && c < cols)) return;
    const from = start ? { gone: !done(r, c), r, c } : stroke.current!;
    if (!start && from.r === r && from.c === c) return;
    stroke.current = { gone: from.gone, r, c };
    // A quick finger skips squares, so everything on the way counts too.
    const far = Math.max(Math.abs(r - from.r), Math.abs(c - from.c), 1);
    const cells: Square[] = [];
    for (let k = start ? 0 : 1; k <= (start ? 0 : far); k++) {
      const sq = { r: Math.round(from.r + ((r - from.r) * k) / far), c: Math.round(from.c + ((c - from.c) * k) / far) };
      if (done(sq.r, sq.c) !== from.gone) cells.push(sq);
    }
    if (cells.length) onCut(cells, from.gone);
  };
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

  const parts = partsOf(design, registry);
  const chosen = new Set(selectedSquare ? [selectedSquare, ...bodyAt(grid.map((row, r) => row.map((p, c) => (p ? { id: p.pieceId, color: p.color, part: parts.get(`${r},${c}`) } : null))), selectedSquare)].map((q) => `${q.r},${q.c}`) : []);
  const rowOrder = Array.from({ length: rows }, (_, i) => rows - 1 - i);
  const colOrder = Array.from({ length: cols }, (_, i) => i);

  return (
    <div
      data-board
      className={`grid w-full max-w-[min(92vw,640px)] overflow-hidden ${shaped ? "rounded-lg" : "rounded-2xl shadow-2xl ring-1 ring-border"} ${onCut ? "touch-none select-none" : ""}`}
      onPointerDown={(e) => { if (onCut) { e.currentTarget.setPointerCapture(e.pointerId); cutUnder(e, true); } }}
      onPointerMove={(e) => cutUnder(e, false)}
      onPointerUp={() => { stroke.current = null; }}
      onPointerCancel={() => { stroke.current = null; }}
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
          if (gone(r, c)) {
            // While cutting, a dashed square shows where one can come back.
            return cut
              ? <div key={`${r}-${c}`} className="border border-dashed border-muted-foreground/50" />
              : <div key={`${r}-${c}`} style={gapStyle(real(r + 1, c))} />;
          }
          const light = (r + c) % 2 === 1;
          const placement = grid[r][c];
          const def = placement ? (registry[placement.pieceId] ?? PIECE_LIBRARY[placement.pieceId]) : undefined;
          const twin = juggPairs.get(`${r},${c}`);
          const isSelected = chosen.has(`${r},${c}`), part = parts.get(`${r},${c}`);
          return (
            <div
              key={`${r}-${c}`}
              className={`relative flex items-center justify-center select-none cursor-pointer ${isSelected ? "ring-2 ring-inset ring-primary z-10" : ""}`}
              style={{ ...squareStyle(theme, light), ...(shaped && !isSelected ? edgeStyle(r, c, real) : null) }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, { r, c })}
              onClick={onCut ? undefined : () => handleClick({ r, c })}
            >
              {goals.has(`${r},${c}`) && <GoalMark whose={goals.get(`${r},${c}`)!} />}
              {placement && def && (
                <span
                  draggable={!still && !onCut}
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
                  ) : part ? (
                    <OnSquare piece={{ id: placement.pieceId, color: placement.color, part }} def={def} />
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
