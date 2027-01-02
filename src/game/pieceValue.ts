/**
 * Single source of truth for piece point values.
 *
 * Built-in pieces use the fixed table below. Custom user pieces fall back to
 * `estimatePiecePoints`. A `PieceDef.pointsOverride` always wins.
 *
 * Values are in classical "pawn points" (P=1, N=B=3, R=5, Q=9). The AI
 * search converts to centipawns by multiplying by 100.
 */
import { compileOption, straightOnly, type MoveOption } from "./customMovement";
import { isFirst, isTrain, sizeOf } from "./big";
import { facesOf, turned, type Faces } from "./facing";
import type { Color, GameState, Offset, PieceDef, PieceId } from "./types";
import { abilitiesOf, aroundPlaces, everyWay, hasSides, isAction, isSteady, POWERS, powerPieces, sidesOf, TOOK, type Action, type Power, type PowerAction } from "./powers";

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
export const powerReach = (p: Action) =>
  p.does === "fire" ? fireReach(p)
    : POWERS[p.does].on === "around" || POWERS[p.does].on === "itself" || POWERS[p.does].on === "way" ? 1
    : POWERS[p.does].brings ? (p.reach === "next" ? 0.9 : 1)
    : p.reach === "near" && p.max ? Math.min(1, 0.225 + 0.125 * p.max) : IN_REACH[p.reach];
const WAYS: Record<string, number> = { fwd: 0.3, back: 0.2, side: 0.4, fdiag: 0.45, bdiag: 0.35, orth: 0.65, diag: 0.65, all: 0.9, any: 1 };
/** The same for an attack: the ways it goes, how far, and how much it hits. */
function fireReach(p: Power): number {
  if (p.hits === "ring") return [0.45, 0.8, 1.1][(p.max ?? 1) - 1] ?? 1.2;
  const far = Math.min(8, p.max ?? 8), from = p.min ?? 1;
  const ways = WAYS[p.dir ?? "orth"] ?? Math.min(0.9, (p.dir!.split(",").length) * 0.18);
  const line = p.dir === "any" ? 1 : Math.min(1, 0.35 + 0.1 * (far - from + 1));
  return ways * line * (p.hits === "line" ? 1.35 : p.hits === "blast" ? 1.4 : 1);
}
/** One good use, in points, of the powers whose use doesn't depend on what they hit. The others are
 *  worth what they take or bring, and a turned piece counts for both sides. */
export const POWER_WORTH: Partial<Record<PowerAction, number>> = { freeze: 2, teleport: 1.5, shield: 1.2, swap: 0.8, blast: 2, castle: 0.7, throw: 0.8 };
export const TURNED = 1.8;
/** How many good uses to count on. Once a game counts for half, because it waits for its moment. */
export const powerUses = (every: number) => (every === 0 ? 0.5 : 0.4 + 3.9 / (every + 0.5));
/** The same, with the uses that only a few times a game brings, and those that don't cost the move. */
export const usesOf = (p: Power) =>
  (p.times ? 0.5 * p.times : powerUses(p.every)) * (p.when === "take" ? 0.6 : p.when ? 1.25 : 1);

const plain = (def: PieceDef): PieceDef => ({ ...def, power: undefined, abilities: undefined });
/** What a piece is worth that an ability names. */
const named = (def: PieceDef, id: PieceId) => (id === def.id ? estimatePiecePoints(plain(def)) : (FIXED_PIECE_POINTS[id] ?? 3));

/** Whether it makes a difference which way a piece faces: something it does goes only some ways, or its
 *  armor is in front. */
