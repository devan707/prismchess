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

/** The last look back, so a finished game is only gone over once. */
let last: {
  history: Move[];
  result: Promise<LookBack>;
  part: number;
  listeners: Set<(part: number) => void>;
} | null = null;

/** Looks back over a finished game, or joins the look that's already on its way. */
export function lookBackOnce(
  design: Design,
  history: Move[],
  opts: { loser?: Color | null; onProgress?: (part: number) => void } = {},
): Promise<LookBack> {
  if (last?.history !== history) {
    const listeners = new Set<(part: number) => void>();
    const mine = { history, part: 0, listeners, result: null as unknown as Promise<LookBack> };
    mine.result = askLookBack(design, history, {
      loser: opts.loser,
      onProgress: (part) => {
        mine.part = part;
        for (const f of listeners) f(part);
      },
    });
    mine.result.catch(() => {
      if (last === mine) last = null;
    });
    last = mine;
  }
  if (opts.onProgress) {
    last!.listeners.add(opts.onProgress);
    opts.onProgress(last!.part);
  }
  return last!.result;
}
