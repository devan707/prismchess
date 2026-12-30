import { GoalMark } from "@/components/chess/GoalMark";
import { goalMarks, goalsFor } from "@/game/game-rules";
import { useMemo, useState, type CSSProperties } from "react";
import type { Design, PieceDef } from "@/game/types";
import { buildRegistry } from "@/game/pieces";
import { aBoard } from "@/game/explain";
import { partsOf } from "@/game/big";
import { juggernautPairs } from "@/game/juggernautPairs";
import { OnSquare } from "./BigGlyph";
import { PieceById } from "./PieceGlyph";
import { JuggernautGlyph } from "./JuggernautGlyph";
import { juggernautPose } from "./juggernautPose";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PieceInfoView } from "@/components/pieces/PieceInfoView";
import { useBackCloses } from "@/hooks/useBackCloses";
import { edgeStyle, gapStyle, squareStyle, useLooks, VariantLooks } from "@/looks/context";
import { goneAt, isShaped, bareBoard } from "@/game/squares";

interface Props {
  design: Design;
  /** Limit the rendered board's max width (px). */
  maxBoardPx?: number;
  /** On a game's own page, where a computer has room for a board as tall as the window. */
  large?: boolean;
}

/**
 * Static, non-interactive preview of a variant: the starting position and a
 * list of unique pieces in play. Cheap to render — no game state, no move
 * generation. Used on game detail pages so visitors can see what they're
 * about to play.
 */
export function GamePreview(props: Props) {
  return (
    <VariantLooks art={props.design.art}>
      <Preview {...props} />
    </VariantLooks>
  );
}

function Preview({ design, maxBoardPx = 320, large }: Props) {
  const { board: theme } = useLooks();
  const registry = useMemo(
    () => buildRegistry(design.customPieces ?? []),
    [design.customPieces],
  );
  const [activePieceId, setActivePieceId] = useState<string | null>(null);
  useBackCloses(!!activePieceId, () => setActivePieceId(null));
  const activeDef: PieceDef | undefined = activePieceId ? registry[activePieceId] : undefined;

  // Map placements by `${r},${c}` for O(1) lookup.
  const byCell = useMemo(() => {
    const m = new Map<string, { pieceId: string; color: "w" | "b" }>();
    for (const p of design.placements ?? []) {
      m.set(`${p.r},${p.c}`, { pieceId: p.pieceId, color: p.color });
    }
    return m;
  }, [design.placements]);

  // Unique pieces present on the board OR in starting reserves.
  const uniquePieces = useMemo(() => {
    const ids = new Set<string>();
    for (const p of design.placements ?? []) ids.add(p.pieceId);
    for (const side of ["w", "b"] as const) {
      const r = design.reserves?.[side];
      if (r) for (const k of Object.keys(r)) if ((r as Record<string, number>)[k] > 0) ids.add(k);
    }
    const out: { id: string; def: PieceDef | undefined }[] = [];
    for (const id of Array.from(ids)) out.push({ id, def: registry[id] });
    out.sort((a, b) => (a.def?.name ?? a.id).localeCompare(b.def?.name ?? b.id));
    return out;
  }, [design.placements, design.reserves, registry]);

  const rows = design.rows;
  const cols = design.cols;
  const gone = goneAt(design);
  const shaped = isShaped(design);
  const bare = bareBoard(design);
  const goals = goalMarks(design.rules?.goal && { w: goalsFor(design, bare, "w"), b: goalsFor(design, bare, "b") }, design.rules);
  const real = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && !gone(r, c);
  const parts = partsOf(design, registry);
  const juggPairs = juggernautPairs(rows, cols, (r, c) => {
    const cell = byCell.get(`${r},${c}`);
    return cell && registry[cell.pieceId]?.special === "juggernaut" ? cell.color : null;
  });

  return (
    <div className="space-y-3">
      <div
        className={`mx-auto max-w-(--most) overflow-hidden rounded-md ${shaped ? "" : "border bg-card shadow-sm"} ${large ? "lg:max-w-[calc((100dvh-20rem)*var(--shape))]" : ""}`}
        style={{ "--most": `${maxBoardPx}px`, "--shape": cols / rows } as CSSProperties}
      >
        <div
          className="grid w-full"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            aspectRatio: `${cols} / ${rows}`,
          }}
        >
          {/* White at the bottom, as on the board you play on. */}
          {Array.from({ length: rows }, (_, i) => rows - 1 - i).map((r) =>
            Array.from({ length: cols }, (_, c) => {
              if (gone(r, c)) return <span key={`${r}-${c}`} aria-hidden style={gapStyle(real(r + 1, c))} />;
              const cell = byCell.get(`${r},${c}`);
              const dark = (r + c) % 2 === 0;
              const clickable = !!cell && !!registry[cell.pieceId];
              const twin = juggPairs.get(`${r},${c}`);
              return (
                <button
                  type="button"
                  key={`${r}-${c}`}
                  onClick={clickable ? () => setActivePieceId(cell!.pieceId) : undefined}
                  disabled={!clickable}
                  title={clickable ? `View ${registry[cell!.pieceId]?.name ?? cell!.pieceId}` : undefined}
                  style={{ ...squareStyle(theme, !dark), ...(shaped ? edgeStyle(r, c, real) : null) }}
                  className={`relative flex items-center justify-center ${clickable ? "cursor-pointer hover:ring-2 hover:ring-primary/60 hover:ring-inset transition-shadow" : "cursor-default"} disabled:cursor-default`}
                >
                  {goals.has(`${r},${c}`) && <GoalMark whose={goals.get(`${r},${c}`)!} />}
                  {cell && twin && (twin.r < r || twin.c > c) && (
                    <JuggernautGlyph color={cell.color} {...juggernautPose(rows, cols, cell.color)} />
                  )}
                  {cell && parts.has(`${r},${c}`) && (
                    <span className="absolute inset-0 text-[min(4.5vw,1.4rem)] leading-none"><OnSquare piece={{ id: cell.pieceId, color: cell.color, part: parts.get(`${r},${c}`) }} def={registry[cell.pieceId]} /></span>
                  )}
                  {cell && !twin && !parts.has(`${r},${c}`) && (
                    <div className="absolute inset-[3%] flex items-center justify-center pointer-events-none">
                      <PieceById
                        id={cell.pieceId}
                        color={cell.color}
                        def={registry[cell.pieceId]}
                        className={`w-full h-full text-[min(4.5vw,1.4rem)] leading-none ${large ? "lg:text-[2rem]" : ""}`}
                      />
                    </div>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-sm text-muted-foreground">
          The pieces, on {aBoard(rows, cols)}{shaped && " with squares cut out"}
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {uniquePieces.map(({ id, def }) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setActivePieceId(id)}
                className="inline-flex items-center gap-1 rounded-md border bg-card px-2 py-1 text-xs hover:bg-accent hover:border-accent-foreground/30 transition-colors cursor-pointer"
                title={`View ${def?.name ?? id} details`}
              >
                <div className="w-4 h-4 flex items-center justify-center overflow-hidden">
                  <PieceById id={id} color="w" def={def} className="w-full h-full leading-none [&_img]:w-full [&_img]:h-full [&_img]:object-contain" />
                </div>
                <span className="font-medium">{def?.name ?? id}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={!!activePieceId} onOpenChange={(o) => !o && setActivePieceId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{activeDef?.name ?? activePieceId ?? "Piece"}</DialogTitle>
          </DialogHeader>
          {activeDef && activePieceId && (
            <PieceInfoView
              def={activeDef}
              name={activeDef.name ?? activePieceId}
              description={activeDef.description}
              movementSummary={activeDef.movementSummary}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
