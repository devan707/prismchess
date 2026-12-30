import { isFirst } from "./big";
import { findRoyals } from "./board";
import { allLegalMoves, applyMoveToState, inCheck } from "./moves";
import { getPiecePoints, ROYAL_OR_FIXTURE_IDS } from "./pieceValue";
import { applyMove, gameStatus, initialStateFromDesign } from "./rules";
import type { Color, Design, GameState, Move, PieceId } from "./types";

/** Why a turn was awesome. The words for it are in lib/moment-words.ts. */
export type Why =
  /** A small piece took one worth far more. */
  | { kind: "took"; by: PieceId; what: PieceId }
  /** One turn took several pieces. */
  | { kind: "many"; by: PieceId; n: number }
  /** An enemy piece now plays for them. */
  | { kind: "turned"; what: PieceId }
  /** They lost a big piece, and won one or two turns later. */
  | { kind: "fell"; what: PieceId; turns: 1 | 2 }
  /** They were far behind, and won. */
  | { kind: "behind"; points: number };

export interface Moment {
  /** The moves up to and with the one that did it. */
  ply: number;
  why: Why;
  score: number;
}

/** In points: a pawn is 1, a queen 9. How much more than the piece itself it has to take. */
const FAR_MORE = 6;
/** And what has to be left of that after the best answer. A trade isn't awesome. */
const KEPT = 5;
/** The biggest piece among several. Two pawns at once are nothing special. */
const BIG = 7;
/** What was gone right before a win. */
const FELL = 5;
/** How far behind a winner once was. */
const BEHIND = 8;
/** So a win from there always comes before a capture. */
const WINS = 100;
/** Someone who loses this many moves later wasn't doing well. */
const TOO_SOON = 6;

const worth = (s: GameState, id: PieceId) => (ROYAL_OR_FIXTURE_IDS.has(id) ? 0 : getPiecePoints(id, s.registry[id]));

/** How far ahead `me` is, with the pieces still to be put on the board. */
function ahead(s: GameState, me: Color): number {
  let sum = 0;
  for (const row of s.board) for (const p of row) if (p && isFirst(p)) sum += (p.color === me ? 1 : -1) * worth(s, p.id);
  for (const c of ["w", "b"] as const)
    for (const [id, n] of Object.entries(s.reserves[c] ?? {})) sum += (c === me ? n : -n) * worth(s, id);
  return sum;
}

/** Who has won on the board, if anyone. */
function winnerOf(s: GameState): Color | null {
  const now = gameStatus(s);
  return "winner" in now ? now.winner : null;
}

/** The most the other side can take back at once, or null when it can win at once. */
function answer(s: GameState, me: Color, now = ahead(s, me), halfway = false): number | null {
  let most = 0;
  for (const m of allLegalMoves(s)) {
    const next = applyMoveToState(s, m);
    if (!s.kingless?.[me] && !findRoyals(next, me).length) return null;
    // Only a move that gives check can win, so only those are looked at closely.
    if (next.turn === me) {
      if ((inCheck(next, me) || s.rules || s.kingless) && winnerOf(applyMove(s, m))) return null;
    } else if (!halfway) {
      // The first of two steps in one turn.
      const rest = answer(applyMove(s, m), me, now, true);
      if (rest === null) return null;
      most = Math.max(most, rest);
    }
    most = Math.max(most, now - ahead(next, me));
  }
  return most;
}

/** Where the turn that ended with this many moves began. */
function startOf(states: GameState[], ply: number): number {
  const who = states[ply].history[ply - 1].piece.color;
  let at = ply - 1;
  while (at > 0 && states[at].turn === who && states[at].pendingHand) at--;
  return at;
}

/** Whether the turn that just ended was awesome for whoever played it. `states` has the board
 *  after every move, the start first. Looks back at the game and one answer ahead, so it can be
 *  asked while the game goes on, on any phone. */
export function judge(states: GameState[], ply = states.length - 1): Moment | null {
  const now = states[ply];
  const move = now?.history[ply - 1];
  if (!move || now.pendingHand) return null;
  const me = move.piece.color;
  const from = startOf(states, ply);
  const over = gameStatus(now).kind !== "playing";
  const won = over && winnerOf(now) === me;
  if (over && !won) return null;
  return (won ? theWin(states, ply, from, me) : null) ?? theTurn(states, ply, from, me, move, won);
}

