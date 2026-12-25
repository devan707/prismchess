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
 * - Now and then it walks into something deeper than it looks: the move is fine a few
 *   moves ahead and goes wrong after that.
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
  /** It never plays a move that already looks this many pawns worse at a quick look. This
   *  is what keeps a level from leaving a piece to be taken, also when far ahead or behind. */
  alert?: { depth: number; pawns: number };
  /** How often it plays a move that looks right as far as this depth and turns out to be
   *  a mistake, when the position has one. */
  slips?: { depth: number; share: number };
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

/** A score in pawns, with checkmate as a very large one. */
const inPawns = (s: Score) =>
  s.mate !== undefined ? (s.mate > 0 ? 30 : -30) : Math.max(-20, Math.min(20, (s.cp ?? 0) / 100));

/** Winning chance, and a little for material. Once a game is decided the chance hardly
 *  moves any more, so material and the way to checkmate count for more. */
function value(s: Score, decided: boolean): number {
  const step = decided ? 100 : 20;
  const cp =
    s.mate !== undefined
      ? s.mate > 0
        ? 3000 - s.mate * step
        : -3000 - s.mate * step
      : (s.cp ?? 0);
  return chanceFromScore(s) + Math.max(-3000, Math.min(3000, cp)) / (decided ? 1000 : 8000);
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
  if (s.history.length < 24) v += opening(s, m, piece);
  // Ahead, it likes to trade pieces. Behind, it keeps them.
  if (m.captured && worth(m.captured) >= 3 && worth(m.captured) === worth(piece))
    v += ahead > 0.15 ? 0.04 : ahead < -0.15 ? -0.03 : 0;
  return v;
}

/** The first dozen moves: bring the pieces out, take the center, castle. */
function opening(s: GameState, m: Move, piece: Piece): number {
  if (m.kind === "castle") return 0.12;
  if (m.captured || !m.from) return 0;
  const home = piece.color === "w" ? 0 : 7;
  const { c } = m.to;
  const edge = c === 0 || c === 7;
  switch (piece.id) {
    case "K":
      return -0.15;
    case "Q":
      return s.history.length < 12 ? -0.08 : 0;
    case "R":
      return edge || m.to.r !== home ? -0.12 : -0.05;
    case "N":
      return (m.from.r === home ? 0.05 : m.to.r === home ? -0.1 : -0.02) - (edge ? 0.06 : 0);
    case "B": {
      // Not in front of a center pawn that still has to move.
      const pawn = s.board[home === 0 ? 1 : 6][c];
      const blocks = (c === 3 || c === 4) && m.to.r === (home === 0 ? 2 : 5) && pawn?.id === "P";
      return (m.from.r === home ? 0.05 : m.to.r === home ? -0.1 : -0.02) - (blocks ? 0.08 : 0);
    }
    default:
      if (c === 3 || c === 4) return 0.04;
      return edge ? -0.06 : c === 1 || c === 6 ? -0.04 : 0;
  }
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
    // Not the oddities that open with an edge pawn.
    const odd = (move: string) => s.history.length < 5 && /^[ah][27]/.test(move);
    const known = bookMoves(s.history.map(toUci)).filter(
      (b) => (cost.get(b.move) ?? 1) < 0.04 && !odd(b.move),
    );
    let roll = random() * known.reduce((sum, b) => sum + Math.sqrt(b.weight), 0);
    for (const b of known) if ((roll -= Math.sqrt(b.weight)) < 0) return done(b.move);
  }

  const moves = new Map(allLegalMoves(s).map((m) => [toUci(m), m]));
  const last = s.history[s.history.length - 1];
  const chance = chanceFromScore(best.score);
  // Far ahead there is less to weigh up, so it sees further and gets on with winning.
  const won = chance > 0.9;
  const decided = won || chance < 0.1;
  // The first ten moves are the ones people know best.
  const calm = won ? 0.2 : decided || s.history.length < 20 ? 0.5 : 1;
  const depth = share(h.sight, random());
  const seen = lookAt(a, won ? depth + 3 : depth);

  // Only the queen, unless another piece is really the move.
  const oddPromotion = (move: string) =>
    move.length === 5 &&
    !move.endsWith("q") &&
    (move !== best.move || (cost.get(move.slice(0, 4) + "q") ?? 1) < 0.05);

  const quick = h.alert && lookAt(a, h.alert.depth);
  const quickBest = quick ? Math.max(...quick.map((l) => inPawns(l.score))) : 0;
  const ruledOut = new Set(
    quick?.filter((l) => quickBest - inPawns(l.score) > h.alert!.pawns).map((l) => l.move),
  );

  // Something free to take isn't passed over for a slip.
  const free = moves.get(best.move)?.captured;
  if (h.slips && !decided && !(free && worth(free) >= 3) && random() < h.slips.share) {
    const slip = trap(s, lookAt(a, h.slips.depth), moves, cost, h, ruledOut, chance, last);
    if (slip) return done(slip);
  }

  const danger = random() < (h.overlooks ?? 0) ? threatened(s) : null;
  const careless = random() < (h.careless ?? 0);
  const misses = random() < (h.misses ?? 0);

  let pick: string | null = null;
  let top = -Infinity;
  for (const line of seen) {
    const m = moves.get(line.move);
    if (!m || oddPromotion(line.move)) continue;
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
      value(score, decided) +
      manners(s, m, chance - 0.5, last) +
      h.taste * calm * (plan * 0.7 + mood);
    const allowed = (cost.get(line.move) ?? 0) <= h.worst && !ruledOut.has(line.move);
    if (v > top && (allowed || line.move === best.move)) {
      top = v;
      pick = line.move;
    }
  }
  return done(pick ?? best.move);
}

/** The best-looking move that turns out to be a mistake further on, if there is one. It
 *  never leaves a piece to be taken at once: that isn't hard to see. */
function trap(
  s: GameState,
  looks: EngineLine[],
  moves: Map<string, Move>,
  cost: Map<string, number>,
  h: Habits,
  ruledOut: Set<string>,
  chance: number,
  last: Move | undefined,
): string | null {
  const top = Math.max(...looks.map((l) => chanceFromScore(l.score)));
  let pick: string | null = null;
  let most = -Infinity;
  for (const l of looks) {
    const m = moves.get(l.move);
    const real = cost.get(l.move) ?? 0;
    if (!m || real < 0.08 || real > h.worst || ruledOut.has(l.move)) continue;
    if (top - chanceFromScore(l.score) > 0.08) continue;
    const v = value(l.score, false) + manners(s, m, chance - 0.5, last);
    if (v <= most) continue;
    const after = play(s, m);
    const hangs = after.board.some((row, r) =>
      row.some(
        (p, c) => p?.color === s.turn && p.id !== "P" && p.id !== "K" && winsOn(after, r, c) >= 2,
      ),
    );
    if (hangs) continue;
    most = v;
    pick = l.move;
  }
  return pick;
}
