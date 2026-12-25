import type { Color, Design, Move } from "../types";
import type { LookBack } from "./look-back";
import type { LookBackMessage, LookBackRequest } from "./look-back.worker";

/** Long games get less time for each move, so the wait stays under about 20 seconds. */
const timeFor = (moves: number) =>
  Math.max(60, Math.min(150, Math.round(15000 / Math.max(1, moves))));

export function askLookBack(
  design: Design,
  history: Move[],
  opts: { loser?: Color | null; signal?: AbortSignal; onProgress?: (part: number) => void } = {},
): Promise<LookBack> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./look-back.worker.ts", import.meta.url), {
      type: "module",
    });
    const stop = (e: Error) => {
      worker.terminate();
      reject(e);
    };
    opts.signal?.addEventListener("abort", () => stop(new Error("stopped")), { once: true });
    worker.onerror = (ev) => stop(new Error(ev.message || "The review stopped"));
    worker.onmessage = (ev: MessageEvent<LookBackMessage>) => {
      const m = ev.data;
      if (m.type === "progress") opts.onProgress?.(m.part);
      else if (m.type === "failed") stop(new Error(m.message));
      else {
        worker.terminate();
        resolve(m.result);
      }
    };
    const msg: LookBackRequest = {
      design,
      history,
      ms: timeFor(history.length),
      loser: opts.loser,
    };
    worker.postMessage(JSON.parse(JSON.stringify(msg)));
  });
}
