import type { GameState } from "../types";
import { Brain, WEIGHTS, type Weights } from "./brain";
import { Rules } from "./core";
import { TUNABLE, type Learned } from "./learned";

/** The computer's judgement with what practice changed. */
export function weightsFor(learned: Learned | null): Weights {
  const w = { ...WEIGHTS };
  for (const k of TUNABLE) w[k] *= learned?.judgement[k] ?? 1;
  return w;
}

export function brainWith(state: GameState, learned: Learned | null, ttBits?: number): Brain {
  const b = new Brain(new Rules(state.rows, state.cols, state), weightsFor(learned), ttBits);
  b.coach(learned?.worth ?? {}, {}, 0);
  b.settle(learned?.place ?? {});
  return b;
}
