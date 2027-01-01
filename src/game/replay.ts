import { sameMove } from "@/game/ai/look-back";
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, outcomeOf } from "@/game/rules";
import type { Color, Design, GameState, Move } from "@/game/types";

/** Nobody plays this many turns against the computer. */
const MOST = 600;

/** The same words whatever order they're in. Saving a game drops what's empty. */
const plain = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(plain)
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== null).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, plain(x)]))
      : v;
const words = ({ turned: _t, ...m }: Move) => JSON.stringify(plain(m));

/** Plays a saved game again by the rules. Null when a move in it can't be played. */
export function replay(design: Design, moves: Move[]): GameState | null {
  if (!Array.isArray(moves) || !moves.length || moves.length > MOST) return null;
  try {
    let s = initialStateFromDesign(design);
    for (const m of moves) {
      // Only what this piece can do, which is much quicker than everything everybody can.
      const could = (m.from && !s.pendingHand ? legalMovesFrom(s, m.from) : allLegalMoves(s)).filter((l) => sameMove(l, m));
      if (!could.length) return null;
      // Two ways to the same square differ in what else they do.
      const said = could.length > 1 ? words(m) : "";
      s = applyMove(s, could.find((l) => words(l) === said) ?? could[0]!);
    }
    return s;
  } catch {
    return null;
  }
}

export interface Claim { design: Design; moves: Move[]; human: Color; result: Color | "draw"; reason: string; /** How many moves it says it had. */ plies: number }

/** Whether a game against the computer went the way it says. Its own end decides who won. Giving up or running
 *  out of time never wins: nobody can see those again. */
export function wentLikeThat({ design, moves, human, result, reason, plies }: Claim): boolean {
  if (!Array.isArray(moves) || plies !== moves.length) return false;
  const end = replay(design, moves);
  if (!end) return false;
  const was = outcomeOf(gameStatus(end));
  if (was) return was.result === result && was.reason === reason;
  if (reason === "resign" || reason === "timeout") return result !== "draw" && result !== human;
  return (reason === "draw_agreed" || reason === "timeout_draw") && result === "draw";
}
