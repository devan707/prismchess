import { useCallback, useEffect, useRef, useState } from "react";
import { gameStatus } from "@/game/rules";
import type { GameState } from "@/game/types";
import { sfx } from "@/lib/sfx";
import { exitNeeds, chosenExit, soundsFor } from "./catalog";
import { pieces, preloadFx } from "./pictures";
import { planMove, soundsOf, type Cue, type Motion, type SoundCue } from "./plan";
import { useAnimations } from "./prefs";
import type { CaptureStyle } from "./types";

export interface Run {
  id: number;
  cues: Cue[];
  ms: number;
  /** The next move is already here: stop showing pieces that have left. */
  quick?: boolean;
}
/** Which move a piece is arriving with. */
type Arrival = Motion & { seq: number };
interface Track {
  state: GameState;
  seq: number;
  runs: Run[];
  motion: Record<string, Arrival>;
  /** For the move that brought us here. Null when it wasn't one move. */
  sounds: SoundCue[] | null;
}

const STILL: Record<string, Arrival> = {};
const BASICS = ["move", "capture", "check", "checkmate"] as const;

function follow(track: Track, state: GameState, on: boolean, style?: CaptureStyle): Track {
  const seq = track.seq + 1;
  const had = track.state.history.length;
  const has = state.history.length;
  // The same position again, such as a refresh from the server: let it finish.
  if (has === had && has > 0) return { ...track, state };
  const plan = planMove(track.state, state, style);
  const sounds = soundsOf(track.state, state, plan, on);
  if (!plan || !on) return { state, seq, runs: [], motion: STILL, sounds };
  // A quick reply can come while the last attack is still playing. Its picture
  // finishes, but a captured piece never lingers over the new position.
  const runs: Run[] = track.runs.map((r) => ({ ...r, quick: true }));
  if (plan.cues.length) runs.push({ id: seq, cues: plan.cues, ms: plan.ms });
  const motion: Record<string, Arrival> = {};
  // The other side can answer at once. The piece that was on its way gets there all the same,
  // instead of jumping to its square.
  for (const [key, m] of Object.entries(track.motion)) {
    const [r, c] = key.split(",").map(Number);
    const was = track.state.board[r][c];
    const is = state.board[r][c];
    if (m.seq === track.seq && was && is && was.id === is.id && was.color === is.color)
      motion[key] = m;
  }
  for (const [key, m] of Object.entries(plan.motion)) motion[key] = { ...m, seq };
  return { state, seq, runs, motion, sounds };
}

/** Plays each move once, picture and sound, when the board goes forward by
 *  exactly one move. `quiet` is for a second board that shows the same game.
 *  `style` is the maker's pick for every capture in this game. */
export function useMoveFx(state: GameState, quiet = false, style?: CaptureStyle) {
  const on = useAnimations();
  const [track, setTrack] = useState<Track>(() => ({
    state,
    seq: 0,
    runs: [],
    motion: STILL,
    sounds: null,
  }));
  let now = track;
  if (track.state !== state) {
    // Set while rendering, so the first picture of the new position is already
    // right: https://react.dev/reference/react/useState#storing-information-from-previous-renders
    now = follow(track, state, on, style);
    setTrack(now);
  }

  useEffect(() => (on ? preloadFx(state, style) : undefined), [on, state.registry, style]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (quiet) return;
    sfx.load([...BASICS, ...pieces(state).flatMap(soundsFor)]);
    if (!state.standard) sfx.load(["fall"]);
    const all = exitNeeds(chosenExit(undefined, style))?.sound;
    if (all) sfx.load([all]);
  }, [quiet, state.registry, style]); // eslint-disable-line react-hooks/exhaustive-deps

  const heard = useRef(0);
  useEffect(() => {
    if (quiet || heard.current === now.seq) return;
    heard.current = now.seq;
    if (!now.sounds) return sfx.cancel();
    let last = 0;
    for (const s of now.sounds) {
      sfx.play(s.name, s.delay);
      last = s.delay;
    }
    const st = gameStatus(now.state);
    if (st.kind === "checkmate" || st.kind === "royal-loss") sfx.play("checkmate", last + 180);
    else if (st.kind === "playing" && st.check) sfx.play("check", last + 180);
  }, [quiet, now]);

  // Switched off: forget the last move, or switching on again would replay it.
  useEffect(() => {
    if (!on) setTrack((t) => ({ ...t, runs: [], motion: STILL }));
  }, [on]);

  const done = useCallback(
    (id: number) => setTrack((t) => ({ ...t, runs: t.runs.filter((r) => r.id !== id) })),
    [],
  );
  return { runs: on ? now.runs : [], motion: on ? now.motion : STILL, done };
}
