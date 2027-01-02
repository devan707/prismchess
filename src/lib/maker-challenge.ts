/** "Challenge the maker": a game for the player who made it. At 3 days a move it's theirs for a day, and
 *  then anyone may take it. While they're online it can also be a game on the clock, right now. */
import { isFormer } from "@/lib/former";
import { isNpc } from "@/lib/npcs";
import { longTimeControl } from "@/lib/time-control";

export const FOR_THE_MAKER_MS = 24 * 60 * 60 * 1000;

/** For a game right now. */
export const LIVE_TIMES = ["5min", "10min", "15min"] as const;
export const SLOW_TIME = "3day";
export const CHALLENGE_TIMES = [...LIVE_TIMES, SLOW_TIME] as const;
export type ChallengeTime = (typeof CHALLENGE_TIMES)[number];
/** Nobody waits longer than this for an answer to a game right now. */
export const LIVE_ASK_MS = 30 * 60 * 1000;

/** Pages say every 2 minutes that somebody is there, so a bit longer than that means they left. */
export const HERE_EVERY_MS = 2 * 60 * 1000;
export const HERE_FOR_MS = 3 * 60 * 1000;
export const isHere = (seenAt: string | null | undefined, now = Date.now()): boolean => !!seenAt && now - Date.parse(seenAt) < HERE_FOR_MS;

/** Somebody who can take a challenge: a person who still has an account. */
export const canAsk = (id: string | null | undefined): id is string => !!id && !isFormer(id) && !isNpc(id);

/** What the maker reads. */
export const askLine = (game: string, time: string): string => time === SLOW_TIME
  ? `They want to play you at your game "${game}". 3 days a move.`
  : `They want to play you at your game "${game}" right now. ${longTimeControl(time)}.`;

/** Kept with the game as a "system" event. */
export interface ForMaker { what: "challenge"; to: string; name: string }
const isForMaker = (p: unknown): p is ForMaker => (p as ForMaker | null)?.what === "challenge";

/** Who a game was meant for, if it was a challenge. */
export const meantFor = (events: { kind: string; payload: unknown }[]): ForMaker | null =>
  (events.find((e) => e.kind === "system" && isForMaker(e.payload))?.payload as ForMaker | undefined) ?? null;
