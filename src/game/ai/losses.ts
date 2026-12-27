/**
 * What the computer remembers from the games it lost.
 *
 * After a loss it looks back with more time than it had in the game, and keeps
 * the better move for each of its own positions. When a player tries the same
 * thing again, it knows what to do that far, and one more loss teaches it the
 * next part. Positions are matched exactly, so nothing leaks into other ones.
 */
import { allLegalMoves } from "../moves";
import { applyMove, positionKey } from "../rules";
import type { Color, GameState, Move } from "../types";
import { sameMove, type LookBack } from "./look-back";

/** Position to better move, and after a "!" the move that lost. */
export type Replies = Record<string, string>;
/** Oldest go first. Enough for about twenty lost games. */
const MOST = 1000;

/** A short name for a position. Two different ones match less than once in a trillion. */
export function replyKey(s: GameState): string {
  const text = positionKey(s) + (s.pendingHand ? "+" : "");
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const at = (q?: { r: number; c: number } | null) => (q ? `${q.r},${q.c}` : "-");
export const moveCode = (m: Move): string =>
  [
    at(m.from),
    at(m.to),
    m.kind ?? "normal",
    m.promotion ?? "",
    m.dropPieceId ?? "",
    m.resurrectPieceId ?? "",
    m.shapeshiftTo ?? "",
  ]
    .join("/")
    .replace(/\/+$/, "");

/** What one lost game taught the side that lost it. */
export function repliesFrom(
  start: GameState,
  history: Move[],
  look: LookBack,
  loser: Color,
): Replies {
  const out: Replies = {};
  let s = start;
  history.forEach((played, ply) => {
    const better = look.best?.[ply];
    if (s.turn === loser && better) {
      const lost = look.moments.some((m) => m.ply === ply);
      out[replyKey(s)] =
        moveCode(better) + (lost && !sameMove(better, played) ? `!${moveCode(played)}` : "");
    }
    s = applyMove(s, played);
  });
  return out;
}

export function addReplies(old: Replies | undefined, more: Replies): Replies {
  const all = { ...old };
  for (const k of Object.keys(more)) delete all[k];
  const kept = Object.entries({ ...all, ...more }).slice(-MOST);
  return Object.fromEntries(kept);
}

/** The better move and the losing one, if the computer has been in this position before. */
export function recall(
  replies: Replies | undefined,
  s: GameState,
  legal = allLegalMoves(s),
): { better: Move; bad: string | null } | null {
  const known = replies?.[replyKey(s)];
  if (!known) return null;
  const [code, bad] = known.split("!");
  const better = legal.find((m) => moveCode(m) === code);
  return better ? { better, bad: bad ?? null } : null;
}
