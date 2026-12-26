// Server-only. Work nobody has to wait for, such as a notice.
import { getRequest } from "@tanstack/react-start/server";

/** Lets `work` finish after the answer is out, and never fails it. */
export function afterAnswer(what: string, work: Promise<unknown>): void {
  const done = work.catch((e) => { console.warn(`[${what}] failed:`, (e as Error).message); });
  // The host stops a request's leftover work once the answer is out, unless it's told to wait.
  try {
    (getRequest() as Request & { waitUntil?: (work: Promise<unknown>) => void }).waitUntil?.(done);
  } catch {
    /* not in a request */
  }
}
