/**
 * How Beginner, Easy and Medium choose a move: the way a person does.
 *
 * Stockfish looks at the position properly first, so the computer knows who is
 * ahead and what every move does to that. Then it plays with a person's limits:
 *
 * - It sees a certain number of moves ahead, some turns further than others. A
 *   move that looks fine that far and fails later is a mistake people make too.
 * - It has a taste of its own that lasts the whole game, so it keeps heading for
 *   the squares it likes and seems to follow a plan.
 * - The lowest levels overlook things in the ways beginners do: a piece of theirs
 *   that is under attack, a pawn that is protected, something free to take.
 *
 * Nothing is ever picked blindly, and what it does wrong always has a reason.
 */
import { allLegalMoves, applyMoveToState } from "../moves";
import type { Color, GameState, Move, Piece } from "../types";
import { bookMoves } from "./book";
import { toUci, worth } from "./notation";
import { chanceFromScore, rateMove, type Rating } from "./rating";
import { winsOn } from "./sacrifice";
import type { EngineAnswer, EngineLine, Score } from "./stockfish";

export interface Habits {
  /** How far it looks: depth, and how often it looks that far. */
  sight: [depth: number, share: number][];
  /** How much its own taste counts, in winning chances. */
  taste: number;
  /** The most a move may cost, in winning chances, once it has thought it over. */
  worst: number;
  /** It never plays a move that already looks this much worse at a quick look. This
   *  is what keeps a level from leaving a piece to be taken. */
  alert?: { depth: number; most: number };
  /** How many moves, counting both sides, it may know from the book. */
  book: number;
  /** How often it doesn't notice that a piece of its own is attacked. */
  overlooks?: number;
  /** How often it doesn't check whether the square it goes to is guarded. */
  careless?: number;
  /** How often it doesn't notice something free to take. */
  misses?: number;
}

/** What this opponent likes, from 0 to 1. The same all game, and different in the next. */
export type Taste = (piece: string, square: number) => number;