export function facingMatters(def: PieceDef, faces: Faces = facesOf(def) ?? { how: "moved" }): boolean {
  // Two squares lie another way once they turn.
  if (sizeOf(def) && sizeOf(def) !== "square") return true;
  const list = abilitiesOf(def), by = faces.by === 2 ? 2 : 1;
  if (list.some((p) => (p.does === "boost" && hasSides(p.gain) && p.whose === "self" && sidesOf(p).length < 4) || (p.dir && !["all", "any", ...(by === 2 ? ["orth", "diag"] : [])].includes(p.dir)))) return true;
  const same = (all: Offset[]) => { const has = new Set(all.map((q) => `${q.dr},${q.dc}`)); return all.every((q) => { const t = turned(q, by); return has.has(`${t.dr},${t.dc}`); }); };
  const specs = [...everyWay(def).map((o) => [`${o.kind} ${o.condition} ${JSON.stringify({ ...o.steps[0], direction: 0 })}`, compileOption(o).spec] as const), ...(def.rangedCapture ? [["shot", def.rangedCapture.spec] as const] : [])];
  // Ways that do the same thing count together: four that each go straight one way are a Rook's.
  const kinds = new Map<string, Offset[]>();
  for (const [k, { leaps, slides }] of specs) for (const [what, all] of [["leaps", leaps], ["slides", slides]] as const) kinds.set(k + what, [...(kinds.get(k + what) ?? []), ...(all ?? [])]);
  return ![...kinds.values()].every(same);
}

/** What a power adds to a piece's worth. */
export function powerPoints(def: PieceDef): number {
  let sum = 0;
  for (const p of abilitiesOf(def)) sum += isAction(p) ? (isSteady(p) ? 2.5 * powerReach(p) : actionPoints(def, p)) : traitPoints(def, p);
  return sum;
}
function actionPoints(def: PieceDef, p: Action): number {
  const flat = POWER_WORTH[p.does];
  if (flat) return flat * (p.all ? 1.6 : 1) * (p.crush ? 1.8 : 1) * powerReach(p) * usesOf(p);
  const best = powerPieces(def, p)?.map((id) => named(def, id));
  // It turns into the best of them once, and is that from then on.
  if (p.does === "become") return 0.7 * Math.max(0, Math.max(0, ...best!) - named(def, def.id));
  return atOnce(p) * (best ? Math.max(0, ...best) : p.does === "fire" ? 5 : 7) * (p.does === "turn" ? TURNED : 1) * powerReach(p) * usesOf(p);
}
/** How many pieces to count on where several come at once: some of the squares are taken. */
export const atOnce = (p: Power) => (p.each ? Math.max(1, 0.75 * aroundPlaces(p.dir)!.length) : 1);
/** What something that happens by itself adds. Turning into less than it was takes a little off. */
export function traitPoints(def: PieceDef, p: Power): number {
  const ids = powerPieces(def, p) ?? [];
  const best = (took: number) => Math.max(0, ...ids.map((id) => (id === TOOK ? took : named(def, id))));
  switch (p.does) {
    case "grow": {
      const own = named(def, def.id);
      return Math.max(-0.4 * own, 0.5 * (best(3) - own));
    }
    case "bite": return 0.5 * (ids.length ? best(3) : 3);
    case "leave": return 0.8 * best(3) * atOnce(p);
    // What it adds if it never had to rest, for as often as it can.
    case "dash": return Math.max(0.5, (waysWorth(p.options!) * usesOf(p)) / powerUses(1));
    case "boost": {
      if (p.gain === "pierce" || p.gain === "prism") return 0.4;
      const usual = p.gain === "front" ? 1 : p.gain === "shot" ? 4 : 0;
      return (p.whose === "self" ? 0.7 : 1.5) * (usual ? (1 + sidesOf(p).length) / (1 + usual) : 1) * (p.breaks ? 0.7 : 1);
    }
    case "burst": return p.hits === "one" ? 1 : 1.5;
    case "again": return (p.only ? 0.35 : 0.9) * usesOf(p);
    case "along": return 0.5 + (p.all ? 0.5 : 0) + (p.near ? 0.25 : 0);
    case "mirror":
    case "door": return 0.5;
    default: return 0;
  }
}

/**
 * Heuristic worth for a custom (user-defined) piece. Calibrated so a knight-
 * shaped def lands near 3 and a queen-shaped def near 9. Clamped 0.5..14,
 * rounded to 0.5.
 */
