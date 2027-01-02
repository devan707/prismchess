/**
 * Turns "it's my move, at this level" into a move.
 *
 * Levels
 *   easy    looks two moves ahead and plays a random move one time in three.
 *           It also steers its last pieces away from getting stuck and from
 *           repeating, because beginners who were winning kept ending in a draw.
 *   medium  sees short tactics and takes what is free, but its judgement
 *           wobbles, so a careful player can beat it.
 *   hard    everything the engine has, within a time limit.
 *
 * Easy and medium are limited by depth, not time, so they play the same on a
 * slow phone as on a fast laptop.
 */
import type { Difficulty, GameState, Move } from "../types";
import { allLegalMoves, applyMoveToState, inCheck } from "../moves";
import { applyMove, drawReason } from "../rules";
import { Brain, MATE_NEAR, type Limits } from "./brain";
import { pieceIdsFrom } from "../powers";
import { Rules, coreSupports, matchMove } from "./core";
import { moveCode, recall } from "./losses";
import { getActivePlaybook, type Playbook } from "./playbook";
import { fromPlaybook } from "./learned";
import type { CandidateAnalysis } from "./safety";
import type { SearchResult } from "./search";
import { weightsFor } from "./trained-brain";

export interface Level extends Limits {
  /** Chance of simply playing any safe-looking legal move. */
  random: number;
  /** Judgement error in centipawns, added to every move's score. */
  wobble: number;
  /** For the first few turns, choose freely among moves this close to the best. */
  openingSpread: number;
}

/** Being stuck: worse than losing pieces, better than checkmate. */
const STUCK = -20000;

export function levelFor(state: GameState, d: Difficulty): Level {
  const area = state.rows * state.cols;
  if (d === "easy") {
    const mine = countSide(state);
    return {
      ms: 700,
      depth: mine <= 2 ? 4 : 2,
      exactRoot: true,
      stuck: STUCK,
      random: 0.35,
      wobble: 250,
      openingSpread: 0,
    };
  }
  if (d === "medium") {
    return { ms: 1200, depth: 2, exactRoot: true, random: 0, wobble: 120, openingSpread: 0 };
  }
  return { ms: area > 64 ? 3000 : 2500, depth: 40, random: 0, wobble: 0, openingSpread: 14 };
}

function countSide(state: GameState): number {
  let n = 0;
  for (const row of state.board) for (const p of row) if (p && p.color === state.turn) n++;
  return n;
}

export class Thinker {
  private brain: Brain | null = null;
  private key = "";

  /** Null when the fast engine can't handle this position; the caller then uses the older search. */
  choose(state: GameState, level: Level, wantDetails = false): SearchResult | null {
    let legal: Move[];
    try {
      legal = allLegalMoves(state);
    } catch {
      return null;
    }
    if (legal.length === 0 || !coreSupports(state)) return null;
    const brain = this.brainFor(state, getActivePlaybook());
    const R = brain.R;
    const map = new Map<number, Move>();
    // It lost from here before. The quick levels play the better move it found afterward. With
    // all its time it sees further than that look did, so there it only rules out what lost.
    const known = recall(getActivePlaybook().replies, state, legal);
    const strong = level.ms > 2000;
    const allowed = (m: number) => {
      const x = matchMove(m, legal, R);
      if (!x || (known && !strong && x !== known.better)) return false;
      if (known?.bad && strong && moveCode(x) === known.bad) return false;
      map.set(m, x);
      return true;
    };

    const spread = level.openingSpread > 0 && state.history.length < 8;
    const t = brain.think(
      state,
      {
        ms: spread ? level.ms * 0.5 : level.ms,
        depth: spread ? Math.min(level.depth, 6) : level.depth,
        nodes: level.nodes,
        exactRoot: level.exactRoot || spread,
        stuck: level.stuck,
        draws: (m) => drawReason(applyMove(state, map.get(m)!)) !== null,
      },
      allowed,
    );
    if (t.moves.length === 0) return null;

    const best = t.moves[0].score;
    let pick = t.moves[0];
    if (spread) {
      const near = t.moves.filter((x) => x.score >= best - level.openingSpread);
      pick = near[Math.floor(Math.random() * near.length)];
    }
    if (level.wobble > 0 && Math.abs(best) < MATE_NEAR && best > STUCK / 2) {
      let top = -Infinity;
      for (const x of t.moves) {
        // Two dice, so big misjudgements are rare and small ones common.
        const s = x.score + (Math.random() + Math.random() - 1) * level.wobble * 2;
        if (s > top) {
          top = s;
          pick = x;
        }
      }
    }
    if (level.random > 0 && Math.random() < level.random) {
      const free = t.moves.filter(
        (x) => !(level.stuck && x.score < STUCK / 2 && x.score > STUCK * 1.5),
      );
      if (free.length) pick = free[Math.floor(Math.random() * free.length)];
    }
    const move = map.get(pick.m);
    if (!move) return null;
    brain.pos.load(state);
    brain.played(pick.m);

    return {
      move,
      depthReached: t.depth,
      score: pick.score,
      nodes: t.nodes,
      elapsedMs: Math.round(t.ms),
      tt: { hits: 0, stores: 0, cutoffs: 0, collisions: 0, fillPct: 0, size: 0 },
      pv: wantDetails ? this.line(state, brain, pick.m) : [],
      candidates: wantDetails
        ? t.moves.slice(0, 8).map((x) => describe(state, map.get(x.m)!, x.score, x === pick))
        : [],
    };
  }