/** A new character for a new game. */
export function newTaste(random = Math.random): Taste {
  const seed = Math.floor(random() * 2 ** 31);
  return (piece, square) => {
    let h = seed ^ (piece.charCodeAt(0) * 0x9e3779b1) ^ (square * 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
  };
}

/** Winning chance, and a little for material, so a won game still gets won faster. */
function value(s: Score): number {
  const cp =
    s.mate !== undefined ? (s.mate > 0 ? 3000 - s.mate * 20 : -3000 - s.mate * 20) : (s.cp ?? 0);
  return chanceFromScore(s) + Math.max(-3000, Math.min(3000, cp)) / 8000;
}

/** Adds pawns to a score, for something it doesn't see. */
const asIf = (s: Score, pawns: number): Score =>
  s.mate !== undefined && s.mate < 0 && pawns > 0
    ? { cp: -300 }
    : s.cp === undefined
      ? s
      : { cp: s.cp + pawns * 100 };

/** Its ranking after looking `depth` ahead, or as far as it got. */
function lookAt(a: EngineAnswer, depth: number): EngineLine[] {
  for (let d = Math.min(depth, (a.looks?.length ?? 0) - 1); d > 0; d--) {
    if (a.looks?.[d]?.length) return a.looks[d];
  }
  return a.lines;
}

/** The piece of its own that would be lost if it did nothing, and what that costs. */
function threatened(s: GameState): { r: number; c: number; pawns: number } | null {
  const them: Color = s.turn === "w" ? "b" : "w";
  const passed = { ...s, turn: them, enPassant: null } as GameState;
  let worst: { r: number; c: number; pawns: number } | null = null;
  s.board.forEach((row, r) =>
    row.forEach((p, c) => {
      if (!p || p.color !== s.turn || p.id === "K" || p.id === "P") return;
      const pawns = winsOn(passed, r, c);
      if (pawns >= 2 && pawns > (worst?.pawns ?? 0)) worst = { r, c, pawns };
    }),
  );
  return worst;
}

const play = (s: GameState, m: Move): GameState => ({
  ...applyMoveToState(s, m),
  history: [...s.history, m],
});

function share(sight: Habits["sight"], roll: number): number {
  let left = roll * sight.reduce((sum, [, w]) => sum + w, 0);
  for (const [depth, w] of sight) if ((left -= w) < 0) return depth;
  return sight[sight.length - 1][0];
}

/** Small things anyone is taught, on top of what the engine says. */
function manners(s: GameState, m: Move, ahead: number, last: Move | undefined): number {
  const piece = m.piece as Piece;
  let v = 0;
  if (last?.captured && m.captured && last.to.r === m.to.r && last.to.c === m.to.c) v += 0.04;
  if (s.history.length < 24) {
    if (m.kind === "castle") v += 0.05;
    else if (piece.id === "K") v -= 0.06;
    if (piece.id === "Q" && !m.captured && s.history.length < 12) v -= 0.03;
    const home = piece.color === "w" ? 0 : 7;
    if ((piece.id === "N" || piece.id === "B") && m.from?.r === home && m.to.r !== home) v += 0.02;
  }
  // Ahead, it likes to trade pieces. Behind, it keeps them.
  if (m.captured && worth(m.captured) >= 3 && worth(m.captured) === worth(piece))
    v += ahead > 0.15 ? 0.04 : ahead < -0.15 ? -0.03 : 0;
  return v;
}

export interface Choice {
  move: string;
  /** What the move really is, on the review's scale. For tests, never for the player. */
  quality: Rating;
}

const costOf = (best: EngineLine, line: EngineLine) =>
  Math.max(0, chanceFromScore(best.score) - chanceFromScore(line.score));

export function chooseLikeAPerson(
  s: GameState,
  a: EngineAnswer,
  h: Habits,
  taste: Taste,
  random = Math.random,
): Choice | null {
  if (a.lines.length === 0) return null;
  const best = a.lines[0];
  const cost = new Map(a.lines.map((l) => [l.move, costOf(best, l)]));
  const done = (move: string): Choice => ({
    move,
    quality: rateMove({
      best: chanceFromScore(best.score),
      played: chanceFromScore(best.score) - (cost.get(move) ?? 0),
      isBest: move === best.move,
    }),
  });

  // An opening it knows. The engine has the last word, so no known trap is walked into.
  if (s.history.length < h.book) {
    const known = bookMoves(s.history.map(toUci)).filter((b) => (cost.get(b.move) ?? 1) < 0.04);
    let roll = random() * known.reduce((sum, b) => sum + Math.sqrt(b.weight), 0);
    for (const b of known) if ((roll -= Math.sqrt(b.weight)) < 0) return done(b.move);
  }

  const seen = lookAt(a, share(h.sight, random()));
  const moves = new Map(allLegalMoves(s).map((m) => [toUci(m), m]));
  const last = s.history[s.history.length - 1];
  const chance = chanceFromScore(best.score);
  // When the game is as good as decided there is less to weigh up.
  const calm = chance > 0.93 || chance < 0.07 ? 0.5 : 1;

  const quick = h.alert && lookAt(a, h.alert.depth);
  const quickBest = quick ? Math.max(...quick.map((l) => chanceFromScore(l.score))) : 0;
  const ruledOut = new Set(
    quick?.filter((l) => quickBest - chanceFromScore(l.score) > h.alert!.most).map((l) => l.move),
  );

  const danger = random() < (h.overlooks ?? 0) ? threatened(s) : null;
  const careless = random() < (h.careless ?? 0);
  const misses = random() < (h.misses ?? 0);

  let pick: string | null = null;
  let top = -Infinity;
  for (const line of seen) {
    const m = moves.get(line.move);
    if (!m) continue;
    let score = line.score;
    const recapture = !!last?.captured && last.to.r === m.to.r && last.to.c === m.to.c;
    if (danger || careless || (misses && m.captured && !recapture)) {
      const after = play(s, m);
      if (danger && !(m.from?.r === danger.r && m.from.c === danger.c)) {
        score = asIf(score, winsOn(after, danger.r, danger.c));
      }
      if (careless) score = asIf(score, winsOn(after, m.to.r, m.to.c));
      if (misses && m.captured && !recapture) {
        score = asIf(score, -Math.max(0, worth(m.captured) - winsOn(after, m.to.r, m.to.c)));
      }
    }
    const at = (q: { r: number; c: number }) => taste(m.piece.id, q.r * 8 + q.c);
    // Going where it likes to be counts, and so does leaving a square it likes.
    const plan = m.from ? at(m.to) - at(m.from) : 0;
    const mood = (random() + random() + random()) / 1.5 - 1;
    const v =
      value(score) + manners(s, m, chance - 0.5, last) + h.taste * calm * (plan * 0.7 + mood);
    const allowed = (cost.get(line.move) ?? 0) <= h.worst && !ruledOut.has(line.move);
    if (v > top && (allowed || line.move === best.move)) {
      top = v;
      pick = line.move;
    }
  }
  return done(pick ?? best.move);
}
