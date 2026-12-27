import { useCallback, useMemo, useState } from "react";
import { Board } from "@/components/chess/Board";
import { lessonMove, lessonState, type LessonBoard } from "@/game/lessons";
import { moveTargetsFrom } from "@/game/moves";
import { applyMove } from "@/game/rules";
import type { GameState, PieceDef, Square } from "@/game/types";

const NONE: PieceDef[] = [];
const same = (a: Square, b: Square) => a.r === b.r && a.c === b.c;

/** A small board with the game's own rules and one move to make on it. Any other move is put
 *  back, with the piece in hand again. */
export function DoBoard({ board, own = NONE, onDone, onOther }: {
  board: LessonBoard;
  /** Pieces the player made. */
  own?: PieceDef[];
  onDone: () => void;
  /** They tried another square that the piece can go to. */
  onOther?: () => void;
}) {
  const start = useMemo(() => lessonState(board, own), [board, own]);
  const [after, setAfter] = useState<GameState | null>(null);
  const [tries, setTries] = useState(0);
  const state = after ?? start;
  const legalFor = useCallback((sq: Square | null) => (sq ? moveTargetsFrom(state, sq) : []), [state]);
  const move = (from: Square, to: Square) => {
    const m = !after && same(from, board.from) && same(to, board.to) ? lessonMove(start, board) : null;
    if (!m) {
      setTries((n) => n + 1);
      if (!after && moveTargetsFrom(start, board.from).some((t) => t.kind !== "ranged" && same(t.square, to))) onOther?.();
      return false;
    }
    setAfter(applyMove(start, m));
    onDone();
    return true;
  };
  return (
    <div className="[&>.grid]:mx-auto">
      <Board
        key={`${tries}:${own.map((p) => JSON.stringify(p.options)).join()}`}
        state={state}
        humanColor="w"
        flipped={false}
        disabled={!!after}
        allowEnemyInspect
        legalFor={legalFor}
        onMove={move}
        startWith={after ? undefined : board.from}
      />
    </div>
  );
}