  private brainFor(state: GameState, pb: Playbook): Brain {
    // What practice proved counts before lessons from old chats, which stay saved.
    const known = pb.trained ?? fromPlaybook(pb);
    const met = new Set([
      ...(state.startingPieceIds ?? []),
      ...state.board.flat().map((p) => p?.id ?? ""),
    ]);
    // Counted from the start, so the computer keeps its thoughts when one of them turns up.
    for (const id of met) for (const more of pieceIdsFrom(state.registry[id])) met.add(more);
    const ids = [...met].sort();
    const key = JSON.stringify([
      state.rows,
      state.cols,
      // Which squares were cut out of the board.
      state.board.flatMap((row, i) => row.flatMap((p, c) => (p === undefined ? [i * state.cols + c] : []))),
      ids.map((i) => {
        const d = state.registry[i];
        return d && i.startsWith("u:")
          ? [
              i,
              d.options,
              d.movement,
              d.capture,
              d.rangedCapture,
              d.pointsOverride,
              d.royal,
              d.special,
              d.facesForward,
              d.name,
              ...(d.power || d.promotes ? [d.power, d.promotes] : []),
              ...(d.abilities?.length || d.falls || d.turnsOnly || d.immobile ? [d.abilities, d.falls, d.turnsOnly, d.immobile, d.inFront] : []),
            ]
          : i;
      }),
      ...(state.rules || state.kingless ? [state.rules, state.goals, state.kingless] : []),
      Object.keys(state.reserves.w),
      Object.keys(state.reserves.b),
      known,
      pb.squareDefenseBonuses,
    ]);
    if (!this.brain || this.key !== key) {
      const brain = new Brain(new Rules(state.rows, state.cols, state), weightsFor(known));
      brain.coach(known.worth, pb.squareDefenseBonuses ?? {}, state.turn === "w" ? 0 : 1);
      brain.settle(known.place ?? {});
      this.brain = brain;
      this.key = key;
    }
    return this.brain;
  }

  private line(state: GameState, brain: Brain, first: number): Move[] {
    const out: Move[] = [];
    let s = state;
    brain.pos.load(state);
    for (const m of brain.line(first)) {
      const x = matchMove(m, allLegalMoves(s), brain.R);
      if (!x) break;
      out.push(x);
      s = { ...applyMoveToState(s, x), history: [...s.history, x] };
    }
    return out;
  }
}

function describe(
  state: GameState,
  move: Move,
  score: number,
  selected: boolean,
): CandidateAnalysis {
  const next = applyMoveToState(state, move);
  return {
    move,
    score,
    ourGain: 0,
    oppGain: 0,
    oppRoyalThreat: false,
    givesCheck: inCheck(next, next.turn),
    materialNet: 0,
    adjusted: score,
    rejected: false,
    selected,
  };
}