/** A win that didn't look like one. */
function theWin(states: GameState[], ply: number, from: number, me: Color): Moment | null {
  const before = ahead(states[from], me);
  // Their answer to the turn before this one, and to the one before that.
  let end = from;
  for (const turns of [1, 2] as const) {
    if (end < 2) break;
    const theirs = startOf(states, end);
    if (theirs < 1) break;
    const mine = startOf(states, theirs);
    const gone = ahead(states[mine], me) - before;
    const what = biggest(states[end], me);
    if (what && worth(states[end], what) >= FELL && gone >= FELL) return { ply, why: { kind: "fell", what, turns }, score: WINS + 50 + gone };
    end = mine;
  }
  // Counted after their own turns, or the middle of every trade would look like trouble.
  const start = ahead(states[0], me);
  let worst = 0;
  for (let i = 1; i <= from; i++) {
    if (states[i].turn === me || states[i].pendingHand) continue;
    const points = ahead(states[i], me);
    worst = Math.min(worst, Math.max(points, points - start));
  }
  const points = Math.round(-worst);
  return points >= BEHIND ? { ply, why: { kind: "behind", points }, score: WINS + points } : null;
}

/** The biggest piece of theirs that the last turn took. */
function biggest(s: GameState, whose: Color): PieceId | null {
  const lost = (s.taken ?? []).filter((t) => t.piece.color === whose && !s.registry[t.piece.id]?.royal).map((t) => t.piece.id);
  return lost.sort((a, b) => worth(s, b) - worth(s, a))[0] ?? null;
}

/** What one turn did. */
function theTurn(states: GameState[], ply: number, from: number, me: Color, move: Move, won: boolean): Moment | null {
  const now = states[ply];
  const by = move.piece.id;
  const big = (id: PieceId) => now.registry[id]?.special === "juggernaut";
  const took = (now.taken ?? []).filter((t) => t.piece.color !== me).map((t) => t.piece.id);
  // A Juggernaut stands on two squares and is one piece.
  const halves = took.filter(big).length;
  const n = took.length - Math.floor(halves / 2);
  const most = Math.max(0, ...took.map((id) => worth(now, id) * (big(id) && halves > 1 ? 2 : 1)));
  const what = took.sort((a, b) => worth(now, b) - worth(now, a))[0];
  const turned = move.kind === "powerTurn" && move.target ? [move.target] : move.kind === "bite" && move.resurrectPieceId ? [{ id: move.resurrectPieceId, color: me }] : now.history.slice(from, ply).flatMap((m) => m.turned ?? []).filter((t) => t.piece.color === me).map((t) => t.piece);
  const joined = turned.map((p) => p.id).sort((a, b) => worth(now, b) - worth(now, a))[0];

  const why: Why | null = n >= 2 && most >= BIG ? { kind: "many", by, n }
    : joined && worth(now, joined) >= BIG ? { kind: "turned", what: joined }
    // A king is always worth more than what it takes, and mostly it just had to.
    : n === 1 && !now.registry[by]?.royal && most - worth(now, by) >= FAR_MORE ? { kind: "took", by, what }
    : null;
  if (!why) return null;

  const promoted = now.history.slice(from, ply).reduce((sum, m) => sum + (m.promotion ? worth(now, m.promotion) - worth(now, m.piece.id) : 0), 0);
  const points = ahead(now, me);
  // Taking back what was just taken from them is a trade.
  const lost = from ? Math.max(0, ahead(states[startOf(states, from)], me) - ahead(states[from], me)) : 0;
  const gain = points - ahead(states[from], me) - promoted - lost;
  if (gain < KEPT) return null;
  const back = won ? 0 : answer(now, me, points);
  if (back === null || gain - back < KEPT) return null;
  return { ply, why, score: gain - back };
}

/** The board after every move, the start first. */
export function statesOf(design: Design, moves: Move[]): GameState[] {
  const states = [initialStateFromDesign(design)];
  for (const m of moves) states.push(applyMove(states[states.length - 1], m));
  return states;
}

/** The one moment of a finished game that is worth showing, or null: most games have none.
 *  `found` is asked for each of their turns, for a game that was already looked at while it went on. */
export function bestMoment(states: GameState[], me: Color, found: (ply: number) => Moment | null = (ply) => judge(states, ply)): Moment | null {
  const last = states.length - 1;
  const winner = last > 0 ? winnerOf(states[last]) : null;
  let best: Moment | null = null;
  for (let ply = 1; ply <= last; ply++) {
    if (states[ply].history[ply - 1].piece.color !== me) continue;
    if (winner && winner !== me && last - ply <= TOO_SOON) break;
    const it = found(ply);
    // The first of two as good: that's the one they heard about while playing.
    if (it && it.score > (best?.score ?? 0)) best = it;
  }
  return best;
}

/** Where its clip starts: two turns before the one it's about, so people see how it came. */
export function clipStart(states: GameState[], { ply, why }: Pick<Moment, "ply" | "why">): number {
  // The loss has to be in it.
  const turns = why.kind === "fell" ? why.turns + 2 : 3;
  let at = ply;
  for (let n = 0; n < turns && at > 0; n++) at = startOf(states, at);
  return at;
}
