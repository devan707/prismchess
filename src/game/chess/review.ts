/** Goes through a finished game of normal chess and rates every move. */
import { applyMove, gameStatus, initialStateFromDesign } from "../rules";
import { standardDesign } from "../standard";
import { allLegalMoves } from "../moves";
import type { Color, GameState, Move } from "../types";
import type { EngineAnswer, Score, Stockfish } from "./stockfish";
import { inBook } from "./book";
import { fromUci, toSan, toUci } from "./notation";
import { chanceFromScore, gameAccuracy, moveAccuracy, rateMove, RATINGS, type Rating } from "./rating";
import { isPlainGain, isSacrifice } from "./sacrifice";

export interface MoveReview {
  /** 0 is White's first move. */
  ply: number;
  color: Color;
  san: string;
  rating: Rating;
  accuracy: number;
  /** What the engine would have played. Same as the move itself when that was best.
   *  Null for a sound opening move. */
  best: { move: Move; san: string } | null;
  /** How the best line goes on, in normal notation, starting with the best move. */
  line: string[];
  /** The best line was a checkmate in this many moves. */
  missedMate?: number;
  /** The other side can now force checkmate in this many moves. */
  allowsMate?: number;
}

/** How a position stands, from White's side. */
export interface Standing {
  chance: number;
  score: Score;
}

export interface GameReview {
  moves: MoveReview[];
  /** One for the start and one after every move. */
  standings: Standing[];
  accuracy: Record<Color, number | null>;
  counts: Record<Color, Record<Rating, number>>;
  done: boolean;
}

const flip = (s: Score): Score =>
  s.mate !== undefined ? { mate: -s.mate } : { cp: -(s.cp ?? 0) };

function summary(moves: MoveReview[], standings: Standing[], done: boolean): GameReview {
  const chances = standings.map((s) => s.chance);
  const blank = () => Object.fromEntries(RATINGS.map((r) => [r, 0])) as Record<Rating, number>;
  const counts = { w: blank(), b: blank() };
  for (const m of moves) counts[m.color][m.rating]++;
  const of = (c: Color) => gameAccuracy(chances, moves.filter((m) => m.color === c));
  return { moves, standings, counts, accuracy: { w: of("w"), b: of("b") }, done };
}

export interface ReviewOptions {
  signal?: AbortSignal;
  /** Called after every move, with everything known so far. */
  onProgress?: (r: GameReview) => void;
  /** How hard to look at each position. */
  nodes?: number;
  ms?: number;
}

/** How many moves, counting both sides, count as the opening. */
const OPENING = 10;

const finished = new Map<string, GameReview>();

