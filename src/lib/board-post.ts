import { allLegalMoves } from "@/game/moves";
import { applyMove, gameStatus, initialStateFromDesign, replayMoves } from "@/game/rules";
import type { Color, Design, GameState, Move } from "@/game/types";

/** What a list knows about a board in a post, before anyone looks at it. */
export interface BoardMeta {
  name: string;
  rows: number;
  cols: number;
  /** One move ends it, and whoever posted it asks for that move. */
  puzzle?: boolean;
  /** From a game of their own that isn't shared, so only players see its board. */
  own?: boolean;
  /** It plays by itself, from the board after `from` moves to the end of `moves`, seen from
   *  `side`: an awesome moment that player shared. */
  clip?: { from: number; side: Color };
}
/** A board as it stood at one moment of a game: the game, and the moves up to there, so the
 *  rules know everything that happened, such as what can still castle. */
export interface BoardPost { meta: BoardMeta; design: Design; moves: Move[] }

/** The longest game someone can post from. */
export const MOST_MOVES = 800;

export const isOver = (s: GameState) => gameStatus(s).kind !== "playing";

/** The board at that moment, or null when it can't be set up. */
export function boardAt(design: Design, moves: Move[], upTo = moves.length): GameState | null {
  try {
    const s = replayMoves(moves.slice(0, upTo), initialStateFromDesign(design));
    gameStatus(s);
    return s;
  } catch {
    return null;
  }
}

/** The moves that win at once for whoever's turn it is. */
export function winningMoves(s: GameState): Move[] {
  if (isOver(s)) return [];
  return allLegalMoves(s).filter((m) => {
    const after = gameStatus(applyMove(s, m));
    return "winner" in after && after.winner === s.turn;
  });
}

/** Where to begin when someone picks a finished game: the last moment with a move left to play. */
export function lastPlayable(design: Design, moves: Move[]): number {
  for (let n = moves.length; n > 0; n--) {
    const s = boardAt(design, moves, n);
    // Not halfway through a turn of two steps.
    if (s && !isOver(s) && !s.pendingHand) return n;
  }
  return 0;
}
