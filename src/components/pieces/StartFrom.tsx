import { PieceById } from "@/components/chess/PieceGlyph";
import { Plus } from "@/components/icons";
import { PIECE_LIBRARY } from "@/game/pieces";
import { PIECE_STARTS, START_LIMITS, startName, type PieceStart } from "@/lib/piece-start";

/** What a new piece is made from: a normal piece, or nothing. */
export function StartFrom({ value, onPick }: { value: PieceStart | undefined; onPick: (start: PieceStart) => void }) {
  const limit = value && START_LIMITS[value];
  return (
    <section className="prism-panel rounded-lg border p-4 space-y-3">
      <div>
        <h2 id="start-from" className="title-section">Start from</h2>
        <p className="text-xs text-muted-foreground">A normal piece brings its moves and look. Change them from there.</p>
      </div>
      <div>
        <div role="group" aria-labelledby="start-from" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {PIECE_STARTS.map((s) => (
            <button key={s || "blank"} type="button" aria-pressed={s === value} onClick={() => onPick(s)} className="pick min-w-0 flex-col px-1 py-1.5 text-xs">
              <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-sm bg-piece-tile text-[2rem]">
                {s ? <PieceById id={s} color="w" def={PIECE_LIBRARY[s]} /> : <Plus className="h-5 w-5 text-foreground/70" />}
              </span>
              {startName(s)}
            </button>
          ))}
        </div>
        <p role="status" className="pt-3 text-sm empty:hidden">{limit}</p>
      </div>
    </section>
  );
}