export async function reviewGame(
  engine: Stockfish,
  history: Move[],
  opts: ReviewOptions = {},
): Promise<GameReview> {
  const uci = history.map(toUci);
  const key = uci.join(" ");
  const known = finished.get(key);
  if (known) return known;

  const states: GameState[] = [initialStateFromDesign(standardDesign())];
  for (const m of history) states.push(applyMove(states[states.length - 1], m));

  const look = (ply: number, more = 1) =>
    engine.ask(
      {
        moves: uci.slice(0, ply),
        lines: 2,
        nodes: (opts.nodes ?? 150_000) * more,
        ms: (opts.ms ?? 600) * more,
      },
      opts.signal,
    );
  /** Null when the game is over there and nothing is left to ask. */
  const answerAt = async (ply: number, more?: number): Promise<EngineAnswer | null> =>
    ply === history.length && gameStatus(states[ply]).kind !== "playing" ? null : look(ply, more);

  const standingAt = (ply: number, a: EngineAnswer | null): Standing => {
    const s = states[ply];
    if (!a || a.lines.length === 0) {
      const over = gameStatus(s);
      if (over.kind === "checkmate") {
        return { chance: over.winner === "w" ? 1 : 0, score: { mate: 0 } };
      }
      return { chance: 0.5, score: { cp: 0 } };
    }
    const score = s.turn === "w" ? a.lines[0].score : flip(a.lines[0].score);
    return { chance: chanceFromScore(score), score };
  };

  // Book moves are the first ones of a game. After a new move the book is closed.
  let named = 0;
  while (named < uci.length && inBook(uci.slice(0, named + 1))) named++;

  const rate = (
    ply: number,
    before: EngineAnswer,
    after: Standing,
    earlier?: Standing,
  ): MoveReview => {
    const s = states[ply];
    const move = history[ply];
    const mine = (chance: number) => (s.turn === "w" ? chance : 1 - chance);
    const top = before.lines[0];
    const isBest = top?.move === uci[ply];
    const best = top ? chanceFromScore(top.score) : mine(after.chance);
    const played = isBest ? best : Math.min(best, mine(after.chance));
    const previous = ply > 0 ? history[ply - 1] : null;
    const nearlyBest = best - played < 0.02;
    const rating = rateMove({
      book: ply < named,
      before: earlier && mine(earlier.chance),
      best,
      played,
      second: before.lines[1] ? chanceFromScore(before.lines[1].score) : undefined,
      isBest,
      forced: allLegalMoves(s).length === 1,
      sacrifice: nearlyBest && isSacrifice(s, move),
      obvious:
        isPlainGain(s, move) ||
        (!!move.captured && !!previous?.captured && previous.to.r === move.to.r && previous.to.c === move.to.c),
    });
    // In the first moves many choices are equally sound, and naming one as better means little.
    const opening = rating === "book" || (!isBest && ply < OPENING && best - played < 0.03);
    const line: string[] = [];
    let at = s;
    for (const u of top?.pv.slice(0, 6) ?? []) {
      const m = fromUci(at, u);
      if (!m) break;
      line.push(toSan(at, m));
      at = applyMove(at, m);
    }
    const bestMove = top ? fromUci(s, top.move) : null;
    const theirMate = after.score.mate !== undefined ? (s.turn === "w" ? -after.score.mate : after.score.mate) : 0;
    return {
      ply,
      color: s.turn,
      san: toSan(s, move),
      rating: opening && rating === "good" ? "excellent" : rating,
      accuracy: moveAccuracy(best, played),
      best: opening ? null : bestMove && { move: bestMove, san: line[0] },
      line,
      missedMate: !isBest && (top?.score.mate ?? 0) > 0 && played < 1 ? top.score.mate : undefined,
      allowsMate: !isBest && theirMate > 0 && !((top?.score.mate ?? 0) < 0) ? theirMate : undefined,
    };
  };

  /**
   * After the engine's own first choice, the position is as good as it said it
   * would be. A shorter look from there sometimes misses that, and would put a dip
   * in the graph that never happened. A checkmate found there is always real.
   */
  const settle = (ply: number, before: EngineAnswer, after: Standing): Standing => {
    const top = before.lines[0];
    if (!top || top.move !== uci[ply] || after.score.mate !== undefined) return after;
    if (gameStatus(states[ply + 1]).kind !== "playing") return after;
    const promised = states[ply].turn === "w" ? top.score : flip(top.score);
    const chance = chanceFromScore(promised);
    const drop = states[ply].turn === "w" ? chance - after.chance : after.chance - chance;
    return drop > 0.03 ? { chance, score: promised } : after;
  };

  const answers: (EngineAnswer | null)[] = [await answerAt(0)];
  const standings: Standing[] = [standingAt(0, answers[0])];
  const moves: MoveReview[] = [];
  for (let ply = 0; ply < history.length; ply++) {
    answers.push(await answerAt(ply + 1));
    standings.push(settle(ply, answers[ply]!, standingAt(ply + 1, answers[ply + 1])));
    moves.push(rate(ply, answers[ply]!, standings[ply + 1], standings[ply - 1]));
    opts.onProgress?.(summary([...moves], [...standings], false));
  }
  // The big words deserve a second, longer look.
  for (const m of moves) {
    if (
      m.rating !== "brilliant" &&
      m.rating !== "great" &&
      m.rating !== "blunder" &&
      m.rating !== "miss"
    )
      continue;
    const before = await look(m.ply, 3);
    const after = standingAt(m.ply + 1, await answerAt(m.ply + 1, 3));
    moves[m.ply] = rate(m.ply, before, after, standings[m.ply - 1]);
  }
  const result = summary(moves, standings, true);
  finished.set(key, result);
  return result;
}
