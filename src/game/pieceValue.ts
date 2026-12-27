/**
 * Single source of truth for piece point values.
 *
 * Built-in pieces use the fixed table below. Custom user pieces fall back to
 * `estimatePiecePoints`. A `PieceDef.pointsOverride` always wins.
 *
 * Values are in classical "pawn points" (P=1, N=B=3, R=5, Q=9). The AI
 * search converts to centipawns by multiplying by 100.
 */
import type { Color, GameState, PieceDef, PieceId } from "./types";
import { POWERS, powerPieces, type Power, type PowerAction } from "./powers";

export const FIXED_PIECE_POINTS: Record<string, number> = {
  P: 1,
  S: 2,    // Shapeshifter
  X: 1,    // Barricade
  N: 3,
  B: 3,
  H: 4,    // King's Hand
  A: 5,    // Archer
  R: 5,
  Z: 6,    // Assassin
  T: 6,    // Portal
  M: 7,    // Necromancer
  J: 7,    // Juggernaut
  W: 8,    // Wizard
  Q: 9,
  D: 11,   // Dragon
  Y: 0,    // Prism — indestructible fixture
  E: 4,    // Shadow Knight (knight + linked-partner constraint)
  V: 6,    // Twin Tower  (rook + linked-partner constraint)
  G: 12,   // Regent (royal, informational)
  L: 12,   // Lich King (royal, informational)
  K: 0,    // King — royal, no material value (game ends on loss)
};

/** Pieces excluded from the material differential (royals + indestructible fixture). */
export const ROYAL_OR_FIXTURE_IDS = new Set<PieceId>(["K", "G", "L", "Y"]);

/** How much of a power's best use a piece gets out of its reach. What it brings lands beside it as well as anywhere. */
const IN_REACH = { next: 0.35, near: 0.6, line: 0.7, anywhere: 1 };
export const powerReach = (p: Power) =>
  POWERS[p.does].on === "around" ? 1 : POWERS[p.does].brings ? (p.reach === "next" ? 0.9 : 1) : IN_REACH[p.reach];
/** One good use, in points, of the powers whose use doesn't depend on what they hit. The others are
 *  worth what they take or bring, and a turned piece counts for both sides. */
export const POWER_WORTH: Partial<Record<PowerAction, number>> = { freeze: 2, teleport: 1.5, shield: 1.2, swap: 0.8, blast: 2 };
export const TURNED = 1.8;
/** How many good uses to count on. Once a game counts for half, because it waits for its moment. */
export const powerUses = (every: number) => (every === 0 ? 0.5 : 0.4 + 3.9 / (every + 0.5));

/** What a power adds to a piece's worth. */
export function powerPoints(def: PieceDef): number {
  const p = def.power;
  if (!p) return 0;
  const flat = POWER_WORTH[p.does];
  if (flat) return flat * powerReach(p) * powerUses(p.every);
  const named = powerPieces(def)?.map((id) => (id === def.id ? estimatePiecePoints({ ...def, power: undefined }) : (FIXED_PIECE_POINTS[id] ?? 3)));
  return (named ? Math.max(0, ...named) : 7) * (p.does === "turn" ? TURNED : 1) * powerReach(p) * powerUses(p.every);
}

/**
 * Heuristic worth for a custom (user-defined) piece. Calibrated so a knight-
 * shaped def lands near 3 and a queen-shaped def near 9. Clamped 0.5..14,
 * rounded to 0.5.
 */
