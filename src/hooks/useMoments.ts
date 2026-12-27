import { useCallback, useEffect, useRef, useState } from "react";
import { showingMs } from "@/hooks/useGame";
import { bestMoment, judge, statesOf, type Moment } from "@/game/moments";
import type { Color, Design, GameState } from "@/game/types";

/** How long "That was awesome!" stands on the board. */
const STAYS = 2200;

interface Kept {
  /** The board after every move. */
  states: GameState[];
  /** What was found for a turn of theirs, by how many moves had been played. */
  found: Map<number, Moment | null>;
  /** The best they heard about. The next one has to be better. */
  told: number;
}

/** Watches a game against the computer for awesome moments of `me`. `cheer` is set for a moment
 *  right after one, and `best` says which one to show when the game is over. */
export function useMoments(state: GameState, design: Design, me: Color, on: boolean) {
  const kept = useRef<Kept>({ states: [], found: new Map(), told: 0 });
  const [cheer, setCheer] = useState<Moment | null>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);

  useEffect(() => {
    if (!on) return;
    const k = kept.current;
    const n = state.history.length;
    const before = k.states[n - 1];
    // One move on. Anything else, such as a move taken back, starts from the moves themselves.
    if (n > 0 && k.states.length === n && before.history.at(-1) === state.history[n - 2]) k.states.push(state);
    else if (k.states[n] !== state || k.states.length !== n + 1) {
      k.states = statesOf(design, state.history);
      for (const ply of [...k.found.keys()]) if (ply > n) k.found.delete(ply);
      k.told = Math.max(0, ...[...k.found.values()].map((m) => m?.score ?? 0));
    }
    if (!n || state.pendingHand || state.history[n - 1].piece.color !== me) return;
    // Once the piece is there and what it took has gone. The computer may have answered by then.
    setTimeout(() => {
      if (!here.current || k.states[n] !== state) return;
      const it = judge(k.states, n);
      k.found.set(n, it);
      if (!it || it.score <= k.told) return;
      k.told = it.score;
      setCheer(it);
    }, showingMs(state, design, 0));
  }, [state, design, me, on]);

  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(null), STAYS);
    return () => clearTimeout(t);
  }, [cheer]);

  const best = useCallback(() => {
    const { states, found } = kept.current;
    if (!on || !states.length) return null;
    return bestMoment(states, me, (ply) => {
      if (!found.has(ply)) found.set(ply, judge(states, ply));
      return found.get(ply)!;
    });
  }, [me, on]);
  /** They went on playing, so it makes way. */
  const hush = useCallback(() => setCheer(null), []);
  return { cheer, hush, best };
}