export function estimatePiecePoints(def: PieceDef): number {
  if (def.special === "prism") return 0;
  if (def.royal) return 12;
  if (def.immobile && !def.special) return Math.min(14, Math.round(2 * (1 + powerPoints(def))) / 2);
  let est = 0.5;

  if (def.options && def.options.length > 0) est += waysWorth(isTrain(def) ? straightOnly(def.options) : def.options);
  else {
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
  const faces = facesOf(def);
  // One that turns can point what it has where it's needed.
  if (faces && facingMatters(def, faces)) est += faces.how === "turn" && faces.after ? 1 : 0.5;
  est += powerPoints(def);
  if (est < 0.5) est = 0.5;
  if (est > 14) est = 14;
  return Math.round(est * 2) / 2;
}

/** Option-based piece. Sum approximate reach per option with kind +
 *  condition weighting. Captures only / conditional options weigh less. */
function waysWorth(options: MoveOption[]): number {
  let est = 0;
  for (const opt of options) {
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
    // Further than any distance is worth no more than that, unless it goes over what's in the way.
    const over = !!(s.each && s.jumps), most = over ? 1.6 : s.jumps || opt.steps.length > 1 ? 9 : 1.1;
    let optScore = dirCount * (s.distance === "unlimited" ? (over ? 1.6 : 1.1) : Math.min(most, 0.35 * distScore));
    if (exact && (s.distance as number) > 3) optScore *= Math.max(0.3, 1.36 - 0.12 * (s.distance as number));
    if (s.hop && !s.jumps) optScore *= { behind: 0.25, past: 0.45, take: 0.3, run: 1.2, through: 1.15 }[s.hop];
    // A path that pieces can block, or one that ends anywhere on a line, is worth the squares it reaches.
    if (opt.steps.length > 1 && opt.steps.some((x) => !x.jumps || x.each || x.distance === "unlimited" || (x.direction.kind === "relative" && x.direction.rel.includes("half")) || (x.distance as number) > 3))
      optScore = (compileOption(opt).spec.leaps ?? []).reduce((sum, q) => { const n = Math.max(Math.abs(q.dr), Math.abs(q.dc)); return sum + (n > 7 ? 0 : (0.35 * (q.via ? 0.8 : 1)) / Math.max(1, n - 1)); }, 0);
    if (s.over && s.jumps && opt.steps.length === 1) optScore *= 0.5;
    if (opt.again) optScore *= 1.7;
    if (opt.kind === "capture-only") optScore *= 0.5;
    if (opt.kind === "move-only") optScore *= 0.85;
    if (opt.condition === "from-starting-square") optScore *= 0.25;
    if (opt.later) optScore *= 0.3;
    est += optScore;
  }
  return est;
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
      const came = getPiecePoints(m.resurrectPieceId, state.registry[m.resurrectPieceId]) * (1 + (m.more?.length ?? 0));
      if (m.piece.color === color) mine += came;
      else theirs += came;
    }
    if (m.kind === "powerTurn" && m.target) {
      const both = 2 * getPiecePoints(m.target.id, state.registry[m.target.id]);
      if (m.piece.color === color) mine += both;
      else theirs += both;
    }
    // A bitten piece was counted as taken. What it became is new.
    if (m.kind === "bite" && m.resurrectPieceId) {
      const came = getPiecePoints(m.resurrectPieceId, state.registry[m.resurrectPieceId]);
      if (m.piece.color === color) mine += came;
      else theirs += came;
    }
    for (const { piece: p } of m.leaves ?? []) {
      const left = getPiecePoints(p.id, state.registry[p.id]);
      if (p.color === color) mine += left;
      else theirs += left;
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
      if (p?.color === color && isFirst(p) && !ROYAL_OR_FIXTURE_IDS.has(p.id))
        sum += getPiecePoints(p.id, state.registry[p.id]);
  return sum;
}
