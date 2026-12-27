/// <reference lib="webworker" />
/** Runs `lookBack` away from the page, so the screen stays quick. */
import { initialStateFromDesign } from "../rules";
import type { Color, Design, Move } from "../types";
import { lookBack, type LookBack } from "./look-back";

export type LookBackRequest = {
  design: Design;
  history: Move[];
  ms?: number;
  loser?: Color | null;
};
export type LookBackMessage =
  | { type: "progress"; part: number }
  | { type: "done"; result: LookBack }
  | { type: "failed"; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
const say = (m: LookBackMessage) => ctx.postMessage(m);

ctx.addEventListener("message", (ev: MessageEvent<LookBackRequest>) => {
  const { design, history, ms, loser } = ev.data;
  try {
    const result = lookBack(initialStateFromDesign(design), history, {
      ms,
      loser,
      onProgress: (done, total) => say({ type: "progress", part: done / total }),
    });
    say({ type: "done", result });
  } catch (e) {
    say({ type: "failed", message: e instanceof Error ? e.message : String(e) });
  }
});
