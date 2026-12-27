import type { Color, GameState } from "@/game/types";
import { MovePictures } from "./MovePictures";
import { moveRows, type MoveLine } from "./moveText";
import { PieceGlyph } from "./PieceGlyph";
import { newlyTaken } from "./Took";

/** `bare` leaves the title off, for a sheet that already has one. */
export function MoveHistory({ state, bare }: { state: GameState; bare?: boolean }) {
  const rows = moveRows(state);
  const turn = (moves: MoveLine[]) => (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {moves.map((line, i) => (
        <span key={i}>
          <span className="sr-only">{line.said}</span>
          <span aria-hidden><MovePictures line={line} state={state} size="h-5 w-5" /></span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="prism-panel rounded-lg border overflow-hidden">
      {!bare && <h3 className="title-card border-b px-3 py-2">Moves</h3>}
      <div className={`overflow-y-auto text-sm tabular-nums ${bare ? "max-h-[60dvh]" : "max-h-48"}`}>
        {rows.length === 0 ? (
          <div className="px-3 py-4 text-muted-foreground text-center">No moves yet</div>
        ) : (
          rows.map((row) => (
            <div key={row.n} className="grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 px-3 py-1 odd:bg-muted/40">
              <span className="text-muted-foreground">{row.n}.</span>
              {turn(row.w)}
              {turn(row.b)}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function Captured({ state }: { state: GameState }) {
  const row = (by: Color, label: string) => {
    const pieces = state.captured[by];
    const fresh = newlyTaken(state, by);
    return (
      <div className="flex items-center gap-2 min-h-8">
        <span className="text-xs text-muted-foreground w-16">{label}</span>
        <div className="flex flex-wrap gap-0.5 text-2xl leading-none">
          {pieces.length === 0 ? (
            <span className="text-xs text-muted-foreground">None yet</span>
          ) : (
            pieces.map((p, i) => (
              // The newest are the last ones.
              <span key={i} className="relative flex rounded-sm bg-piece-tile p-0.5">
                {i >= pieces.length - fresh.length && <span className="absolute inset-0 rounded-sm bg-board-taken" />}
                <PieceGlyph piece={p} def={state.registry[p.id]} className="relative text-2xl" />
              </span>
            ))
          )}
        </div>
      </div>
    );
  };
  return (
    <div className="prism-panel rounded-lg border p-3 space-y-2">
      {row("w", "White took")}
      {row("b", "Black took")}
    </div>
  );
}
