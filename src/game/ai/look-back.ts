/**
 * Looks back over a finished game of any variant and finds where it turned.
 *
 * Everything here comes from the rules and the computer's own search, never
 * from a language model, so the coach has facts to explain. Works for every
 * piece the computer can play.
 */
import { chanceFromScore } from "../chess/rating";
import { applyMove, gameStatus, outcomeOf } from "../rules";
import { allLegalMoves } from "../moves";
import type { Color, GameState, Move } from "../types";
import { MATE_NEAR, MATE } from "./brain";
import { DEFAULT_PLAYBOOK, setActivePlaybookSnapshot } from "./playbook";
import { Thinker } from "./think";

export interface Moment {
  /** 0 is the first move of the game. */
  ply: number;
  color: Color;
  played: Move;
  better: Move;
  /** How the better line goes on, starting with the better move. */
  line: Move[];
  /** Winning chances for the side that moved, 0 to 1: with the better move, and after the real one. */
  could: number;
  got: number;
  /** How many moves ahead the computer looked, counting both sides, where that's known. */
  depth?: number;
  /** Set when the better move led to checkmate, or the real one allowed it. Counted in moves of one side. */
  missedWin?: number;
  allowedLoss?: number;
}

export interface LookBack {
  /** White's winning chances at the start and after every move. */
  chances: number[];
  /** The moves that cost the most, biggest first. */
  moments: Moment[];
  /** The one the game turned on: the loser's costliest move while the game was still open. */
  turning: Moment | null;
  /** One side was already far ahead at the start, before anyone made a mistake. */
  unevenFor: Color | null;
  /** The best move found in each position of the game, where one was looked for. */
  best?: Array<Move | null>;
  done: boolean;
}

export interface LookBackOptions {
  /** Thinking time for each position, in milliseconds. */
  ms?: number;
  /** Fixed effort instead of time, for tests. */
  nodes?: number;
  /** Who lost, when the board doesn't show it, as after resigning. */
  loser?: Color | null;
  onProgress?: (done: number, total: number) => void;
}

/** A move that costs less than this isn't worth talking about. */
export const WORTH_NOTING = 0.12;
export const MOST_MOMENTS = 6;

interface Look {
  chance: number;
  move: Move | null;
  depth: number;
  line: Move[];
  /** Moves until checkmate, positive when the side to move wins. */
  mate?: number;
}

export function lookBack(start: GameState, history: Move[], opts: LookBackOptions = {}): LookBack {
  setActivePlaybookSnapshot(DEFAULT_PLAYBOOK);
  const thinker = new Thinker();
  const states = [start];
  for (const m of history) states.push(applyMove(states[states.length - 1], m));

  const look = (s: GameState, more = 1, details = false): Look => {
    const over = outcomeOf(gameStatus(s));
    if (over) {
      const chance = over.result === "draw" ? 0.5 : over.result === s.turn ? 1 : 0;
      return { chance, move: null, depth: 0, line: [] };
    }
    const nodes = opts.nodes ? opts.nodes * more : undefined;
    const t = thinker.choose(
      s,
      {
        ms: nodes ? 1e6 : (opts.ms ?? 150) * more,
        nodes,
        depth: 40,
        random: 0,
        wobble: 0,
        openingSpread: 0,
      },
      details,
    );
    if (!t?.move) return { chance: 0.5, move: null, depth: 0, line: [] };
    const mate =
      Math.abs(t.score) > MATE_NEAR
        ? Math.sign(t.score) * Math.max(1, Math.ceil((MATE - Math.abs(t.score)) / 2))
        : undefined;
    return {
      chance: chanceFromScore(mate !== undefined ? { mate } : { cp: t.score }),
      move: t.move,
      depth: t.depthReached,
      line: t.pv,
      mate,
    };
  };

  const steps = history.length + MOST_MOMENTS;
  let step = 0;
  const tick = () => opts.onProgress?.(++step, steps);

  const looks = states.map((s, i) => {
    const l = look(s);
    if (i < history.length) tick();
    return l;
  });
  const forWhite = (s: GameState, chance: number) => (s.turn === "w" ? chance : 1 - chance);
  const chances = looks.map((l, i) => forWhite(states[i], l.chance));

  /** What a move cost the side that made it. */
  const cost = (ply: number, before: Look, after: Look) => {
    const mover = states[ply].turn;
    const white = forWhite(states[ply + 1], after.chance);
    const got = Math.min(before.chance, mover === "w" ? white : 1 - white);
    return {
      got,
      lost: before.move && sameMove(before.move, history[ply]) ? 0 : before.chance - got,
    };
  };

  const suspects = history
    .map((_, ply) => ({ ply, lost: cost(ply, looks[ply], looks[ply + 1]).lost }))
    .filter((x) => x.lost >= WORTH_NOTING && allLegalMoves(states[x.ply]).length > 1)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, MOST_MOMENTS);

  const best = looks.map((l) => l.move);
  // A short look can be wrong, so anything we're going to say gets a much longer one.
  const moments: Moment[] = [];
  for (const { ply } of suspects) {
    const before = look(states[ply], 6, true);
    const after = look(states[ply + 1], 6);
    tick();
    const { got, lost } = cost(ply, before, after);
    best[ply] = before.move ?? best[ply];
    if (lost < WORTH_NOTING || !before.move) continue;
    const theirs =
      after.mate !== undefined
        ? states[ply + 1].turn === states[ply].turn
          ? -after.mate
          : after.mate
        : 0;
    moments.push({
      ply,
      color: states[ply].turn,
      played: history[ply],
      better: before.move,
      line: before.line.length ? before.line.slice(0, 6) : [before.move],
      could: before.chance,
      got,
      depth: before.depth,
      missedWin: before.mate !== undefined && before.mate > 0 ? before.mate : undefined,
      allowedLoss:
        theirs > 0 && !(before.mate !== undefined && before.mate < 0) ? theirs : undefined,
    });
  }
  moments.sort((a, b) => b.could - b.got - (a.could - a.got));
  opts.onProgress?.(steps, steps);

  const first = chances[0];
  return {
    chances,
    moments,
    turning: turningPoint(moments, opts.loser ?? loserOnBoard(states[states.length - 1])),
    unevenFor: first > 0.85 ? "w" : first < 0.15 ? "b" : null,
    best,
    done: true,
  };
}

/** The loser's costliest move while the game was still open. `moments` come costliest first. */
export const turningPoint = (moments: Moment[], loser: Color | null): Moment | null =>
  moments.find((m) => m.color === loser && m.could >= 0.35) ?? null;

/** Who lost, going by the board. A game somebody resigned doesn't show there. */
export function loserOnBoard(end: GameState): Color | null {
  const over = outcomeOf(gameStatus(end));
  return !over || over.result === "draw" ? null : over.result === "w" ? "b" : "w";
}

const sameSquare = (a?: { r: number; c: number } | null, b?: { r: number; c: number } | null) =>
  (!a && !b) || (!!a && !!b && a.r === b.r && a.c === b.c);
export const sameMove = (a: Move, b: Move) =>
  sameSquare(a.from, b.from) &&
  sameSquare(a.to, b.to) &&
  (a.kind ?? "normal") === (b.kind ?? "normal") &&
  a.promotion === b.promotion &&
  a.dropPieceId === b.dropPieceId &&
  a.resurrectPieceId === b.resurrectPieceId &&
  (a.kind !== "rotate" || a.face === b.face);
