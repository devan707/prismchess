import { useCallback, useEffect, useState } from "react";
import type { GameState } from "@/game/types";
import { preloadFx } from "./pictures";
import { planMove, type Cue, type MovePlan, type Motion } from "./plan";
import { useAnimations } from "./prefs";

export interface Run {
  id: number;
  cues: Cue[];
  ms: number;
  /** The next move is already here: stop showing pieces that have left. */
  quick?: boolean;
}
interface Track {
  state: GameState;
  seq: number;
  runs: Run[];
  motion: Record<string, Motion>;
}

const STILL: Record<string, Motion> = {};

function follow(track: Track, state: GameState, on: boolean): Track {
  const seq = track.seq + 1;
  const had = track.state.history.length;
  const has = state.history.length;
  // The same position again, such as a refresh from the server: let it finish.
  if (has === had && has > 0) return { ...track, state };
  const plan: MovePlan | null = on ? planMove(track.state, state) : null;
  if (!plan) return { state, seq, runs: [], motion: STILL };
  // A quick reply can come while the last attack is still playing. Its picture
  // finishes, but a captured piece never lingers over the new position.
  const runs: Run[] = track.runs.map((r) => ({ ...r, quick: true }));
  if (plan.cues.length) runs.push({ id: seq, cues: plan.cues, ms: plan.ms });
  return { state, seq, runs, motion: plan.motion };
}

/** Plays each move once, when the board goes forward by exactly one move. */
export function useMoveFx(state: GameState) {
  const on = useAnimations();
  const [track, setTrack] = useState<Track>(() => ({ state, seq: 0, runs: [], motion: STILL }));
  let now = track;
  if (track.state !== state) {
    // Set while rendering, so the first picture of the new position is already
    // right: https://react.dev/reference/react/useState#storing-information-from-previous-renders
    now = follow(track, state, on);
    setTrack(now);
  }

  useEffect(() => (on ? preloadFx(state) : undefined), [on, state.registry]); // eslint-disable-line react-hooks/exhaustive-deps

  // Switched off: forget the last move, or switching on again would replay it.
  useEffect(() => {
    if (!on) setTrack((t) => ({ ...t, runs: [], motion: STILL }));
  }, [on]);

  const done = useCallback(
    (id: number) => setTrack((t) => ({ ...t, runs: t.runs.filter((r) => r.id !== id) })),
    [],
  );
  return { runs: on ? now.runs : [], motion: on ? now.motion : STILL, seq: now.seq, done };
}
