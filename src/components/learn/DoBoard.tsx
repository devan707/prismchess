import { useCallback, useMemo, useState } from "react";
import { Board } from "@/components/chess/Board";
import { lessonMove, lessonState, type LessonBoard } from "@/game/lessons";
import { legalMovesFrom, moveTargetsFrom } from "@/game/moves";
import { applyMove } from "@/game/rules";
import type { GameState, PieceDef, Square } from "@/game/types";

const NONE: PieceDef[] = [];
const same = (a: Square, b: Square) => a.r === b.r && a.c === b.c;

/** A small board with the game's own rules and one move to make on it. The square to tap glows,
 *  and the piece stays in hand whatever else they tap. */
export function DoBoard({ board, own = NONE, look, onHalf, onDone, onOther }: {
  board: LessonBoard;
  /** Pieces the player made. */
  own?: PieceDef[];
  /** Only to see where the piece can go: nothing to tap. */
  look?: boolean;
  /** The first of two steps is done. */
  onHalf?: () => void;
  onDone?: () => void;
  /** They tried another square that the piece can go to. */
  onOther?: () => void;
}) {
  const start = useMemo(() => lessonState(board, own), [board, own]);
  const [after, setAfter] = useState<GameState | null>(null);
  const [tries, setTries] = useState(0);
  const state = after ?? start;
  const legalFor = useCallback((sq: Square | null) => (sq ? moveTargetsFrom(state, sq) : []), [state]);
  const half = !!after?.pendingHand;
  const from = half ? board.to : board.from;
  const to = half && board.then ? board.then : board.to;
  const waits = !look && (!after || half) && !!lessonMove(state, board);
  const move = (a: Square, b: Square) => {
    const m = waits && same(a, from) && same(b, to) ? lessonMove(state, board) : null;
    if (!m) {
      if (half) return false; // the board keeps the piece in hand itself
      setTries((n) => n + 1);
      if (!after && moveTargetsFrom(start, board.from).some((t) => t.kind !== "ranged" && same(t.square, b))
        // What only its twin would take isn't a square it can go to.
        && legalMovesFrom(start, board.from).some((x) => same(x.to, b))) onOther?.();
      return false;
    }
    const next = applyMove(state, m);
    setAfter(next);
    if (next.pendingHand) onHalf?.();
    else onDone?.();
    return true;
  };
  const w = 100 / board.cols, h = 100 / board.rows;
  return (
    <div className="board-width relative mx-auto w-full">
      <Board
        key={`${tries}:${own.map((p) => JSON.stringify(p.options)).join()}`}
        state={state}
        humanColor="w"
        flipped={false}
        disabled={!waits}
        allowEnemyInspect={false}
        legalFor={legalFor}
        onMove={move}
        startWith={after && !half ? undefined : from}
        noStay
        // A tap on the piece itself would put it down, and leave nothing to follow.
        onSelectionChange={(sq) => { if (waits && !half && !(sq && same(sq, from))) setTries((n) => n + 1); }}
      />
      {waits && (
        <div aria-hidden className="pointer-events-none absolute z-20" style={{ left: `${to.c * w}%`, top: `${(board.rows - 1 - to.r) * h}%`, width: `${w}%`, height: `${h}%` }}>
          <div className="tap-me on-board absolute inset-0.5 rounded-lg" />
          <span className="absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-full bg-[#facc15] px-3 py-1 text-sm font-bold leading-none text-[#161921] shadow-md">Tap</span>
        </div>
      )}
    </div>
  );
}
