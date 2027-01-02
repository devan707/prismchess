/// <reference lib="webworker" />
/** Plays practice games away from the page. Rests a little between games, so a phone stays quick and cool. */
import type { Design } from "../types";
import type { Learned } from "./learned";
import {
  canPractice,
  learnFrom,
  ownValues,
  Practice,
  practicePieces,
  randomFrom,
} from "./practice";
import type { Pair, Sample } from "./practice";

export type PracticeRequest =
  | { type: "start"; design: Design; seed: number }
  | { type: "game"; learned: Learned | null }
  | { type: "pair"; learned: Learned; old: Learned | null }
  | { type: "learn"; samples: Sample[]; from: Learned | null };
export type PracticeMessage =
  | { type: "ready" }
  | { type: "game"; sample: Sample; ms: number }
  | { type: "pair"; pair: Pair; ms: number }
  | { type: "learned"; learned: Learned }
  | { type: "failed"; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const say = (m: PracticeMessage) => ctx.postMessage(m);
let practice: Practice | null = null;

ctx.addEventListener("message", (ev: MessageEvent<PracticeRequest>) => {
  const q = ev.data;
  const t0 = performance.now();
  try {
    if (q.type === "start") {
      if (!canPractice(q.design)) throw new Error("unsupported");
      practice = new Practice(q.design, randomFrom(q.seed));
      return say({ type: "ready" });
    }
    if (!practice) throw new Error("Practice hasn't started");
    if (q.type === "learn") {
      const { design } = practice;
      const learned = learnFrom(q.samples, practicePieces(design), ownValues(design), q.from);
      return say({ type: "learned", learned });
    }
    const out =
      q.type === "game"
        ? { type: "game" as const, sample: practice.game(q.learned) }
        : { type: "pair" as const, pair: practice.pair(q.learned, q.old) };
    const ms = performance.now() - t0;
    setTimeout(() => say({ ...out, ms }), Math.min(150, ms * 0.15));
  } catch (e) {
    say({ type: "failed", message: e instanceof Error ? e.message : String(e) });
  }
});
