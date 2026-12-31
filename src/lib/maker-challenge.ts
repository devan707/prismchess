/** "Challenge the maker": a slow game for the player who made it. After a day anyone may take it. */

export const FOR_THE_MAKER_MS = 24 * 60 * 60 * 1000;

/** Kept with the game as a "system" event. */
export interface ForMaker { what: "challenge"; to: string; name: string }
const isForMaker = (p: unknown): p is ForMaker => (p as ForMaker | null)?.what === "challenge";

/** Who a game was meant for, if it was a challenge. */
export const meantFor = (events: { kind: string; payload: unknown }[]): ForMaker | null =>
  (events.find((e) => e.kind === "system" && isForMaker(e.payload))?.payload as ForMaker | undefined) ?? null;
