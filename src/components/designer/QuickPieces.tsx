import { PieceById } from '@/components/chess/PieceGlyph';
import type { Color, PieceDef } from '@/game/types';
export function QuickPieces({ pieces, color, selected, onColor, onSelect }: { pieces: PieceDef[]; color: Color; selected: string | null; onColor: (c: Color) => void; onSelect: (id: string) => void }) {
  return <div className="space-y-1">
    <div className="flex items-center justify-between text-xs"><span>Place pieces</span><div className="flex gap-1">{(['w','b'] as const).map(c => <button key={c} type="button" className="min-h-8 rounded px-2" aria-pressed={color===c} onClick={() => onColor(c)}>{c==='w'?'White':'Black'}</button>)}</div></div>
    <div role="group" aria-label="Pieces to place" className="flex gap-1.5 overflow-x-auto pb-1">
      <button type="button" className="pick min-h-11 shrink-0 text-xs" aria-pressed={selected==='erase'} onClick={() => onSelect('erase')}>Empty</button>
      {pieces.map(d => <button key={d.id} type="button" className="pick h-12 w-12 shrink-0 p-1" aria-label={`Place ${d.name}`} title={d.name} aria-pressed={selected===d.id} onClick={() => onSelect(d.id)}><PieceById id={d.id} def={d} color={color} className="text-3xl"/></button>)}
    </div>
  </div>;
}
