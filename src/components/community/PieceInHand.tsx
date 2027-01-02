import { useState } from "react";
import { PieceTip } from "@/components/chess/PieceTip";
import { linesHere } from "@/game/explain";
import type { GameState, Square } from "@/game/types";

/** For a board in a post: the bar of the piece that was tapped, as under the full game's board. A tap on it opens the whole card. */
export function usePieceInHand(state: GameState) {
  const [at, setAt] = useState<Square | null>(null);
  const piece = at && state.board[at.r]?.[at.c];
  const def = piece ? state.registry[piece.id] : undefined;
  return { onSelectionChange: setAt, tip: piece && def ? <PieceTip piece={piece} def={def} extra={linesHere(piece.id, state)} /> : null };
}
