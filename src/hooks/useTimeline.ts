import { useMemo, useState } from "react";
import { initialStateFromDesign, replayMoves } from "@/game/rules";
import type { Design, GameState } from "@/game/types";

/** Looking back through a game. Shows the latest position until someone steps back, and
 *  again as soon as a new move is played or taken back. */
export function useTimeline(state: GameState, design: Design) {
  const last = state.history.length;
  const [stop, setStop] = useState<{ at: number; of: number } | null>(null);
  const at = stop && stop.of === last ? Math.min(stop.at, last) : last;
  const past = at < last;
  const shown = useMemo(
    () => (past ? replayMoves(state.history.slice(0, at), initialStateFromDesign(design)) : state),
    [past, at, state, design],
  );
  return {
    /** The position to draw. */
    shown,
    /** How many moves it holds, of how many. */
    at,
    last,
    past,
    go: (to: number) => setStop(to >= last ? null : { at: Math.max(0, to), of: last }),
  };
}
