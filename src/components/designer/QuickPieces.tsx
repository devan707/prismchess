import { PieceById } from "@/components/chess/PieceGlyph";
import { Shuffle, Trash2 } from "@/components/icons";
import type { Color, PieceDef } from "@/game/types";

const CHIP = "pick h-12 w-12 shrink-0 p-1";
/** Pick one up and tap squares to put it there. One row under the board, so both stay in view. */
export function QuickPieces({ pieces, color, selected, onColor, onSelect }: { pieces: PieceDef[]; color: Color; selected: string | null; onColor: (c: Color) => void; onSelect: (id: string) => void }) {
  const name = color === "w" ? "White" : "Black";
  return (
    <div className="flex gap-1.5">
      <button type="button" className="pick h-12 shrink-0 gap-1 px-2 text-xs" aria-label={`Placing for ${name}. Switch side`} title="Switch side" onClick={() => onColor(color === "w" ? "b" : "w")}><Shuffle aria-hidden className="h-3.5 w-3.5" /> {name}</button>
      <button type="button" className={CHIP} aria-label="Empty squares" title="Empty squares" aria-pressed={selected === "erase"} onClick={() => onSelect("erase")}><Trash2 aria-hidden className="h-5 w-5" /></button>
      <div role="group" aria-label="Pieces to place" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
        {pieces.map((d) => <button key={d.id} type="button" className={CHIP} aria-label={`Place ${d.name}`} title={d.name} aria-pressed={selected === d.id} onClick={() => onSelect(d.id)}><PieceById id={d.id} def={d} color={color} className="text-3xl" /></button>)}
      </div>
    </div>
  );
}
