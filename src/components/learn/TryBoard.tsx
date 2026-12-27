import { useCallback, useState } from "react";
import { Board } from "@/components/chess/Board";
import { roundAt, roundMove, type MiniRound } from "@/game/lessons";
import { moveTargetsFrom } from "@/game/moves";
import type { GameState, Square } from "@/game/types";

/** A mini round: every move of the piece is open, and the turn is always theirs. */
export function TryBoard({ round, state, onChange }: { round: MiniRound; state: GameState; onChange: (s: GameState) => void }) {
  const { left, lost } = roundAt(state);
  const over = left === 0 || lost;
  const legalFor = useCallback((sq: Square | null) => (sq ? moveTargetsFrom(state, sq) : []), [state]);
  // What just moved stays in hand, and so does a piece that was just brought back.
  const [hand, setHand] = useState<Square>(round.board.from);
  return (
    <div className="board-width relative mx-auto w-full">
      <Board
        state={state}
        humanColor="w"
        flipped={false}
        disabled={over}
        allowEnemyInspect={false}
        legalFor={legalFor}
        onMove={(from, to) => {
          const next = roundMove(state, from, to);
          if (!next) return false;
          setHand(next.board[to.r][to.c]?.color === "w" ? to : from);
          onChange(next);
          return true;
        }}
        startWith={over ? undefined : hand}
      />
    </div>
  );
}
