import { pieceLines } from "@/game/explain";
import type { PieceDef } from "@/game/types";

/** What a piece does, one idea on a line. For a player's piece the words come from the piece
 *  itself, and an older summary stands in where they can't. */
export function HowItMoves({ def, summary, extra = [] }: { def: PieceDef; summary?: string | null; /** Lines that hold only in this game. */ extra?: string[] }) {
  const lines = pieceLines(def);
  if (!lines) {
    const old = summary ?? def.movementSummary;
    return old ? <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed">{old}</p> : null;
  }
  return (
    <ul className="mt-1 flex-1 list-disc space-y-1 pl-5 text-sm leading-snug">
      {[...lines, ...extra].map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
