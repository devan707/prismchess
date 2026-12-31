/** Saves a yes to new terms, also on a phone whose connection has just woken up: a save that gets no
 *  answer or fails is tried once more by itself. Saving twice does no harm. */

export interface TermsYes { tos_version: string; privacy_version: string; /** What went wrong before this one got through. */ after?: string }

export const ANSWER_MS = 10_000;
const TRIES = 2;
/** Why the last one failed, for the next try, which may be on another visit. */
const WHY_KEY = "pc:termsFailed";

const why = {
  get: () => { try { return localStorage.getItem(WHY_KEY) ?? undefined; } catch { return undefined; } },
  set: (v: string | null) => { try { if (v === null) localStorage.removeItem(WHY_KEY); else localStorage.setItem(WHY_KEY, v); } catch { /* storage blocked */ } },
};

async function inTime<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(stop.signal),
      new Promise<never>((_, no) => { timer = setTimeout(() => { no(new Error("No answer in time")); stop.abort(); }, ms); }),
    ]);
  } finally { clearTimeout(timer); }
}

/** `signInAgain` runs when the server didn't know who it was. Throws when nothing worked. */
export async function saveTerms(yes: Omit<TermsYes, "after">, save: (data: TermsYes, signal: AbortSignal) => Promise<unknown>, signInAgain: () => Promise<unknown>, ms = ANSWER_MS): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      const after = why.get();
      await inTime(ms, (signal) => save(after ? { ...yes, after } : yes, signal));
      why.set(null);
      return;
    } catch (e) {
      const said = String((e as Error)?.message ?? e).slice(0, 120) || "No reason given";
      why.set(said);
      if (i >= TRIES) throw e;
      if (/^Unauthorized/.test(said)) await inTime(ms, signInAgain).catch(() => { /* the next try says so */ });
    }
  }
}
