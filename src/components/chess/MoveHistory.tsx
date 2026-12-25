import type { GameState, Piece } from "@/game/types";
import { moveRows } from "./moveText";
import { PieceGlyph } from "./PieceGlyph";

/** `bare` leaves the title off, for a sheet that already has one. */
export function MoveHistory({ state, bare }: { state: GameState; bare?: boolean }) {
  const rows = moveRows(state);
  return (
    <div className="prism-panel rounded-lg border overflow-hidden">
      {!bare && <h3 className="title-card border-b px-3 py-2">Moves</h3>}
      <div className={`overflow-y-auto text-sm tabular-nums ${bare ? "max-h-[60dvh]" : "max-h-48"}`}>
        {rows.length === 0 ? (
          <div className="px-3 py-4 text-muted-foreground text-center">No moves yet</div>
        ) : (
          rows.map((row) => (
            <div key={row.n} className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-3 py-1 odd:bg-muted/40">
              <span className="text-muted-foreground">{row.n}.</span>
              <span className="break-words">{row.w}</span>
              <span className="break-words">{row.b}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function Captured({ state }: { state: GameState }) {
  const Row = ({ pieces, label }: { pieces: Piece[]; label: string }) => (
    <div className="flex items-center gap-2 min-h-8">
      <span className="text-xs text-muted-foreground w-16">{label}</span>
      <div className="flex flex-wrap gap-0.5 text-2xl leading-none">
        {pieces.length === 0 ? (
          <span className="text-xs text-muted-foreground">None yet</span>
        ) : (
          pieces.map((p, i) => (
            <span key={i} className="flex rounded-sm bg-piece-tile p-0.5">
              <PieceGlyph piece={p} def={state.registry[p.id]} className="text-2xl" />
            </span>
          ))
        )}
      </div>
    </div>
  );
  return (
    <div className="prism-panel rounded-lg border p-3 space-y-2">
      <Row label="White took" pieces={state.captured.w} />
      <Row label="Black took" pieces={state.captured.b} />
    </div>
  );
}