export function estimatePiecePoints(def: PieceDef): number {
  if (def.special === "prism") return 0;
  if (def.royal) return 12;
  if (def.immobile && !def.special) return 1;
  let est = 0.5;

  if (def.options && def.options.length > 0) {
    // Option-based piece. Sum approximate reach per option with kind +
    // condition weighting. Captures only / conditional options weigh less.
    for (const opt of def.options) {
      // Estimate the number of "squares produced" by this option's first step.
      const s = opt.steps[0];
      if (!s) continue;
      const dirCount =
        s.direction.kind === "absolute"
          ? s.direction.dir === "any-8" ? 8 :
            s.direction.dir === "any-orth" || s.direction.dir === "any-diag" ? 4 : 1
          : 2;
      // The whole distance or nothing is one square each way, not all of them.
      const exact = s.exact && !s.jumps && opt.steps.length === 1;
      const distScore = s.distance === "unlimited" ? 4 : exact ? 1 : Math.min(4, s.distance as number);
      let optScore = dirCount * (s.distance === "unlimited" ? 1.1 : 0.35 * distScore);
      if (s.over && s.jumps && opt.steps.length === 1) optScore *= 0.5;
      if (opt.kind === "capture-only") optScore *= 0.5;
      if (opt.kind === "move-only") optScore *= 0.85;
      if (opt.condition === "from-starting-square") optScore *= 0.25;
      est += optScore;
    }
  } else {
    const slides = def.movement?.slides?.length ?? 0;
    const leaps = def.movement?.leaps?.length ?? 0;
    est += slides * 1.1;
    est += leaps * 0.35;
    if (leaps > 0) est += 0.4;
    if (def.movement?.slidersJump) est += 1.0;
  }
  switch (def.special) {
    case "dragon": est += 6; break;
    case "necromancer": est += 5; break;
    case "wizard": est += 5; break;
    case "juggernaut": est += 5; break;
    case "portal": est += 4; break;
    case "assassin": est += 3; break;
    case "archer": est += 3; break;
    case "shapeshifter": est += 1; break;
    case "pawn": est += 0.5; break;
    default: break;
  }
  if (def.rangedCapture) est += 1.5;
  if (def.promotes?.length) est += 0.5;
  est += powerPoints(def);
  if (est < 0.5) est = 0.5;
  if (est > 14) est = 14;
  return Math.round(est * 2) / 2;
}

/** Resolve a piece's worth in pawn units. Override > fixed table > estimator. */
export function getPiecePoints(id: PieceId, def?: PieceDef): number {
  if (def?.pointsOverride != null && Number.isFinite(def.pointsOverride)) {
    return Math.max(0, def.pointsOverride);
  }
  const fixed = FIXED_PIECE_POINTS[id];
  if (fixed != null) return fixed;
  if (def) return estimatePiecePoints(def);
  return 1;
}

/**
 * Material differential from `color`'s perspective. Positive = `color` is
 * ahead. Royals + indestructible fixtures are excluded. A promotion counts for
 * what the pawn became, a summoned piece for what it is and a turned one for both sides, so in normal chess this is always the difference
 * between the pieces on the board.
 */
export function materialDiff(state: GameState, color: Color): number {
  const opp: Color = color === "w" ? "b" : "w";
  let mine = 0;
  let theirs = 0;
  // captured[c] = pieces that c has taken, so they belonged to the other side.
  for (const p of state.captured[color]) {
    if (ROYAL_OR_FIXTURE_IDS.has(p.id)) continue;
    mine += getPiecePoints(p.id, state.registry[p.id]);
  }
  for (const p of state.captured[opp]) {
    if (ROYAL_OR_FIXTURE_IDS.has(p.id)) continue;
    theirs += getPiecePoints(p.id, state.registry[p.id]);
  }
  for (const m of state.history) {
    if (m.kind === "powerSummon" && m.resurrectPieceId) {
      const came = getPiecePoints(m.resurrectPieceId, state.registry[m.resurrectPieceId]);
      if (m.piece.color === color) mine += came;
      else theirs += came;
    }
    if (m.kind === "powerTurn" && m.target) {
      const both = 2 * getPiecePoints(m.target.id, state.registry[m.target.id]);
      if (m.piece.color === color) mine += both;
      else theirs += both;
    }
    if (!m.promotion) continue;
    const gain =
      getPiecePoints(m.promotion, state.registry[m.promotion]) -
      getPiecePoints(m.piece.id, state.registry[m.piece.id]);
    if (m.piece.color === color) mine += gain;
    else theirs += gain;
  }
  return mine - theirs;
}

/** What `color` has standing on the board, in points. The king isn't counted. */
export function pointsOnBoard(state: GameState, color: Color): number {
  let sum = 0;
  for (const row of state.board)
    for (const p of row)
      if (p?.color === color && !ROYAL_OR_FIXTURE_IDS.has(p.id))
        sum += getPiecePoints(p.id, state.registry[p.id]);
  return sum;
}
