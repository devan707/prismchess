import { movesInWords } from "@/game/explain";
import type { PieceDef } from "@/game/types";

/** How a player's own piece moves, in plain words. The words come from the piece
 *  itself. An older summary stands in where they can't. Nothing for our own pieces. */
export function HowItMoves({ def, summary }: { def: PieceDef; summary?: string | null }) {
  const lines = movesInWords(def);
  if (!lines) {
    const old = summary ?? def.movementSummary;
    return old ? <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed">{old}</p> : null;
  }
  return (
    <ul className="mt-1 flex-1 list-disc space-y-1 pl-5 text-sm leading-snug">
      {lines.map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
