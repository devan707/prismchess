import type { Board, Color, Corpse, GameState, Move, MoveTarget, MovementSpec, Offset, Piece, PieceDef, PieceId, Square } from "./types";
import { SIDEWAYS, cloneBoard, findRoyals, inBoardBounds, onFarSide, onPawnStart, squareEq } from "./board";
import { bodyAt, cellsOf, firstOf, FOE, FREE, GATE, goBig, goesOut, inBody, isFirst, isTrain, OFF, ranOver, ringOf, shapeOf, sideBetween, sizeOf, STOP, swings, wentBy } from "./big";
import { counts, movesPer, otherSide } from "./game-rules";
import { aheadBy, aroundWay, facesOf, facingTo, homeWay, sideOf, SIDES, specFacing, turnsTo, wayOf, wayTo } from "./facing";
import { otherHalf } from "./juggernautPairs";
import { pathsOf, advancedPath } from "./advanced-path";
import { compileOption, type MoveOption } from "./customMovement";
import {
  abilitiesOf, aroundPlaces, canBeBrought, canTeam, dashesOf, NEAREST, freshPiece, FROZEN_FOR, isAction, isPowerMove, isSteady, lostPieces, fireDirs, goesOn, MAX_ABILITIES, POWERS, powerPieces,
  reaches, readyAt, rested, SELF, SHIELDED_FOR, sidesOf, TOOK, traitOf, turnOlder, usedOf, waitAt, withWaitAt, worksOn, type Power,
  bringsFrom, hasGain, sharesLife, swapsKing,
} from "./powers";

function rowsCols(board: Board): { rows: number; cols: number } {
  return { rows: board.length, cols: board[0]?.length ?? 0 };
}

function isEnemy(p: Piece | null, color: Color): boolean {
  return !!p && p.color !== color;
}
function isFriendly(p: Piece | null, color: Color): boolean {
  return !!p && p.color === color;
}

function isBarricade(_p: Piece | null, _registry: Record<PieceId, PieceDef>): boolean {
  // Legacy hook: returning false here keeps the engine treating barricades as
  // ordinary capturable pieces. Specific restrictions (pawn/archer can't kill
  // them, front-arc immunity, etc.) live in dedicated filters below.
  return false;
}

/** A barricade-style piece: immobile (cannot move on its own). */
function isImmobileBarricade(p: Piece | null, registry: Record<PieceId, PieceDef>): boolean {
  const def = p ? registry[p.id] : undefined;
  return def?.immobile === true && def.falls !== "any";
}

/** Pawns and Archers are too small to break a barricade. */
function canDestroyBarricade(piece: Piece, registry: Record<PieceId, PieceDef>): boolean {
  const def = registry[piece.id];
  if (!def) return false;
  if (piece.id === "P" || def.special === "pawn") return false;
  if (def.special === "archer") return false;
  return true;
}

/** A "trebuchet" is any custom siege piece whose name contains "trebuchet".
 *  Trebuchets are the only attackers that can crack a juggernaut's front arc. */
export function isTrebuchet(def: PieceDef | undefined): boolean {
  if (!def) return false;
  return /trebuchet/i.test(def.name ?? "");
}

/** True for board fixtures (currently: the Prism) — impassable AND uncapturable.
 *  Sliders must stop BEFORE one. Leapers/pawns/dragons cannot capture one.
 *  Drops, portal swaps, and necromancer raises cannot target one. */
function isFixture(p: Piece | null, registry: Record<PieceId, PieceDef>): boolean {
  const def = p ? registry[p.id] : undefined;
  return def?.special === "prism" || def?.falls === "never";
}

/** A gate: pieces of its own side go past it, though nobody can stop there. */
function isOpen(p: Piece | null, color: Color, registry: Record<PieceId, PieceDef>): boolean {
  return !!p && p.color === color && !!traitOf(registry[p.id], "door");
}

/** Where what a move takes stood. */
const takenAt = (m: Move): Square => m.epCapture ?? m.to;
/** A piece going somewhere, and not a shot, a castle or an ability. */
const goes = (m: Move) => !m.kind || m.kind === "jumpTake" || m.kind === "run" || m.kind === "pair";
/** Everything that a move takes, but for the other half of a pair or the rest of a big piece. */
const takenBy = (m: Move): { square: Square; piece: Piece }[] => (m.captured ? [{ square: takenAt(m), piece: m.captured }, ...(m.took ?? [])] : []);

/** Whether a piece stands between the two ends of a straight jump. */
function passesPiece(board: Board, from: Square, o: Offset): boolean {
  const n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
  for (let s = 1; s < n; s++) if (board[from.r + (o.dr * s) / n][from.c + (o.dc * s) / n]) return true;
  return false;
}

function emitFromSpec(
  board: Board,
  registry: Record<PieceId, PieceDef>,
  from: Square,
  piece: Piece,
  spec: MovementSpec,
  mode: "move" | "capture" | "both",
  stops: (at: Square) => boolean = () => false,
): (Square & { takes?: Square; ran?: Square[] })[] {
  const out: (Square & { takes?: Square; ran?: Square[] })[] = [];
  const { rows, cols } = rowsCols(board);
  const inB = (r: number, c: number) => board[r]?.[c] !== undefined;

  const accept = (target: Square, occ: Piece | null) => {
    if (isFixture(occ, registry)) return false;
    if (isImmobileBarricade(occ, registry)) {
      // Barricades can never be moved THROUGH/onto an empty square — they
      // can only be captured (friendly fire included), and only by pieces
      // that aren't pawns or archers.
      if (mode === "move") return false;
      return canDestroyBarricade(piece, registry);
    }
    if (occ === null) return mode === "move" || mode === "both";
    if (isFriendly(occ, piece.color)) return false;
    // enemy
    return mode === "capture" || mode === "both";
  };

  if (spec.leaps) {
    for (const o of spec.leaps) {
      const r = from.r + o.dr;
      const c = from.c + o.dc;
      if (!inB(r, c)) continue;
      if (o.over && !passesPiece(board, from, o)) continue;
      if (o.via?.some((v) => { const x = board[from.r + v.dr]?.[from.c + v.dc]; return x === undefined || (x !== null && !isOpen(x, piece.color, registry)); })) continue;
      const t = board[r][c];
      if (o.via && isOpen(t, piece.color, registry)) continue;
      if (accept({ r, c }, t)) out.push({ r, c });
    }
  }
  if (spec.slides) {
    for (const d of spec.slides) {
      const max = d.max && d.max > 0 ? d.max : Math.max(rows, cols);
      let r = from.r + d.dr;
      let c = from.c + d.dc;
      let steps = 0;
      if (d.hop === "run") {
        // Through every enemy, until something stops it.
        const ran: Square[] = [], gone = new Set<string>();
        for (; inB(r, c) && steps < max; r += d.dr, c += d.dc, steps++) {
          const t = board[r][c], left = gone.has(`${r},${c}`), here = !d.exact || steps + 1 === max;
          if (isOpen(t, piece.color, registry)) continue;
          if (!t || left) {
            if (here && accept({ r, c }, ran.length ? board[ran[0].r][ran[0].c] : null)) {
              // Where the rest of the only one it takes stands, it's an ordinary move.
              out.push(ran.length > 1 || (ran.length && !left) ? { r, c, ran: [...ran] } : { r, c });
            }
            continue;
          }
          if (isFixture(t, registry) || !accept({ r, c }, t)) break;
          const halts = t.color === piece.color || stops({ r, c });
          if (halts && ran.length) break;
          ran.push({ r, c });
          for (const q of [{ r, c }, ...restOf(board, { r, c }, t, registry)]) gone.add(`${q.r},${q.c}`);
          if (here) out.push(ran.length > 1 ? { r, c, ran: [...ran] } : { r, c });
          if (halts) break;
        }
        continue;
      }
      if (d.hop === "through") {
        // Its own side never stops it. Anything else does, as for a plain line.
        for (; inB(r, c) && steps < max; r += d.dr, c += d.dc, steps++) {
          const t = board[r][c], here = !d.exact || steps + 1 === max;
          if (isOpen(t, piece.color, registry)) continue;
          if (t && isFriendly(t, piece.color) && !isFixture(t, registry) && !isImmobileBarricade(t, registry)) continue;
          if (here && accept({ r, c }, t)) out.push({ r, c });
          if (t) break;
        }
        continue;
      }
      if (d.hop) {
        // Up to the first piece, which it goes over, and then the squares behind that.
        while (inB(r, c) && steps < max && (!board[r][c] || isOpen(board[r][c], piece.color, registry))) { r += d.dr; c += d.dc; steps++; }
        const over = steps < max ? board[r]?.[c] : null;
        if (!over || (d.whose && (d.whose === "mine") !== (over.color === piece.color))) continue;
        const takes = { r, c };
        for (r += d.dr, c += d.dc, steps++; inB(r, c) && steps < max; r += d.dr, c += d.dc, steps++) {
          const t = board[r][c];
          if (isOpen(t, piece.color, registry)) { if (d.hop === "past") continue; break; }
          const here = !d.exact || steps + 1 === max;
          if (d.hop === "take") {
            if (here && t === null && mode !== "move" && over.color !== piece.color && accept(takes, over)) out.push({ r, c, takes });
          } else if (here && accept({ r, c }, t)) out.push({ r, c });
          if (t || d.hop !== "past") break;
        }
        continue;
      }
      while (inB(r, c) && steps < max) {
        const t = board[r][c];
        // On its way to the one square it can land on.
        if ((d.exact && steps + 1 < max) || isOpen(t, piece.color, registry)) {
          if (t && !isOpen(t, piece.color, registry)) break;
          r += d.dr;
          c += d.dc;
          steps++;
          continue;
        }
        // Before the barricade check: a Prism is immobile too, but nothing can take it.
        if (isFixture(t, registry)) break;
        if (isImmobileBarricade(t, registry)) {
          // Barricade halts the slide. If we can break it, this square is a
          // valid capture target; otherwise the slide just stops short.
          if (mode !== "move" && canDestroyBarricade(piece, registry)) out.push({ r, c });
          break;
        }
        if (!t) {
          if (mode !== "capture") out.push({ r, c });
        } else {
          if (isFriendly(t, piece.color)) break;
          if (mode !== "move") out.push({ r, c });
          break;
        }
        if (!spec.slidersJump && t) break;
        r += d.dr;
        c += d.dc;
        steps++;
      }
    }
  }
  return out;
}

function pawnDir(color: Color): number { return color === "w" ? 1 : -1; }

const boardIsWide = (_board: Board) => SIDEWAYS;

/** The other half of the Juggernaut on `sq`. Its halves stand side by side as seen from its front. */
function findJuggPartner(
  board: Board,
  sq: Square,
  color: Color,
  registry: Record<PieceId, PieceDef>,
): Square | null {
  return juggHalf(board, sq, (t) => t.color === color && registry[t.id]?.special === "juggernaut");
}
function juggHalf(board: Board, sq: Square, isHalf: (t: Piece) => boolean): Square | null {
  const wide = boardIsWide(board);
  const at = (i: number): Square => (wide ? { r: i, c: sq.c } : { r: sq.r, c: i });
  const i = otherHalf(wide ? sq.r : sq.c, wide ? board.length : board[0].length, (n) => {
    const t = board[at(n).r]?.[at(n).c];
    return !!t && isHalf(t);
  });
  return i < 0 ? null : at(i);
}
/** Says of each piece on a big piece's squares whether that piece came up already. */
function once(board: Board): (p: Piece, sq: Square) => boolean {
  const seen = new Set<string>();
  return (p, sq) => {
    if (!p.part) return false;
    const { r, c } = firstOf(sq, p.part), k = `${r},${c}`, was = seen.has(k);
    seen.add(k);
    return was;
  };
}
/** True if `attacker` is ahead of the target as it faces. Shared by juggernauts, barricades and
 *  whatever has armor in front. */
const attackerInFrontArc = (targetSq: Square, attacker: Square, way: number): boolean =>
  aheadBy(way, attacker.r - targetSq.r, attacker.c - targetSq.c) > 0;

/** True when the enemy piece at `occSq` is front-immune (juggernaut or
 *  immobile barricade) AND the attacker at `attackerSq` is approaching it
 *  from its front arc. Such an enemy can be neither captured nor moved
 *  through — sliders/charges stop BEFORE it. Knights bypass front immunity
 *  (handled by callers that need the exception). */
function frontImmuneBlocker(
  occ: Piece | null,
  occSq: Square,
  attackerSq: Square,
  registry: Record<PieceId, PieceDef>,
): boolean {
  if (!occ) return false;
  const def = registry[occ.id];
  if (!def) return false;
  const frontImmune = def.special === "juggernaut" || isImmobileBarricade(occ, registry);
  if (!frontImmune) return false;
  return attackerInFrontArc(occSq, attackerSq, homeWay(occ.color));
}

/** The mirror square across the board's vertical center axis. Linked pieces
 *  (Shadow Knight, Twin Tower) must always occupy mirror squares of each
 *  other. On odd-width boards a piece on the centre column mirrors to
 *  itself (the twins are "stacked" on one square). */
function mirrorSquare(board: Board, sq: Square): Square {
  const cols = board[0]?.length ?? 0;
  return { r: sq.r, c: cols - 1 - sq.c };
}

/** Locate the linked partner. Position is purely positional: the partner
 *  lives on the mirror square. Returns:
 *   - { sq, stacked: true }  when the piece is on the centre column
 *     (odd-width board) — its twin shares the same square.
 *   - { sq, stacked: false } when a matching piece exists at the mirror.
 *   - null when the partner has been captured (orphan — cannot act). */
function findLinkPartner(
  board: Board,
  from: Square,
  piece: Piece,
): { sq: Square; stacked: boolean } | null {
  const mirror = mirrorSquare(board, from);
  if (mirror.r === from.r && mirror.c === from.c) {
    return { sq: mirror, stacked: true };
  }
  const t = board[mirror.r][mirror.c];
  if (!t || t.id !== piece.id || t.color !== piece.color) return null;
  return { sq: mirror, stacked: false };
}

export function promotionOptionsFor(state: Pick<GameState, "registry" | "startingPieceIds">): PieceId[] {
  // Only allow promotion into pieces that were actually in the starting
  // game (placed on the board or in either side's reserves). Falls back to
  // canBePromoted pieces if the starting set is unknown (legacy states).
  const starting = state.startingPieceIds && state.startingPieceIds.length > 0
    ? new Set(state.startingPieceIds)
    : null;
  const out: PieceId[] = [];
  for (const id of Object.keys(state.registry)) {
    const def = state.registry[id];
    if (!def) continue;
    // Never promote into the pawn itself, royals, fixtures, or specials
    // whose mechanics don't translate as a promoted piece.
    if (def.special === "pawn" || def.special === "shapeshifter") continue;
    if (def.royal) continue;
    if (def.immobile) continue;
    if (def.special === "juggernaut" || sizeOf(def)) continue;
    if (def.special === "portal") continue;
    if (starting) {
      if (!starting.has(id)) continue;
    } else {
      if (!def.canBePromoted) continue;
    }
    out.push(id);
  }
  const order = ["Q", "R", "B", "N"];
  out.sort((a, b) => {
    const ai = order.indexOf(a); const bi = order.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1; if (bi === -1) return -1;
    return ai - bi;
  });
  // Safety fallback: if the starting set was so minimal there's literally
  // nothing legal to promote into, fall back to every canBePromoted piece in
  // the registry so a pawn on the back rank isn't stuck with no move.
  if (out.length === 0) {
    for (const id of Object.keys(state.registry)) {
      if (state.registry[id]?.canBePromoted) out.push(id);
    }
  }
  return out;
}

/** What a player-made piece may turn into on the far side. Empty for one that stays what it is. */
export function turnsInto(def: PieceDef | undefined, registry: Record<PieceId, PieceDef>): PieceId[] {
  return (sizeOf(def) ? [] : def?.promotes ?? []).filter((id) => id !== def!.id && canBeBrought(registry[id]));
}

/** Custom ranged capture (Archer-style): capture an enemy on a matching square
 *  without relocating. The shot flies over anything in between. A pawn can have
 *  one too, such as the Snowman's snowball. */
function addShots(state: GameState, from: Square, piece: Piece, def: PieceDef, moves: Move[]): void {
  if (def.rangedCapture) {
    const { board, registry } = state;
    const leaps = turnedToFace(def.rangedCapture.spec, def, piece).leaps ?? [];
    // A big piece shoots from each of its squares, but not through itself.
    const body = bodyAt(board, from), hit = new Set<number>();
    const shootFrom = (at: Square, off: Offset, extra: boolean) => {
      const to = { r: at.r + off.dr, c: at.c + off.dc };
      if (!inBoardBounds(board, to)) return;
      if (body.length > 1) {
        const straight = !off.dr || !off.dc || Math.abs(off.dr) === Math.abs(off.dc), k = to.r * board[0].length + to.c;
        if (hit.has(k) || (straight && !goesOut(body[0], piece.part! >> 2, at, off.dr, off.dc))) return;
        hit.add(k);
      }
      const t = board[to.r][to.c];
      if (!t || t.color === piece.color) return;
      if (isImmobileBarricade(t, registry) && !canDestroyBarricade(piece, registry)) return;
      if (isFixture(t, registry) || (extra && registry[t.id]?.royal)) return;
      moves.push({ from, to, piece, captured: t, kind: "archerShoot" });
    };
    const shoot = (off: Offset, extra: boolean) => { for (const at of body) shootFrom(at, off, extra); };
    for (const off of leaps) shoot(off, false);
    if (strengthOf(state, from, "far")) for (const off of oneFurther(leaps)) shoot(off, true);
  }
  // Attacks that never rest are moves like these.
  if (def.abilities?.length) abilitiesOf(def).forEach((p, i) => { if (isSteady(p)) moves.push(...firesFrom(state, from, p, i)); });
}

/** Whether a piece has that strength, of its own or from something beside it. It never helps a King.
 *  With `from`, against something on that side of it, by its place in SIDES. */
function strengthOf(state: GameState, at: Square, gain: NonNullable<Power["gain"]>, from?: number): boolean {
  const { board, registry } = state;
  const p = board[at.r]?.[at.c];
  if (!p || !hasStrength(registry) || registry[p.id]?.royal) return false;
  const own = abilitiesOf(registry[p.id]), side = from === undefined ? undefined : SIDES[from];
  // Armor that breaks is another matter: see `breaksOn`.
  const helps = (x: Power) => x.does === "boost" && x.gain === gain && !x.breaks && (!side || sidesOf(x).includes(side));
  if (own.length && own.some((x) => x.whose === "self" && helps(x))) return true;
  const body = bodyAt(board, at), high = body[body.length - 1];
  for (let r = body[0].r - 1; r <= high.r + 1; r++)
    for (let c = body[0].c - 1; c <= high.c + 1; c++) {
      const t = (r < body[0].r || r > high.r || c < body[0].c || c > high.c) && board[r]?.[c];
      if (!t) continue;
      if (abilitiesOf(registry[t.id]).some((x) => (x.whose === "both" || (x.whose !== "self" && t.color === p.color)) && helps(x))) return true;
    }
  return false;
}
const strong = new WeakMap<GameState["registry"], boolean>();
function hasStrength(registry: GameState["registry"]): boolean {
  let on = strong.get(registry);
  if (on === undefined) strong.set(registry, (on = Object.values(registry).some((d) => traitOf(d, "boost"))));
  return on;
}
/** Whether the piece there still has armor on that side which breaks with the first attack. Never a king. */
function breakable({ board, registry }: GameState, at: Square, side: number): boolean {
  const p = board[at.r]?.[at.c], def = p && registry[p.id];
  return !!def && !p.cracked && !def.royal && abilitiesOf(def).some((x) => x.breaks && sidesOf(x).includes(SIDES[side]));
}
/** Whether an attack by a piece from there breaks the armor of the one on `at` instead of taking it. */
const breaksOn = (state: GameState, at: Square, from: Square, piece: Piece): boolean => !piercesArmor(state, piece) && breakable(state, at, sideAt(state, at, from));
const breaking = new WeakMap<GameState["registry"], boolean>();
function hasBreaking(registry: GameState["registry"]): boolean {
  let on = breaking.get(registry);
  if (on === undefined) breaking.set(registry, (on = Object.values(registry).some((d) => abilitiesOf(d).some((x) => x.breaks))));
  return on;
}
/** What armor makes of a piece's moves. One that it stops altogether isn't there. One that breaks it leaves
 *  the piece where it is, so however it would have got there, that's one move. */
function pastArmor(state: GameState, moves: Move[]): Move[] {
  const left = moves.filter((m) => !armourStops(state, m));
  if (!hasBreaking(state.registry)) return left;
  const hits = new Map<string, Move>();
  const goesOn = left.flatMap((m): Move[] => {
    if (!m.captured || !m.from || m.kind === "ep" || m.kind === "pair" || m.juggTrampled || m.cracks) return [m];
    const cracks = takenBy(m).filter((x) => x.piece.color !== m.piece.color && breaksOn(state, x.square, m.from!, m.piece));
    if (!cracks.length) return [m];
    // A pair stops there, as it does for armor that never breaks.
    if (m.kind === "shadowLink" || m.kind === "twinLink") return [];
    if (m.kind === "powerTake") return [{ ...m, captured: null, cracks }];
    for (const x of cracks) {
      const k = `${x.square.r},${x.square.c}`, was = hits.get(k);
      // No way that rests is used up where another one does.
      if (!was || (was.rest !== undefined && m.rest === undefined))
        hits.set(k, { from: m.from, to: x.square, piece: m.piece, kind: "crack", cracks: [x], ...(m.rest !== undefined ? { ability: m.ability, rest: m.rest } : {}) });
    }
    return [];
  });
  return [...goesOn, ...hits.values()];
}
/** The square after the last one, in each direction that a piece shoots. */
export function oneFurther(leaps: Offset[]): Offset[] {
  const far = new Map<string, { n: number; dr: number; dc: number }>();
  for (const { dr, dc } of leaps) {
    if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) continue;
    const n = Math.max(Math.abs(dr), Math.abs(dc)), k = `${dr / n},${dc / n}`;
    if (n > (far.get(k)?.n ?? 0)) far.set(k, { n, dr: dr / n, dc: dc / n });
  }
  return [...far.values()].map(({ n, dr, dc }) => ({ dr: dr * (n + 1), dc: dc * (n + 1) }));
}

const STRAIGHT: Offset[] = [{ dr: -1, dc: 0 }, { dr: 0, dc: 1 }, { dr: 1, dc: 0 }, { dr: 0, dc: -1 }];
const SLANTED: Offset[] = [{ dr: -1, dc: -1 }, { dr: -1, dc: 1 }, { dr: 1, dc: 1 }, { dr: 1, dc: -1 }];
/** The eight squares around a piece as it sees them: left, right, behind, ahead, then the corners. */
const aroundOf = (piece: Piece, registry: GameState["registry"]): Offset[] => aroundWay(wayOf(piece, registry[piece.id]));
/** The same as squares beside where it stands. A big piece has more than one in some places. */
const besides = (board: Board, registry: GameState["registry"], at: Square, piece: Piece): Square[][] =>
  piece.part ? ringOf(firstOf(at, piece.part), piece.part >> 2, wayOf(piece, registry[piece.id])) : aroundOf(piece, registry).map((o) => [plus(at, o)]);
/** What goes with the piece on a square when it's taken: the other half of a pair, or the rest of a big piece. */
function restOf(board: Board, sq: Square, p: Piece, registry: GameState["registry"]): Square[] {
  if (p.part) return cellsOf(firstOf(sq, p.part), p.part >> 2).filter((q) => !same(q, sq));
  const half = p.id === "J" ? findJuggPartner(board, sq, p.color, registry) : mirrorTwinAt(board, sq, p);
  return half ? [half] : [];
}
/** Where the other one stands that shares its life with the piece on a square. */
function lifeTwin(board: Board, sq: Square, p: Piece, registry: GameState["registry"]): Square | null {
  if (!sharesLife(registry[p.id]) || p.raisedOnce) return null;
  const at = mirrorSquare(board, sq), t = board[at.r]?.[at.c];
  return !same(at, sq) && t?.id === p.id && t.color === p.color && !t.raisedOnce ? at : null;
}
const plus = (s: Square, o: Offset, n = 1): Square => ({ r: s.r + o.dr * n, c: s.c + o.dc * n });
const same = (a: Square, b: Square) => a.r === b.r && a.c === b.c;

/** What an attack can hit right now, one move for each enemy to tap. An attack on a whole line gives
 *  the same result for every enemy in it. */
function firesFrom(state: GameState, from: Square, p: Power, i: number): Move[] {
  const { board, registry } = state;
  const piece = board[from.r][from.c]!, steady = isSteady(p);
  const kind = steady ? "volley" as const : "powerFire" as const;
  /** 2 for a King, which only an attack that never rests can hit. */
  const hit = (sq: Square): 0 | 1 | 2 => {
    const t = board[sq.r]?.[sq.c];
    if (!t || t.color === piece.color || t.shield || isFixture(t, registry)) return 0;
    if (isImmobileBarricade(t, registry) && !canDestroyBarricade(piece, registry)) return 0;
    if (frontStops(state, sq, from, piece) || strengthOf(state, sq, "shot", sideAt(state, sq, from))) return 0;
    return registry[t.id]?.royal ? 2 : 1;
  };
  const out: Move[] = [];
  /** Of what it hits, those that lose their armor by it, each once. */
  const armored = (to: Square, more: Square[]) => {
    const seen = new Set<string>();
    return [to, ...more].flatMap((square) => {
      const p = board[square.r][square.c]!, { r, c } = firstOf(square, p.part), k = `${r},${c}`;
      if (seen.has(k) || !breaksOn(state, square, from, piece)) return [];
      seen.add(k);
      return [{ square, piece: p }];
    });
  };
  const add = (to: Square, more: Square[]) => {
    const captured = board[to.r][to.c]!;
    const id = (sq: Square) => sq.r * board[0].length + sq.c;
    // The rest of what stands on `to` goes with it as it always does. Any other pair goes here.
    const gone = new Map<number, { square: Square; piece: Piece }>();
    const skip = new Set([id(to), ...restOf(board, to, captured, registry).map(id)]);
    for (const sq of more)
      for (const at of skip.has(id(sq)) || breaksOn(state, sq, from, piece) ? [] : [sq, ...restOf(board, sq, board[sq.r][sq.c]!, registry)])
        if (!skip.has(id(at))) gone.set(id(at), { square: at, piece: board[at.r][at.c]! });
    const blown = [...gone].sort(([a], [b]) => a - b).map(([, x]) => x);
    const cracks = hasBreaking(registry) ? armored(to, more) : [];
    out.push({ from, to, piece, captured: cracks[0] && same(cracks[0].square, to) ? null : captured, kind, ability: i, ...(blown.length ? { blown } : {}), ...(cracks.length ? { cracks } : {}) });
  };
  if (p.hits === "ring") {
    const body = bodyAt(board, from), all: Square[] = [], own: Square[] = [];
    board.forEach((row, r) => row.forEach((t, c) => {
      const sq = { r, c };
      if (!t || body.some((q) => same(q, sq)) || !body.some((q) => Math.max(Math.abs(q.r - r), Math.abs(q.c - c)) <= (p.max ?? 1))) return;
      if (hit(sq) === 1) all.push(sq);
      else if (p.whose === "both" && t.color === piece.color && !t.shield && !isFixture(t, registry) && !registry[t.id]?.royal) own.push(sq);
    }));
    // The same whichever enemy is tapped.
    for (const to of all) add(to, [...all, ...own]);
    return out;
  }
  if (p.dir === "any") {
    board.forEach((row, r) => row.forEach((t, c) => {
      const to = { r, c };
      if (!t || hit(to) !== 1) return;
      add(to, p.hits === "blast" ? splash(to, hit) : []);
    }));
    return out;
  }
  const max = p.max ? p.max + (strengthOf(state, from, "far") ? 1 : 0) : Math.max(board.length, board[0].length);
  const dirs = fireDirs(p.dir)?.map((k) => aroundOf(piece, registry)[k]) ?? [...(p.dir !== "diag" ? STRAIGHT : []), ...(p.dir !== "orth" ? SLANTED : [])];
  // From each square of a big piece, but not through itself. What it reaches in two ways it hits the first way.
  const body = bodyAt(board, from), done = new Set<number>();
  for (const d of dirs) for (const at of body) {
    if (body.length > 1 && !goesOut(body[0], piece.part! >> 2, at, d.dr, d.dc)) continue;
    const line: { to: Square; king: boolean; n: number }[] = [];
    for (let n = 1; n <= max; n++) {
      const to = plus(at, d, n), t = board[to.r]?.[to.c];
      if (n >= (p.min ?? 1)) {
        const h = hit(to);
        if (h) line.push({ to, king: h === 2, n });
      }
      if (t && p.blocked && p.hits !== "line" && !isOpen(t, piece.color, registry)) break;
    }
    for (const { to, king, n } of line) {
      if (king && (!steady || (p.max && n > p.max))) continue;
      const k = to.r * board[0].length + to.c;
      if (body.length > 1 && done.has(k)) continue;
      done.add(k);
      add(to, p.hits === "line" ? line.filter((x) => !x.king).map((x) => x.to) : p.hits === "blast" ? splash(to, hit) : []);
    }
  }
  return out;
}
const splash = (at: Square, hit: (sq: Square) => number) => [...STRAIGHT, ...SLANTED].map((o) => plus(at, o)).filter((sq) => hit(sq) === 1);
/** The ways a turn can start with, or for an extra move only those it names. */
const openWays = (options: MoveOption[] | undefined, only?: string[]): MoveOption[] =>
  (options ?? []).filter((o) => (only ? !!o.id && only.includes(o.id) : !o.later));
/** Pseudo-legal moves for the piece at `from`. With `only`, just by the ways to move with those ids. */
export function pseudoMovesFrom(state: GameState, from: Square, only?: string[]): Move[] {
  const board = state.board;
  const piece = board[from.r][from.c];
  if (!piece) return [];
  const def = state.registry[piece.id];
  if (!def) return [];
  if (def.immobile) return []; // barricade never moves
  if (piece.frozen) return [];

  const moves: Move[] = [];

  if (def.special === "pawn" || def.special === "shapeshifter") {
    const isShifter = def.special === "shapeshifter";
    const wide = boardIsWide(board);
    const dir = pawnDir(piece.color);
    const onPromoLine = (sq: Square) => onFarSide(board, sq, piece.color);
    const onStartLine = (sq: Square) => onPawnStart(board, sq, piece.color);
    const pushPawn = (to: Square, captured: Piece | null, extra: Partial<Move> = {}) => {
      // Shapeshifter: capturing transforms into the captured piece (no promotion).
      // A non-capturing push to the promotion line promotes like a normal pawn.
      if (isShifter && captured && !sizeOf(state.registry[captured.id])) {
        moves.push({ from, to, piece, captured, ...extra, shapeshiftTo: captured.id });
        return;
      }
      if (onPromoLine(to)) {
        for (const promo of promotionOptionsFor(state)) {
          moves.push({ from, to, piece, captured, promotion: promo, kind: extra.kind, epCapture: extra.epCapture });
        }
      } else {
        moves.push({ from, to, piece, captured, ...extra });
      }
    };

    if (wide) {
      // forward along columns
      const f1 = { r: from.r, c: from.c + dir };
      if (inBoardBounds(board, f1) && !board[f1.r][f1.c]) {
        pushPawn(f1, null);
        if (onStartLine(from)) {
          const f2 = { r: from.r, c: from.c + 2 * dir };
          if (inBoardBounds(board, f2) && !board[f2.r][f2.c]) {
            moves.push({ from, to: f2, piece, captured: null, kind: "double" });
          }
        }
      }
      // diagonal captures along rows
      for (const dr of [-1, 1]) {
        const to = { r: from.r + dr, c: from.c + dir };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (t && t.color !== piece.color && !isImmobileBarricade(t, state.registry) && !isFixture(t, state.registry)) {
          pushPawn(to, t);
        } else if (!t && state.enPassant && state.enPassant.r === to.r && state.enPassant.c === to.c) {
          const capSq = { r: to.r, c: from.c };
          const cap = board[capSq.r][capSq.c];
          if (cap && cap.color !== piece.color && state.registry[cap.id]?.special === "pawn") {
            moves.push({ from, to, piece, captured: cap, kind: "ep", epCapture: capSq });
          }
        }
      }
    } else {
      // forward along rows
      const f1 = { r: from.r + dir, c: from.c };
      if (inBoardBounds(board, f1) && !board[f1.r][f1.c]) {
        pushPawn(f1, null);
        if (onStartLine(from)) {
          const f2 = { r: from.r + 2 * dir, c: from.c };
          if (inBoardBounds(board, f2) && !board[f2.r][f2.c]) {
            moves.push({ from, to: f2, piece, captured: null, kind: "double" });
          }
        }
      }
      // diagonal captures along columns
      for (const dc of [-1, 1]) {
        const to = { r: from.r + dir, c: from.c + dc };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (t && t.color !== piece.color && !isImmobileBarricade(t, state.registry) && !isFixture(t, state.registry)) {
          pushPawn(to, t);
        } else if (!t && state.enPassant && state.enPassant.r === to.r && state.enPassant.c === to.c) {
          const capSq = { r: from.r, c: to.c };
          const cap = board[capSq.r][capSq.c];
          if (cap && cap.color !== piece.color && state.registry[cap.id]?.special === "pawn") {
            moves.push({ from, to, piece, captured: cap, kind: "ep", epCapture: capSq });
          }
        }
      }
    }
    addShots(state, from, piece, def, moves);
    return moves;
  }

  if (def.special === "dragon") {
    const { rows, cols } = rowsCols(board);
    // Flight: move to any empty square anywhere on the board (no capture).
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === from.r && c === from.c) continue;
        if (board[r][c] !== null) continue;
        moves.push({ from, to: { r, c }, piece, captured: null, kind: "normal" });
      }
    }
    // Strike: capture an enemy within range — 1 or 2 squares orthogonally
    // OR 1 or 2 squares diagonally. Knight-style (1,2)/(2,1) offsets are NOT
    // allowed. Distance-2 strikes are blocked by an intervening piece.
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        if (dr === 0 && dc === 0) continue;
        const isOrth = dr === 0 || dc === 0;
        const isDiag = Math.abs(dr) === Math.abs(dc);
        if (!isOrth && !isDiag) continue; // reject knight-style offsets
        const to = { r: from.r + dr, c: from.c + dc };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (!t || t.color === piece.color || isBarricade(t, state.registry) || isFixture(t, state.registry)) continue;
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        if (dist === 1) {
          // Melee: dragon moves to the captured square.
          moves.push({ from, to, piece, captured: t, kind: "normal" });
        } else {
          const midR = from.r + dr / 2;
          const midC = from.c + dc / 2;
          if (board[midR][midC]) continue; // blocked by intervening piece
          // Ranged breath attack: dragon stays in place.
          moves.push({ from, to, piece, captured: t, kind: "dragonAttack" });
        }
      }
    }
    return moves;
  }

  if (def.special === "portal") {
    // Swap with any friendly piece on the board (other than self).
    const { rows, cols } = rowsCols(board);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === from.r && c === from.c) continue;
        const t = board[r][c];
        if (!t || t.color !== piece.color) continue;
        // Immobile pieces (barricades) cannot be teleported.
        if (state.registry[t.id]?.immobile) continue;
        // Juggernauts are too massive to teleport — they cannot be swapped by a portal.
        if (state.registry[t.id]?.special === "juggernaut" || t.part) continue;
        moves.push({ from, to: { r, c }, piece, captured: null, kind: "portalSwap" });
      }
    }
    return moves;
  }

  if (def.special === "necromancer") {
    // For each adjacent square, only the MOST RECENT corpse matters. If that
    // latest corpse is an "object" (portal, juggernaut, barricade/immobile),
    // the square is not raisable at all — we do NOT fall back to an older
    // corpse underneath it.
    const corpses = state.corpses ?? [];
    const latestBySquare = new Map<string, (typeof corpses)[number]>();
    for (const corp of corpses) {
      const dr = corp.square.r - from.r;
      const dc = corp.square.c - from.c;
      if (dr === 0 && dc === 0) continue;
      if (Math.abs(dr) > 1 || Math.abs(dc) > 1) continue;
      if (board[corp.square.r][corp.square.c]) continue;
      latestBySquare.set(`${corp.square.r},${corp.square.c}`, corp); // later overwrites
    }
    const raiseSquares = new Set<string>();
    for (const corp of latestBySquare.values()) {
      const cdef = state.registry[corp.pieceId];
      if (!cdef) continue;
      if (cdef.special === "juggernaut" || cdef.special === "portal" || sizeOf(cdef)) continue;
      if (cdef.immobile) continue;
      // Raise must consume a matching piece from the graveyard. The
      // graveyard pool that holds the corpse is the OPPOSITE color of its
      // original owner (i.e. captured BY the opponent of the victim).
      const captorColor: "w" | "b" = corp.originalOwner === "w" ? "b" : "w";
      const pool = state.captured[captorColor] ?? [];
      const hasInGraveyard = pool.some(
        (p) => p.id === corp.pieceId && p.color === corp.originalOwner,
      );
      if (!hasInGraveyard) continue;
      raiseSquares.add(`${corp.square.r},${corp.square.c}`);
      moves.push({
        from,
        to: corp.square,
        piece,
        captured: null,
        kind: "necroRaise",
        resurrectPieceId: corp.pieceId,
        resurrectOriginalOwner: corp.originalOwner,
      });
    }
    // Necromancer also moves one square diagonally — and CAN capture an enemy
    // piece on that diagonal square, delivering check/mate like any other piece.
    const diagOffs: Offset[] = [
      { dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 },
    ];
    for (const o of diagOffs) {
      const to = { r: from.r + o.dr, c: from.c + o.dc };
      if (!inBoardBounds(board, to)) continue;
      if (raiseSquares.has(`${to.r},${to.c}`)) continue; // reserved for resurrection
      const t = board[to.r][to.c];
      if (!t) {
        moves.push({ from, to, piece, captured: null });
      } else if (t.color !== piece.color) {
        const tdef = state.registry[t.id];
        if (tdef?.immobile) continue; // barricades etc. cannot be captured
        moves.push({ from, to, piece, captured: t });
      }
    }
    return moves;
  }


  if (def.special === "juggernaut") {
    const partner = findJuggPartner(board, from, piece.color, state.registry);
    if (!partner) return moves; // orphan J can't act
    const wide = boardIsWide(board);
    const dir = piece.color === "w" ? 1 : -1;
    const inB = (r: number, c: number) => board[r]?.[c] !== undefined;
    const isSelfCell = (r: number, c: number) =>
      (r === from.r && c === from.c) || (r === partner.r && c === partner.c);

    // SHIFT ±1 along the perpendicular axis (sideways). One destination cell
    // is the partner's just-vacated square (always passable); the OTHER is the
    // "leading" cell and may be empty (reposition) or hold a single enemy that
    // gets trampled (lateral attack). Friendly pieces, barricades, and
    // fixtures still block the shift entirely.
    for (const sign of [1, -1]) {
      const dRow = wide ? sign : 0;
      const dCol = wide ? 0 : sign;
      const nF = { r: from.r + dRow, c: from.c + dCol };
      const nP = { r: partner.r + dRow, c: partner.c + dCol };
      if (!inB(nF.r, nF.c) || !inB(nP.r, nP.c)) continue;
      const trampled: Piece[] = [], has = once(board);
      let blocked = false;
      for (const cell of [nF, nP]) {
        if (isSelfCell(cell.r, cell.c)) continue;
        const occ = board[cell.r][cell.c];
        if (!occ) continue;
        if (occ.color === piece.color || isFixture(occ, state.registry)) {
          blocked = true; break;
        }
        // Front-immune enemy (juggernaut / barricade) approached from its
        // front cannot be trampled — it blocks the shift entirely.
        if (occ.shield || frontImmuneBlocker(occ, cell, from, state.registry) || stopsFrom(state, cell, -dRow, -dCol)) {
          blocked = true; break;
        }
        if (!has(occ, cell)) trampled.push(occ);
      }
      if (blocked) continue;
      moves.push({
        from, to: nF, piece,
        captured: trampled[0] ?? null,
        kind: "juggShift",
        juggTrampled: trampled.length ? trampled : undefined,
      });
    }

    // CHARGE forward — player picks how many squares to advance (1..5).
    // Each reachable step emits its own move; tramples accumulate, stops
    // before friendly/barricade. Cannot exit the board.
    const MAX_CHARGE = 5;
    const stepDr = wide ? 0 : dir;
    const stepDc = wide ? dir : 0;
    const trampled: Piece[] = [], has = once(board);
    let curF = { ...from };
    let curP = { ...partner };
    for (let step = 1; step <= MAX_CHARGE; step++) {
      const nF = { r: curF.r + stepDr, c: curF.c + stepDc };
      const nP = { r: curP.r + stepDr, c: curP.c + stepDc };
      if (!inB(nF.r, nF.c) || !inB(nP.r, nP.c)) break;
      const t1 = board[nF.r][nF.c];
      const t2 = board[nP.r][nP.c];
      const blocks = (t: Piece | null) =>
        !!t && (t.color === piece.color || !!t.shield || isBarricade(t, state.registry) || isFixture(t, state.registry));
      if (blocks(t1) || blocks(t2)) break;
      // Front-immune enemies (other juggernauts, barricades) approached from
      // their front cannot be trampled — the charge stops BEFORE that cell.
      // Because the charger and any opposing juggernaut always face each
      // other, this means juggernauts can never charge through one another.
      if (frontImmuneBlocker(t1, nF, from, state.registry) || stopsFrom(state, nF, -stepDr, -stepDc)) break;
      if (frontImmuneBlocker(t2, nP, from, state.registry) || stopsFrom(state, nP, -stepDr, -stepDc)) break;
      if (t1 && t1.color !== piece.color && !isFixture(t1, state.registry) && !has(t1, nF)) trampled.push(t1);
      if (t2 && t2.color !== piece.color && !isFixture(t2, state.registry) && !has(t2, nP)) trampled.push(t2);
      curF = nF; curP = nP;
      moves.push({
        from, to: { ...curF }, piece,
        captured: trampled[0] ?? null,
        kind: "juggCharge",
        juggTrampled: trampled.length ? [...trampled] : undefined,
      });
    }
    return moves;
  }

  if (def.special === "assassin") {
    // Assassin: a single 3-step infiltration per turn.
    //   • All 4 path squares (start + 3 landings) must be distinct.
    //   • The first 2 landing squares must be empty (no jumping).
    //   • The 3rd/final square may be empty or hold an enemy — capture
    //     happens only on the final step.
    //   • The 3 step directions cannot ALL be the same (no straight line of 3).
    //   • Between consecutive steps the turn must be ≤ 90° — each new
    //     step direction is within two compass slots of the previous one
    //     on the 8-direction compass (so N→NE, N→E are fine; N→SE is not).
    //   • The Assassin CANNOT move or capture on adjacent squares; the
    //     final landing must be at least 2 squares (Chebyshev) from start.
    const inB = (r: number, c: number) => board[r]?.[c] !== undefined;
    // Compass order (clockwise from N) — adjacent indices are 45° apart.
    const DIRS_8: Offset[] = [
      { dr: -1, dc:  0 }, // 0: N
      { dr: -1, dc:  1 }, // 1: NE
      { dr:  0, dc:  1 }, // 2: E
      { dr:  1, dc:  1 }, // 3: SE
      { dr:  1, dc:  0 }, // 4: S
      { dr:  1, dc: -1 }, // 5: SW
      { dr:  0, dc: -1 }, // 6: W
      { dr: -1, dc: -1 }, // 7: NW
    ];
    const finals = new Map<string, Piece | null>();

    const turnOK = (prevIdx: number, nextIdx: number) => {
      const d = Math.abs(prevIdx - nextIdx);
      // Allow up to 90° between consecutive steps (two compass slots).
      return d <= 2 || d >= 6;
    };
    const visited = new Set<string>();
    visited.add(`${from.r},${from.c}`);
    const dirIdxHistory: number[] = [];

    const walk = (r: number, c: number, depth: number) => {
      if (depth === 3) return;
      for (let i = 0; i < 8; i++) {
        if (dirIdxHistory.length > 0 &&
            !turnOK(dirIdxHistory[dirIdxHistory.length - 1], i)) continue;
        const d = DIRS_8[i];
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (!inB(nr, nc)) continue;
        const key = `${nr},${nc}`;
        if (visited.has(key)) continue;
        const occ = board[nr][nc];
        const isFinal = depth === 2;
        if (!isFinal) {
          if (occ) continue;
        } else {
          if (isBarricade(occ, state.registry)) continue;
          if (isFixture(occ, state.registry)) continue;
          if (occ && occ.color === piece.color) continue;
          if (dirIdxHistory.length === 2 &&
              dirIdxHistory[0] === i && dirIdxHistory[1] === i) continue;
          // Assassin cannot end its 3-step infiltration on a square adjacent
          // to its starting square — no king-step attacks/moves.
          if (Math.max(Math.abs(nr - from.r), Math.abs(nc - from.c)) <= 1) continue;
          const prev = finals.get(key);
          if (prev === undefined || (prev === null && occ)) {
            finals.set(key, occ ?? null);
          }
          continue;
        }
        visited.add(key);
        dirIdxHistory.push(i);
        walk(nr, nc, depth + 1);
        dirIdxHistory.pop();
        visited.delete(key);
      }
    };
    walk(from.r, from.c, 0);

    for (const [key, captured] of finals) {
      const [rStr, cStr] = key.split(",");
      moves.push({
        from,
        to: { r: Number(rStr), c: Number(cStr) },
        piece,
        captured,
      });
    }
    return moves;
  }




  if (def.special === "wizard") {
    // Rook-like along its own color (steps of 2 to skip opposite-color
    // squares), PLUS bishop-like diagonals (every diagonal square is the
    // same color, so a normal 1-step slide stays on its color).
    const inB = (r: number, c: number) => board[r]?.[c] !== undefined;
    // Orthogonal — step by 2, jumping over opposite-color squares/pieces.
    const orthoDirs: Offset[] = [
      { dr: 1, dc: 0 }, { dr: -1, dc: 0 }, { dr: 0, dc: 1 }, { dr: 0, dc: -1 },
    ];
    for (const d of orthoDirs) {
      let r = from.r + 2 * d.dr;
      let c = from.c + 2 * d.dc;
      while (inB(r, c)) {
        const t = board[r][c];
        if (!t) {
          moves.push({ from, to: { r, c }, piece, captured: null });
        } else if (t.color === piece.color || isFixture(t, state.registry)) {
          break;
        } else {
          moves.push({ from, to: { r, c }, piece, captured: t });
          break;
        }
        r += 2 * d.dr;
        c += 2 * d.dc;
      }
    }
    // Diagonal — normal bishop slide; stops at the first blocker.
    const diagDirs: Offset[] = [
      { dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 },
    ];
    for (const d of diagDirs) {
      let r = from.r + d.dr;
      let c = from.c + d.dc;
      while (inB(r, c)) {
        const t = board[r][c];
        if (!t) {
          moves.push({ from, to: { r, c }, piece, captured: null });
        } else if (t.color === piece.color || isFixture(t, state.registry)) {
          break;
        } else {
          moves.push({ from, to: { r, c }, piece, captured: t });
          break;
        }
        r += d.dr;
        c += d.dc;
      }
    }
    return moves;
  }

  if (def.special === "archer") {
    // MOVE: 1 king-step to an empty square. No capture by moving.
    // MELEE: 1 king-step capture of an adjacent enemy (archer moves to the square).
    // RANGED: diagonal-only shot at exactly range 2 or 3. Archer STAYS in place
    //   (kind "archerShoot"); arrows arc over any intervening pieces.
    // Neither works on a barricade, from any side.
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const to = { r: from.r + dr, c: from.c + dc };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (!t) {
          moves.push({ from, to, piece, captured: null, kind: "normal" });
        } else if (
          t.color !== piece.color &&
          !isImmobileBarricade(t, state.registry) &&
          !isFixture(t, state.registry)
        ) {
          moves.push({ from, to, piece, captured: t, kind: "normal" });
        }
      }
    }
    // DASH: jump exactly 2 squares orthogonally to an empty square. Not an
    // attack — landing square must be empty. May leap over any piece in
    // between. Available on every turn (not just the first move).
    {
      const ORTHO_4: Offset[] = [
        { dr: 2, dc: 0 }, { dr: -2, dc: 0 }, { dr: 0, dc: 2 }, { dr: 0, dc: -2 },
      ];
      for (const d of ORTHO_4) {
        const to = { r: from.r + d.dr, c: from.c + d.dc };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (t) continue; // dash is non-capturing
        moves.push({ from, to, piece, captured: null, kind: "normal" });
      }
    }
    const DIAG_4: Offset[] = [
      { dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 },
    ];
    for (const d of DIAG_4) {
      for (const k of [2, 3]) {
        const to = { r: from.r + d.dr * k, c: from.c + d.dc * k };
        if (!inBoardBounds(board, to)) continue;
        const t = board[to.r][to.c];
        if (!t) continue; // ranged is capture-only
        if (t.color === piece.color) continue;
        if (isImmobileBarricade(t, state.registry)) continue;
        if (isFixture(t, state.registry)) continue;
        moves.push({ from, to, piece, captured: t, kind: "archerShoot" });
      }
    }
    return moves;
  }


  if (def.special === "shadowKnight" || def.special === "twinTower") {
    const link = findLinkPartner(board, from, piece);
    if (!link) return moves; // orphan link piece can't act
    const partnerSq = link.sq;
    const stacked = link.stacked;
    const partnerPiece: Piece = stacked ? piece : board[partnerSq.r][partnerSq.c]!;
    const cols = board[0].length;
    const mirrorCol = (c: number) => cols - 1 - c;
    const blocker = (o: Piece | null) =>
      isBarricade(o, state.registry) || isFixture(o, state.registry);

    /** Build a candidate linked move from `to`. Partner always mirrors. */
    const tryAdd = (
      to: Square,
      kind: "shadowLink" | "twinLink",
    ): { ok: boolean; capturedEnemy: boolean } => {
      if (!inBoardBounds(board, to)) return { ok: false, capturedEnemy: false };
      const pTo: Square = { r: to.r, c: mirrorCol(to.c) };
      if (!inBoardBounds(board, pTo)) return { ok: false, capturedEnemy: false };
      // Squares vacated by either twin are empty for occupancy checks.
      const isVacated = (r: number, c: number) =>
        (r === from.r && c === from.c) ||
        (!stacked && r === partnerSq.r && c === partnerSq.c);

      const ownOcc = isVacated(to.r, to.c) ? null : board[to.r][to.c];
      const merging = to.r === pTo.r && to.c === pTo.c; // landing on centre column
      const partnerOcc = merging
        ? null
        : isVacated(pTo.r, pTo.c)
        ? null
        : board[pTo.r][pTo.c];

      if (blocker(ownOcc) || blocker(partnerOcc)) return { ok: false, capturedEnemy: false };
      if (ownOcc && ownOcc.color === piece.color) return { ok: false, capturedEnemy: false };
      if (partnerOcc && partnerOcc.color === piece.color) return { ok: false, capturedEnemy: false };

      const ownEnemy = !!(ownOcc && ownOcc.color !== piece.color);
      // One big piece under both of them counts once.
      const both = !!ownOcc?.part && !!partnerOcc?.part && inBody(board, to, pTo);
      const partnerEnemy = !!(partnerOcc && partnerOcc.color !== piece.color) && !both;

      moves.push({
        from, to, piece,
        captured: ownEnemy ? ownOcc : null,
        kind,
        partnerFrom: partnerSq,
        partnerTo: pTo,
        partnerPiece,
        partnerCaptured: partnerEnemy ? partnerOcc : null,
      });
      return { ok: true, capturedEnemy: ownEnemy || partnerEnemy };
    };

    if (def.special === "shadowKnight") {
      const KN: Offset[] = [
        { dr: 2, dc: 1 }, { dr: 2, dc: -1 }, { dr: -2, dc: 1 }, { dr: -2, dc: -1 },
        { dr: 1, dc: 2 }, { dr: 1, dc: -2 }, { dr: -1, dc: 2 }, { dr: -1, dc: -2 },
      ];
      for (const o of KN) {
        tryAdd({ r: from.r + o.dr, c: from.c + o.dc }, "shadowLink");
      }
      return moves;
    }

    // twinTower — slide both pieces. Each twin always lands on the mirror
    // of the other; the mover slides along (dr, dc), the partner slides
    // along (dr, -dc) so they remain mirrored every step.
    const DIRS: Offset[] = [
      { dr: 1, dc: 0 }, { dr: -1, dc: 0 }, { dr: 0, dc: 1 }, { dr: 0, dc: -1 },
    ];
    for (const d of DIRS) {
      for (let dist = 1; ; dist++) {
        const to = { r: from.r + d.dr * dist, c: from.c + d.dc * dist };
        const res = tryAdd(to, "twinLink");
        if (!res.ok) break;
        if (res.capturedEnemy) break; // captures stop the slide
      }
    }
    return moves;
  }



  if (piece.part) return bigMovesFrom(state, from, piece, def, only);

  const promos = turnsInto(def, state.registry), follows = facesOf(def)?.how === "moved";
  const push = (to: Square, captured: Piece | null, more: Partial<Move> = {}) => {
    const face = follows ? { face: wayTo(from, to) } : {};
    // The other one of a pair may still turn the way it goes where only this one becomes something.
    if (promos.length && onFarSide(board, to, piece.color)) for (const promotion of promos) moves.push({ from, to, piece, captured, promotion, ...more, ...(more.kind === "pair" ? face : {}) });
    else moves.push({ from, to, piece, captured, ...more, ...face });
  };
  const seen = new Set<string>(); // dedupe across overlapping options
  const other = lifeTwin(board, from, piece, state.registry);
  /** Two that share one life: wherever this one goes, the other has to be able to make the same move in a mirror. */
  const goTogether = (options: MoveOption[], onStartingSquare: boolean, more?: Partial<Move>) => {
    if (board[other!.r][other!.c]!.frozen) return;
    // What the other one can do is what this one could on the board in a mirror. It may land on an empty square too
    // where this one only takes.
    const flipped = board.map((row) => [...row].reverse()), on = options.filter((o) => (o.condition !== "from-starting-square" || onStartingSquare) && !compileOption(o).error);
    const reach = (b: Board, o: MoveOption, mode: "move" | "capture" | "both") => emitFromSpec(b, state.registry, from, piece, turnedToFace(compileOption(o).spec, def, piece), mode);
    const theirs = new Set(on.flatMap((o) => reach(flipped, o, o.kind === "move-only" ? "move" : "both")).map((q) => `${q.r},${q.c}`));
    for (const opt of on)
      for (const { r, c } of reach(board, opt, opt.kind === "move-only" ? "move" : opt.kind === "capture-only" ? "capture" : "both")) {
        const k = `${r},${c}`, to = { r, c }, land = mirrorSquare(board, to), mine = board[r][c], its = board[land.r][land.c];
        if (seen.has(k) || !theirs.has(k) || same(to, land)) continue;
        if ((mine && (mine.color === piece.color || haltsRun(state, to, from, piece))) || (its && (its.color === piece.color || haltsRun(state, land, other!, piece)))) continue;
        seen.add(k);
        const hit = [...(mine ? [{ square: to, piece: mine }] : []), ...(its && !(mine && restOf(board, to, mine, state.registry).some((q) => same(q, land))) ? [{ square: land, piece: its }] : [])];
        push(to, hit[0]?.piece ?? null, { kind: "pair", mate: { from: other!, to: land }, ...(hit[0] && !same(hit[0].square, to) ? { epCapture: hit[0].square } : {}), ...(hit[1] ? { took: [hit[1]] } : {}), ...more });
      }
  };
  const goWays = (options: MoveOption[], onStartingSquare: boolean, more?: Partial<Move>) => {
    if (other) return goTogether(options, onStartingSquare, more);
    for (const opt of options) {
      const provenance = opt.id && abilitiesOf(def).some(p=>p.moveIds) ? { moveId: opt.id } : {};
      if (advancedPath(opt)) {
        for (const path of pathsOf(opt)) {
          const rotate = (o:Offset) => turnedToFace({leaps:[o]},def,piece).leaps![0];
          const absolute = (o:Offset) => { const q=rotate(o);return {r:from.r+q.dr,c:from.c+q.dc}; };
          const to=absolute(path.to), hits:{square:Square;piece:Piece}[]=[];
          if (board[to.r]?.[to.c]===undefined) continue;
          if (path.via.some(o=>{const q=absolute(o),p=board[q.r]?.[q.c];return p===undefined||!!p&&!isOpen(p,piece.color,state.registry)&&!same(q,from);}))continue;
          let blocked=false;
          for(const l of path.land){const q=absolute(l.at),p=board[q.r]?.[q.c];
            if(p===undefined||p&&(!l.take||p.color===piece.color||isFixture(p,state.registry)||haltsRun(state,q,from,piece))){blocked=true;break;}
            if(p&&!hits.some(h=>same(h.square,q))) hits.push({square:q,piece:p});
          }
          if(blocked)continue;
          const occ=board[to.r][to.c];
          if(occ&&(occ.color===piece.color||isFixture(occ,state.registry)))continue;
          if(occ&&path.kind==='move-only'||!occ&&path.kind==='capture-only')continue;
          if(occ&&!hits.some(h=>same(h.square,to)))hits.push({square:to,piece:occ});
          const key=JSON.stringify([to,opt.id,path.key]);if(seen.has(key))continue;seen.add(key);
          const [hit,...took]=hits;
          push(to,hit?.piece??null,{...more,...provenance,pathKey:path.key,...(hit&&!same(hit.square,to)?{epCapture:hit.square}:{}),...(took.length?{took}:{})});
        }
        continue;
      }
      if (opt.condition === "from-starting-square" && !onStartingSquare) continue;
      const compiled = compileOption(opt);
      if (compiled.error) continue;
      const mode: "move" | "capture" | "both" =
        opt.kind === "move-only" ? "move" : opt.kind === "capture-only" ? "capture" : "both";
      const targets = emitFromSpec(board, state.registry, from, piece, turnedToFace(compiled.spec, def, piece), mode, (at) => haltsRun(state, at, from, piece));
      for (const t of targets) {
        const k = `${t.r},${t.c}${provenance.moveId ? "|"+provenance.moveId : ""}`;
        if (t.ran) {
          const [first, ...took] = t.ran.map((square) => ({ square, piece: board[square.r][square.c]! }));
          if (!seen.has(`${k}|r`)) push({ r: t.r, c: t.c }, first.piece, { kind: "run", epCapture: first.square, ...(took.length ? { took } : {}), ...more, ...provenance });
          seen.add(`${k}|r`);
          continue;
        }
        if (t.takes) {
          if (!seen.has(`${k}|j`)) push({ r: t.r, c: t.c }, board[t.takes.r][t.takes.c], { kind: "jumpTake", epCapture: t.takes, ...more, ...provenance });
          seen.add(`${k}|j`);
          continue;
        }
        if (seen.has(k)) continue;
        seen.add(k);
        const occ = board[t.r][t.c];
        push(t, occ && occ.color !== piece.color ? occ : null, {...more,...provenance});
      }
    }
  };
  if (def.options && def.options.length > 0) {
    goWays(openWays(def.options, only), untouched(state, from));
    if (only) return moves;
  } else if (def.movement || def.capture) {
    const moveSpec = turnedToFace(def.movement ?? {}, def, piece);
    const captureSpec = def.capture ? turnedToFace(def.capture, def, piece) : moveSpec;
    const moveTargets = emitFromSpec(board, state.registry, from, piece, moveSpec, "move");
    const captureTargets = emitFromSpec(board, state.registry, from, piece, captureSpec, "capture");
    for (const t of moveTargets) push(t, null);
    for (const t of captureTargets) {
      const occ = board[t.r][t.c];
      if (!occ) continue;
      const targetIsBarricade = isImmobileBarricade(occ, state.registry);
      if (targetIsBarricade) {
        // Friendly fire on barricades is allowed for pieces that can break
        // them (not pawns, not archers). Front-arc immunity is enforced later.
        if (canDestroyBarricade(piece, state.registry)) push(t, occ);
      } else if (occ.color !== piece.color) {
        push(t, occ);
      }
    }
    for (const m of moves) seen.add(`${m.to.r},${m.to.c}`);
  }
  // The ways that rest, where it can't go without them.
  for (const { p, i } of dashesOf(def)) if (rested(piece, i)) goWays(p.options!, false, { ability: i, rest: restAfter(p, waitAt(piece, i)) });

  addShots(state, from, piece, def, moves);

  // King's Hand combo step: a single 2-square king-line move that counts as
  // both of its required turn-steps. Only generated when no pending second
  // move is owed (otherwise the second step is a normal 1-square leap).
  // Requires the intermediate square to be empty and the landing square to
  // be empty or hold a capturable enemy.
  if ((piece.id === "H" || piece.id === "G" || piece.id === "L") && !state.pendingHand) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const midR = from.r + dr, midC = from.c + dc;
        const toR = from.r + 2 * dr, toC = from.c + 2 * dc;
        if (!inBoardBounds(board, { r: toR, c: toC })) continue;
        if (board[midR][midC] !== null) continue; // path must be unobstructed
        const t = board[toR][toC];
        if (t && (t.color === piece.color || isBarricade(t, state.registry) || isFixture(t, state.registry))) continue;
        moves.push({ from, to: { r: toR, c: toC }, piece, captured: t ?? null, kind: "handDouble" });
      }
    }
  }

  // Castling: king moves two squares laterally toward an un-moved rook.
  // Only generated for the side to move — prevents infinite recursion when
  // isSquareAttacked scans the opposing king's pseudo-moves.
  if (def.royal && piece.id === "K" && piece.color === state.turn) {
    const castles = generateCastles(state, from, piece);
    for (const m of castles) moves.push(m);
  }

  return moves;
}

/** The same for a piece on more than one square: see big.ts. Whichever of its squares is tapped, it's the same
 *  moves, and `to` is where that square goes. */
function bigMovesFrom(state: GameState, from: Square, piece: Piece, def: PieceDef, only?: string[]): Move[] {
  const { board, registry } = state, { color } = piece, moves: Move[] = [];
  const size = sizeOf(def)!, way = wayOf(piece, def), body = bodyAt(board, from), [first] = body, shape = piece.part! >> 2, at = body.findIndex((q) => same(q, from));
  const train = isTrain(def), follows = facesOf(def)?.how === "moved", seen = new Set<string>();
  const look = (r: number, c: number): number => {
    const t = board[r]?.[c];
    return t === undefined ? OFF : t === null ? FREE : isOpen(t, color, registry) ? GATE : t.color === color || isFixture(t, registry) ? STOP : FOE;
  };
  const goWays = (options: MoveOption[], fresh: boolean, more?: Partial<Move>) => {
    const ways = options.flatMap((o) => {
      const { spec, error } = compileOption(o);
      return error || (o.condition === "from-starting-square" && !fresh) ? [] : [{ spec: turnedToFace(spec, def, piece), move: o.kind !== "capture-only", capture: o.kind !== "move-only" }];
    });
    goBig(ways, def, first, shape, way, look, (r, c, to, takes, ran) => {
      const k = `${r},${c},${to}${ran ? "|r" : ""}`, cells = cellsOf({ r, c }, shapeOf(size, to));
      if (seen.has(k) || (r === first.r && c === first.c && to === way)) return;
      seen.add(k);
      const lands = train ? cells.reduce((a, b) => (aheadBy(to, b.r - a.r, b.c - a.c) > 0 ? b : a)) : cells[at];
      const under: { square: Square; piece: Piece }[] = [], skip = new Set<string>();
      if (takes)
        for (const q of ran ? ranOver(def, first, shape, way, { r, c }, to) : cells) {
          const t = board[q.r][q.c];
          if (!t || t.color === color || skip.has(`${q.r},${q.c}`)) continue;
          under.push({ square: q, piece: t });
          skip.add(`${q.r},${q.c}`);
          // Two halves of the same piece are taken together.
          for (const x of restOf(board, q, t, registry)) skip.add(`${x.r},${x.c}`);
        }
      const [hit, ...took] = under;
      moves.push({
        from, to: lands, piece, captured: hit?.piece ?? null, cells, ...(ran ? { kind: "run" as const } : {}), ...more,
        ...(hit && !same(hit.square, lands) ? { epCapture: hit.square } : {}), ...(took.length ? { took } : {}), ...(follows ? { face: to } : {}),
      });
    }, {
      who: (r, c) => Math.min(...[{ r, c }, ...restOf(board, { r, c }, board[r][c]!, registry)].map((q) => q.r * 256 + q.c)),
      stops: (r, c) => haltsRun(state, { r, c }, from, piece),
    });
  };
  goWays(openWays(def.options, only), untouched(state, from));
  if (only) return moves;
  for (const { p, i } of dashesOf(def)) if (rested(piece, i)) goWays(p.options!, false, { ability: i, rest: restAfter(p, waitAt(piece, i)) });
  addShots(state, from, piece, def, moves);
  return moves;
}

/** Generate castling moves for the given king. Checks: king/rook un-moved,
 *  empty path, king not in check, king does not pass through or land on
 *  an attacked square. */
function generateCastles(state: GameState, from: Square, king: Piece): Move[] {
  const out: Move[] = [];
  const board = state.board;
  const wide = boardIsWide(board);
  const opp: Color = king.color === "w" ? "b" : "w";

  // Has the king ever moved?
  const kingMoved = state.history.some(
    (m) => m.piece.color === king.color && m.piece.id === "K" && hasGone(m),
  );
  if (kingMoved) return out;
  if (inCheck(state, king.color)) return out;

  // Asked with the king standing there. An empty square would get the wrong
  // answer: a pawn steps straight ahead but captures sideways, and a dragon only
  // burns what it can see.
  const unsafe = (sq: Square) => {
    const b = cloneBoard(board);
    b[from.r][from.c] = null;
    b[sq.r][sq.c] = king;
    return isSquareAttacked({ ...state, board: b }, sq, opp);
  };

  // Castling direction is lateral to pawn movement.
  // Wide boards: pawns push along columns → castle along rows (dr=±1, dc=0).
  // Tall boards: pawns push along rows → castle along columns (dr=0, dc=±1).
  const lateralOffsets: Offset[] = wide
    ? [{ dr: 1, dc: 0 }, { dr: -1, dc: 0 }]
    : [{ dr: 0, dc: 1 }, { dr: 0, dc: -1 }];

  for (const o of lateralOffsets) {
    // Scan outward from the king for a friendly, un-moved rook on the same rank/file.
    let r = from.r + o.dr;
    let c = from.c + o.dc;
    let rookSq: Square | null = null;
    while (board[r]?.[c] !== undefined) {
      const t = board[r][c];
      if (t) {
        if (t.color === king.color && t.id === "R" && !t.frozen) rookSq = { r, c };
        break;
      }
      r += o.dr;
      c += o.dc;
    }
    if (!rookSq) continue;

    const rookMoved = state.history.some(
      (m) => m.piece.color === king.color && m.piece.id === "R" && hasGone(m) &&
        m.from && m.from.r === rookSq!.r && m.from.c === rookSq!.c,
    );
    if (rookMoved) continue;

    // Path between king and rook is already empty (loop above). King moves 2
    // toward the rook; rook lands on the square the king passed through. With the
    // rook right beside the king there is no such square, and the king would land
    // behind it or off the board.
    if (rookSq.r === from.r + o.dr && rookSq.c === from.c + o.dc) continue;
    const kingTo: Square = { r: from.r + 2 * o.dr, c: from.c + 2 * o.dc };
    const rookTo: Square = { r: from.r + o.dr, c: from.c + o.dc };
    // King must not pass through or land on an attacked square.
    if (unsafe(rookTo) || unsafe(kingTo)) continue;

    out.push({
      from,
      to: kingTo,
      piece: king,
      captured: null,
      kind: "castle",
      rookFrom: rookSq,
      rookTo,
    });
  }

  // Juggernaut castle: King jumps 3 squares toward an un-moved Juggernaut
  // pair on the same rank; the Juggernaut slides into the two squares the
  // King crossed (origin+1 and origin+2). King lands on origin+3, which
  // must be one of the Juggernaut's vacated squares. Same safety rules as
  // castling.
  for (const o of lateralOffsets) {
    let r = from.r + o.dr;
    let c = from.c + o.dc;
    let juggInner: Square | null = null;
    while (board[r]?.[c] !== undefined) {
      const t = board[r][c];
      if (t) {
        if (t.color === king.color && state.registry[t.id]?.special === "juggernaut") {
          juggInner = { r, c };
        }
        break;
      }
      r += o.dr;
      c += o.dc;
    }
    if (!juggInner) continue;
    const partner = findJuggPartner(board, juggInner, king.color, state.registry);
    if (!partner) continue;
    // Partner must lie along the castling axis, farther from king than inner.
    const innerDist = Math.abs(juggInner.r - from.r) + Math.abs(juggInner.c - from.c);
    const partnerDist = Math.abs(partner.r - from.r) + Math.abs(partner.c - from.c);
    if (partnerDist !== innerDist + 1) continue; // pair not aligned outward
    // King moves exactly 3 squares toward the Juggernaut. Its landing square
    // must be empty OR be one of the Juggernaut's two halves (which vacate).
    const kingTo: Square = { r: from.r + 3 * o.dr, c: from.c + 3 * o.dc };
    if (!inBoardBounds(board, kingTo)) continue;
    const landing = board[kingTo.r][kingTo.c];
    const landingIsJugg =
      (kingTo.r === juggInner.r && kingTo.c === juggInner.c) ||
      (kingTo.r === partner.r && kingTo.c === partner.c);
    if (landing && !landingIsJugg) continue;
    // Has either juggernaut half moved?
    const juggMoved = state.history.some(
      (m) => m.piece.color === king.color && m.piece.id === "J",
    );
    if (juggMoved) continue;
    // Squares strictly between king and inner J must be empty (true from scan).
    // Pass squares (king walks through): origin+1, origin+2, origin+3.
    const pass1: Square = { r: from.r + o.dr, c: from.c + o.dc };
    const pass2: Square = { r: from.r + 2 * o.dr, c: from.c + 2 * o.dc };
    // King must not pass through or land on an attacked square.
    if (unsafe(pass1) || unsafe(pass2) || unsafe(kingTo)) continue;
    // Juggernaut ends on pass1 + pass2.
    out.push({
      from,
      to: kingTo,
      piece: king,
      captured: null,
      kind: "juggCastle",
      juggFrom: [juggInner, partner],
      juggTo: [pass1, pass2],
    });
  }
  return out;
}

/** Whether a piece would be stuck on a square: a pawn on the far side, or anything else that turns there. */
function stuckAt(state: Pick<GameState, "board" | "registry">, id: PieceId, at: Square, color: Color): boolean {
  const d = state.registry[id];
  return onFarSide(state.board, at, color) && (d?.special === "pawn" || d?.special === "shapeshifter" || turnsInto(d, state.registry).length > 0);
}

/** Castling that needs both to have stayed, once this piece has moved: it never comes back. */
export const tooLate = (state: GameState, sq: Square, i: number): boolean => {
  const p = abilitiesOf(state.registry[state.board[sq.r]?.[sq.c]?.id ?? ""])[i];
  return p?.does === "castle" && !!p.first && !untouched(state, sq);
};
/** Nobody goes anywhere when armor breaks: not the piece that hits, and not the one that is hit. */
export const hasGone = (m: Move): boolean => m.kind !== "crack";
const cracksOnly = (m: Move): boolean => !m.captured && !!m.cracks?.some((x) => same(x.square, m.to));
/** Whether nothing ever moved from or to a square, or any other square of the piece on it. */
export function untouched(state: Pick<GameState, "history" | "board">, sq: Square): boolean {
  const body = bodyAt(state.board, sq);
  return !state.history.some((m) => hasGone(m) && body.some((s) => (m.from && same(m.from, s)) || (same(m.to, s) && !cracksOnly(m)) || (m.kind === "pair" && (same(m.mate!.from, s) || same(m.mate!.to, s))) || m.more?.some((q) => same(q, s))));
}

/** Every piece that goes along with a move. */
export const matesOf = (m: Pick<Move, "mate" | "mates">): NonNullable<Move["mate"]>[] => (m.mate ? [m.mate, ...(m.mates ?? [])] : []);

/** The pieces that move along with one that goes `from` one square `to` another, and where they land.
 *  They only ever land on an empty square: with no room, one stays, or gets off as near as it can. */
function matesFor(state: GameState, { from: at, to, cells }: Move, piece: Piece, after: Board): NonNullable<Move["mate"]>[] {
  const { board, registry } = state;
  const def = registry[piece.id];
  const p = piece.raisedOnce ? undefined : abilitiesOf(def).find((x) => x.does === "along" || x.does === "mirror");
  if (!p || sharesLife(def)) return [];
  const from = at!, named = powerPieces(def, p);
  const comes = (at: Square) => {
    const m = board[at.r]?.[at.c];
    return !!m && m.color === piece.color && !m.frozen && canTeam(registry[m.id]) && (!named || named.includes(m.id));
  };
  // Its own square counts as empty, and so does the one the other piece has left.
  const fits = (b: Board, at: Square, land: Square) =>
    inBoardBounds(b, land) && !same(at, land) && b[land.r][land.c] === null && !stuckAt(state, board[at.r][at.c]!.id, land, piece.color);
  if (p.does === "mirror") {
    const at = mirrorSquare(board, from), land = mirrorSquare(board, to);
    return !same(at, from) && comes(at) && fits(after, at, land) ? [{ from: at, to: land }] : [];
  }
  const now = cells ? after[to.r]?.[to.c] : null, way = wayOf(piece, def);
  const by = now?.part ? wentBy(isTrain(def), firstOf(from, piece.part), piece.part! >> 2, way, cells![0], now.part >> 2, wayOf(now, def)) : { dr: to.r - from.r, dc: to.c - from.c };
  // The squares around it before and after, and those it stands on.
  const around = besides(board, registry, from, piece), seats = cells ? ringOf(cells[0], now!.part! >> 2, way) : aroundOf(piece, registry).map((o) => [plus(to, o)]);
  const all = around.flatMap((list, k) => list.map((q) => ({ k, from: q }))).filter((x) => comes(x.from)).map((x) => ({ ...x, to: plus(x.from, by) }));
  const without = (some: typeof all) => {
    const b = cloneBoard(after);
    for (const { from: q } of some) b[q.r][q.c] = null;
    return b;
  };
  // They set off together, so one may land where another stood, unless that one has to stay.
  let going = p.all ? all : all.filter((x) => fits(after, x.from, x.to)).slice(0, 1);
  for (let n = -1; p.all && n !== going.length; ) {
    n = going.length;
    const b = without(going);
    going = going.filter((x) => fits(b, x.from, x.to));
  }
  const out = going.map(({ from: a, to: q }) => ({ from: a, to: q }));
  if (p.near && (p.all || !out.length)) {
    const b = without(going);
    for (const x of going) b[x.to.r][x.to.c] = board[x.from.r][x.from.c];
    for (const x of all) {
      // One that's still beside it is where it wants to be.
      if (going.includes(x) || seats.some((list) => list.some((q) => same(q, x.from)))) continue;
      const seat = NEAREST[x.k].flatMap((k) => seats[k]).find((q) => fits(b, x.from, q));
      if (!seat) continue;
      b[seat.r][seat.c] = b[x.from.r][x.from.c];
      b[x.from.r][x.from.c] = null;
      out.push({ from: x.from, to: seat });
      if (!p.all) break;
    }
  }
  return out;
}

/** What the taken pieces leave behind, in the order they fell. `after` is the board without them. */
function leftBehind(state: GameState, m: Move, after: Board): Move["leaves"] {
  if (m.kind === "bite" || m.kind === "juggShift" || m.kind === "juggCharge" || m.kind === "shadowLink" || m.kind === "twinLink") return undefined;
  const fell = [...takenBy(m), ...(m.blown ?? []).filter((x) => isFirst(x.piece))];
  const out: NonNullable<Move["leaves"]> = [];
  for (const { square, piece } of fell) {
    const def = state.registry[piece.id], id = !piece.raisedOnce && !def?.royal && powerPieces(def, traitOf(def, "leave") ?? { does: "door", reach: "next", every: 1 })?.[0];
    if (!id || !canBeBrought(state.registry[id])) continue;
    const around = besides(after, state.registry, square, piece), [left, right, back, ahead, ...corners] = around;
    const free = (sq: Square) => after[sq.r]?.[sq.c] === null && !out.some((x) => same(x.square, sq)) && !stuckAt(state, id, sq, piece.color);
    const put = (at: Square) => out.push({ square: at, piece: freshPiece({ id, color: piece.color, raisedOnce: true }, state.registry[id]) });
    const all = traitOf(def, "leave")!;
    if (all.each) {
      for (const k of aroundPlaces(all.dir)!) for (const at of around[k]) if (free(at)) put(at);
      continue;
    }
    const own = piece.part ? cellsOf(firstOf(square, piece.part), piece.part >> 2) : [square];
    const spot = [own, back, corners[0], corners[1], left, right, corners[2], corners[3], ahead].flat().find(free);
    if (spot) put(spot);
  }
  return out.length ? out : undefined;
}
/** Whether a piece in this game leaves something when it's taken, or blows up. */
const some = { leave: new WeakMap<GameState["registry"], boolean>(), burst: new WeakMap<GameState["registry"], boolean>() };
function anyHas(registry: GameState["registry"], does: "leave" | "burst"): boolean {
  let on = some[does].get(registry);
  if (on === undefined) some[does].set(registry, (on = Object.values(registry).some((d) => traitOf(d, does))));
  return on;
}

const sharedIn = new WeakMap<GameState["registry"], boolean>();
function anyShares(registry: GameState["registry"]): boolean {
  let on = sharedIn.get(registry);
  if (on === undefined) sharedIn.set(registry, (on = Object.values(registry).some(sharesLife)));
  return on;
}

/** What goes with a taken piece that blows up: what took it by going there, or everything around it as
 *  well. Kings, Prisms and what has a shield stay. `after` is the board without the taken piece. */
function burstBy(state: GameState, m: Move, after: Board): NonNullable<Move["blown"]> {
  if ((!m.captured && !m.blown) || m.kind === "bite" || m.kind === "juggShift" || m.kind === "juggCharge" || m.kind === "shadowLink" || m.kind === "twinLink") return [];
  const { registry } = state, gone = new Map<string, { square: Square; piece: Piece }>();
  const add = (square: Square | null) => {
    const piece = square && after[square.r]?.[square.c];
    if (piece) gone.set(`${square.r},${square.c}`, { square, piece });
  };
  for (const { square: at, piece } of [...(m.captured && m.kind !== "powerBlast" ? [{ square: takenAt(m), piece: m.captured }] : []), ...(m.took ?? []), ...(m.blown ?? []).filter((x) => isFirst(x.piece))]) {
    const how = state.rules?.blast ? "blast" : piece.raisedOnce ? undefined : traitOf(registry[piece.id], "burst")?.hits;
    if (!how) continue;
    const squares = how === "one" ? (staysPut(m) || isPowerMove(m) ? [] : [m.to]) :
      piece.part ? [...cellsOf(firstOf(at, piece.part), piece.part >> 2), ...besides(after, registry, at, piece).flat()] : [{ dr: 0, dc: 0 }, ...STRAIGHT, ...SLANTED].map((o) => plus(at, o));
    for (const square of squares) {
      const p = after[square.r]?.[square.c];
      if (!p || p.shield || (registry[p.id]?.royal && !state.rules?.open) || isFixture(p, registry)) continue;
      // Where whatever is taken blows up, pawns nearby stay, as in Atomic chess. Or the board is empty in no time.
      if (state.rules?.blast && registry[p.id]?.special === "pawn" && !squareEq(square, at) && !squareEq(square, m.to)) continue;
      for (const q of [square, ...restOf(after, square, p, registry), lifeTwin(after, square, p, registry)]) add(q);
    }
  }
  return [...gone.values()];
}

/** Who falls with what a move takes, since the two share one life. It counts as blown away with it, though
 *  nothing blows up there. */
function fallsWith(state: GameState, m: Move): NonNullable<Move["blown"]> {
  if (m.kind === "bite") return [];
  const { board, registry } = state;
  let hit = [...takenBy(m), ...(m.partnerCaptured ? [{ square: m.partnerTo!, piece: m.partnerCaptured }] : []), ...(m.blown ?? [])];
  if (m.juggTrampled || m.kind === "juggShift") {
    // Each square it came over.
    const after = applyMoveToBoard(board, m);
    hit = board.flatMap((row, r) => row.flatMap((piece, c) => (piece && piece.color !== m.piece.color && after[r][c] !== piece ? [{ square: { r, c }, piece }] : [])));
  }
  return hit.flatMap(({ square, piece }) => {
    const at = lifeTwin(board, square, piece, registry);
    return at && !hit.some((x) => same(x.square, at)) ? [{ square: at, piece: board[at.r][at.c]!, falls: true as const }] : [];
  });
}

/** What else happens with a move, from the traits of the piece and of what it takes. One move can
 *  become several, when the piece may choose what it turns into. */
function withTraits(state: GameState, moves: Move[]): Move[] {
  if (!moves.length) return moves;
  const { registry } = state;
  const piece = moves[0].piece, def = registry[piece.id];
  const bite = traitOf(def, "bite"), grow = traitOf(def, "grow");
  const teams = !piece.raisedOnce && !!(traitOf(def, "along") || traitOf(def, "mirror")), shared = anyShares(registry);
  const leaves = anyHas(registry, "leave"), bursts = !!state.rules?.blast || anyHas(registry, "burst");
  if (!bite && !grow && !teams && !leaves && !bursts && !shared) return moves;
  let out = moves;
  if (bite) {
    const done = new Set<string>();
    out = out.flatMap((m) => {
      if(bite.moveIds&&!bite.moveIds.includes(m.moveId??""))return [m];
      const own = !m.kind || m.kind === "archerShoot";
      const id = own && m.captured && m.captured.color !== piece.color ? (powerPieces(def, bite)?.[0] ?? m.captured.id) : undefined;
      if (!id || registry[m.captured!.id]?.royal || !canBeBrought(registry[id]) || stuckAt(state, id, m.to, piece.color)) return [m];
      // It stays where it is, so turning at the far side doesn't come into it.
      const k = `${m.to.r},${m.to.c},${m.rest ?? ""}`;
      if (done.has(k)) return [];
      done.add(k);
      const { promotion: _, ...rest } = m;
      return [{ ...rest, kind: "bite" as const, resurrectPieceId: id }];
    });
  }
  if (grow)
    out = out.flatMap((m) => {
      if (grow.moveIds&&!grow.moveIds.includes(m.moveId??""))return [m];
      if (!m.captured || m.captured.color === piece.color || m.promotion || (!goes(m) && m.kind !== "archerShoot")) return [m];
      const at = goes(m) ? m.to : m.from!;
      const into = [...new Set(powerPieces(def, grow)!.map((id) => (id === TOOK ? m.captured!.id : id)))]
        .filter((id) => id !== piece.id && canBeBrought(registry[id]) && !(id === m.captured!.id && registry[id]?.immobile) && !stuckAt(state, id, at, piece.color));
      return into.length ? into.map((id) => ({ ...m, shapeshiftTo: id })) : [m];
    });
  if (teams)
    out = out.map((m) => {
      if (m.kind || !m.from) return m;
      const [mate, ...mates] = matesFor(state, m, piece, applyMoveToBoard(state.board, m));
      return mate ? { ...m, mate, ...(mates.length ? { mates } : {}) } : m;
    });
  if (shared)
    out = out.map((m) => {
      if (!m.captured && !m.blown && !m.partnerCaptured) return m;
      const too = fallsWith(state, m);
      return too.length ? { ...m, blown: [...(m.blown ?? []), ...too] } : m;
    });
  if (bursts)
    out = out.map((m) => {
      if (!m.captured && !m.blown) return m;
      const more = burstBy(state, m, applyMoveToBoard(state.board, m));
      return more.length ? { ...m, blown: [...(m.blown ?? []), ...more] } : m;
    });
  if (leaves)
    out = out.map((m) => {
      if (!m.captured && !m.blown) return m;
      const left = leftBehind(state, m, applyMoveToBoard(state.board, m));
      return left ? { ...m, leaves: left } : m;
    });
  return out;
}

/** All drops a side can play right now. */
export function dropMoves(state: GameState, color: Color): Move[] {
  const out: Move[] = [];
  const reserves = state.reserves[color];
  if (!reserves) return out;
  const { rows, cols } = rowsCols(state.board);
  for (const id of Object.keys(reserves)) {
    const count = reserves[id];
    if (!count) continue;
    const def = state.registry[id];
    if (!def || sizeOf(def)) continue;
    // Barricades, and what a player made that way, go only right in front of a friendly piece
    // (one square toward the other side, whichever way that piece faces).
    const inFront = id === "X" || !!def.inFront;
    const dir = pawnDir(color);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (state.board[r][c] !== null) continue;
        // Where hands fill up as you play, a pawn isn't put down where it would be stuck.
        if (state.rules?.keep && stuckAt(state, id, { r, c }, color)) continue;
        if (inFront) {
          const br = r - dir;
          if (br < 0 || br >= rows) continue;
          const behind = state.board[br][c];
          if (!behind || behind.color !== color) continue;
        }
        out.push({
          from: null,
          to: { r, c },
          piece: { id, color },
          captured: null,
          kind: "drop",
          dropPieceId: id,
        });
      }
    }
  }
  return out;
}

/** If the captured piece is a mirrored twin (Shadow Knight "E", Twin Tower "V"),
 *  return the mirror-square location of its still-living partner on `b` (or null). */
function mirrorTwinAt(b: Board, sq: Square, captured: Piece | null | undefined): Square | null {
  if (!captured) return null;
  if (captured.id !== "E" && captured.id !== "V") return null;
  const cols = b[0]?.length ?? 0;
  const mr = sq.r;
  const mc = cols - 1 - sq.c;
  if (mr === sq.r && mc === sq.c) return null;
  if (mr < 0 || mr >= b.length || mc < 0 || mc >= cols) return null;
  const t = b[mr][mc];
  if (t && t.id === captured.id && t.color === captured.color) return { r: mr, c: mc };
  return null;
}

/** Mirrored linked pieces (Shadow Knight "E", Twin Tower "V") die in pairs:
 *  if one half is captured, the partner on the mirror square is also removed. */
function killMirrorTwin(b: Board, sq: Square, captured: Piece | null | undefined): void {
  const part = mirrorTwinAt(b, sq, captured);
  if (part) b[part.r][part.c] = null;
}

/** The other half of a Juggernaut on `b`. */
function juggHalfAt(b: Board, at: Square, color: Color): Square | null {
  return juggHalf(b, at, (t) => t.id === "J" && t.color === color);
}

/** Whoever takes one half of a Juggernaut takes the other with it, and the same goes for each square of a big
 *  piece. `before` is the board before the move, and a half that something else already stands on is gone. */
function killJuggHalf(b: Board, before: Board, sq: Square, captured: Piece | null | undefined): void {
  if (captured?.part) for (const q of bodyAt(before, sq)) if (b[q.r][q.c] === before[q.r][q.c]) b[q.r][q.c] = null;
  if (captured?.id !== "J") return;
  const half = juggHalfAt(before, sq, captured.color), t = half && b[half.r][half.c];
  if (half && t?.id === "J" && t.color === captured.color) b[half.r][half.c] = null;
}

/** Takes everything off that a move took, where nothing else stands by now. */
function clearTaken(b: Board, before: Board, m: Move): void {
  for (const { square: q, piece } of takenBy(m)) {
    if (b[q.r][q.c] === before[q.r][q.c]) b[q.r][q.c] = null;
    killJuggHalf(b, before, q, piece);
    killMirrorTwin(b, q, piece);
  }
}

/** A shield stays on a piece that turns into another one. */
const shieldOf = (p: Piece | null) => (p?.shield ? { shield: p.shield } : {});

export function applyMoveToBoard(board: Board, move: Move): Board {
  const b = moveOnBoard(board, move);
  if(move.pathKey)clearTaken(b,board,move);
  if (move.mate && move.kind !== "teamCastle") {
    const all = matesOf(move).map(({ from, to }) => ({ from, to, piece: move.kind === "pair" ? asItsTwin(board, move, { from, to }) : b[from.r][from.c] }));
    for (const { from } of all) b[from.r][from.c] = null;
    for (const { to, piece } of all) b[to.r][to.c] = piece;
  }
  for (const { square } of move.cracks ?? []) onAll(b, square, (p) => ({ ...p, cracked: true }));
  for (const { square } of move.blown ?? []) b[square.r][square.c] = null;
  for (const { square, piece } of move.leaves ?? []) b[square.r][square.c] = piece;
  return b;
}

/** The other one of a pair as it lands: it turns the way it goes, rests and becomes something as the first one does. */
function asItsTwin(board: Board, m: Move, { from, to }: { from: Square; to: Square }): Piece {
  const p = board[from.r][from.c]!;
  if (m.promotion && onFarSide(board, to, p.color)) return { id: m.promotion, color: p.color, ...shieldOf(p) };
  const rests = m.rest !== undefined ? withWaitAt(p, m.ability!, m.rest) : p;
  return m.face === undefined ? rests : facingTo(rests, wayTo(from, to));
}

/** Puts a big piece on its new squares, from those where it stood. */
function standOn(b: Board, before: Board, { from, cells, face }: Move, piece: Piece): void {
  for (const q of bodyAt(before, from!)) b[q.r][q.c] = null;
  const shape = cells!.length > 2 ? 3 : cells![0].r === cells![1].r ? 1 : 2, now = face === undefined ? piece : facingTo(piece, face);
  cells!.forEach((q, i) => { b[q.r][q.c] = { ...now, part: shape * 4 + i }; });
}

function moveOnBoard(board: Board, move: Move): Board {
  const b = cloneBoard(board);
  if (move.kind === "handPass") {
    // Turn-ending no-op when the King's Hand has no legal second step.
    return b;
  }
  if (move.kind === "rotate") {
    const p = b[move.to.r][move.to.c];
    if (p && move.cells) standOn(b, board, move, p);
    else if (p) b[move.to.r][move.to.c] = facingTo(p, move.face!);
    return b;
  }
  if (move.kind === "drop") {
    b[move.to.r][move.to.c] = { id: move.piece.id, color: move.piece.color };
    return b;
  }
  if (move.kind === "dragonAttack") {
    // Dragon stays; enemy removed.
    b[move.to.r][move.to.c] = null;
    killJuggHalf(b, board, move.to, move.captured);
    killMirrorTwin(b, move.to, move.captured);
    return b;
  }
  if (move.kind === "powerReturn" || move.kind === "powerSummon") {
    // The piece with the power stays where it is.
    for (const { r, c } of [move.to, ...(move.more ?? [])]) b[r][c] = { id: move.resurrectPieceId!, color: move.piece.color, ...(move.gifted ? {} : { raisedOnce: true }), ...(move.resurrectOriginalOwner ? { undead: true } : {}) };
    return b;
  }
  if (move.kind === "bite") {
    const half = move.captured!.id === "J" ? juggHalfAt(b, move.to, move.captured!.color) : mirrorTwinAt(b, move.to, move.captured);
    if (half) b[half.r][half.c] = null;
    killJuggHalf(b, board, move.to, move.captured!.part ? move.captured : null);
    if (move.rest !== undefined && move.from) b[move.from.r][move.from.c] = withWaitAt(b[move.from.r][move.from.c]!, move.ability!, move.rest);
    b[move.to.r][move.to.c] = { id: move.resurrectPieceId!, color: move.piece.color, raisedOnce: true };
    return b;
  }
  if (move.kind === "teamThrow") return b;
  if (move.kind === "crack") {
    if (move.rest !== undefined) onAll(b, move.from!, (p) => withWaitAt(p, move.ability!, move.rest!));
    return b;
  }
  if (move.from && isPowerMove(move) && move.kind !== "powerTake" && move.kind !== "powerFire") {
    const { from, to } = move;
    const user = b[from.r][from.c];
    const there = b[to.r][to.c];
    if (move.kind === "powerSwap") {
      b[to.r][to.c] = user;
      b[from.r][from.c] = there;
    } else if (move.kind === "powerTeleport") {
      b[to.r][to.c] = user;
      b[from.r][from.c] = null;
    } else if (move.kind === "teamCastle") {
      const mate = move.mate!, other = b[mate.from.r][mate.from.c];
      b[from.r][from.c] = null;
      b[mate.from.r][mate.from.c] = null;
      b[mate.to.r][mate.to.c] = other;
      b[to.r][to.c] = user;
    } else if (move.kind === "powerBecome") {
      b[to.r][to.c] = { id: move.promotion!, color: move.piece.color, ...shieldOf(user) };
    } else if (move.kind === "powerBlast") {
      for (const { square } of move.blown ?? []) b[square.r][square.c] = null;
    } else if (there && move.kind === "powerTurn") {
      const now: Piece = { id: there.id, color: move.piece.color, raisedOnce: true, ...(there.cracked ? { cracked: true as const } : {}) };
      b[to.r][to.c] = move.face === undefined ? now : facingTo(now, move.face);
    } else if (there && (move.kind === "powerFreeze" || move.kind === "powerShield")) {
      // The turn a shield is given in counts as well.
      const mark = move.kind === "powerFreeze" ? { frozen: move.turns ?? FROZEN_FOR } : { shield: (move.turns ?? SHIELDED_FOR) + 1 };
      for (const { r, c } of [to, ...(move.also ?? []).map((x) => x.square)]) b[r][c] = { ...b[r][c]!, ...mark };
    }
    return b;
  }
  if (move.kind === "archerShoot" || move.kind === "powerTake" || move.kind === "powerFire" || move.kind === "volley") {
    // Archer/Trebuchet stays in place; target enemy is removed (true ranged attack).
    if (move.captured) b[move.to.r][move.to.c] = null;
    for (const { square } of move.blown ?? []) b[square.r][square.c] = null;
    if (move.shapeshiftTo && move.from) b[move.from.r][move.from.c] = { id: move.shapeshiftTo, color: move.piece.color, ...shieldOf(move.piece) };
    // Ranged kill on a juggernaut destroys its partner half too.
    killJuggHalf(b, board, move.to, move.captured);
    killMirrorTwin(b, move.to, move.captured);
    return b;
  }
  if (move.kind === "castle" && move.from && move.rookFrom && move.rookTo) {
    const shield = shieldOf(b[move.rookFrom.r][move.rookFrom.c]);
    b[move.from.r][move.from.c] = null;
    b[move.rookFrom.r][move.rookFrom.c] = null;
    b[move.to.r][move.to.c] = { id: move.piece.id, color: move.piece.color };
    b[move.rookTo.r][move.rookTo.c] = { id: "R", color: move.piece.color, ...shield };
    return b;
  }
  if (move.kind === "juggCastle" && move.from && move.juggFrom && move.juggTo) {
    b[move.from.r][move.from.c] = null;
    for (const s of move.juggFrom) b[s.r][s.c] = null;
    b[move.to.r][move.to.c] = { id: move.piece.id, color: move.piece.color };
    for (const s of move.juggTo) b[s.r][s.c] = { id: "J", color: move.piece.color };
    return b;
  }
  if (move.kind === "portalSwap" && move.from) {
    const friendly = b[move.to.r][move.to.c];
    b[move.to.r][move.to.c] = { id: move.piece.id, color: move.piece.color, ...shieldOf(move.piece) };
    b[move.from.r][move.from.c] = friendly;
    return b;
  }
  if ((move.kind === "shadowLink" || move.kind === "twinLink") &&
      move.from && move.partnerFrom && move.partnerTo && move.partnerPiece) {
    // Clear both source squares first, then write both destinations. This
    // correctly handles cases where partner lands on the mover's vacated
    // square (or vice versa).
    b[move.from.r][move.from.c] = null;
    b[move.partnerFrom.r][move.partnerFrom.c] = null;
    b[move.to.r][move.to.c] = { id: move.piece.id, color: move.piece.color };
    b[move.partnerTo.r][move.partnerTo.c] = { id: move.partnerPiece.id, color: move.partnerPiece.color };
    killJuggHalf(b, board, move.to, move.captured);
    killJuggHalf(b, board, move.partnerTo, move.partnerCaptured);
    if (move.captured) killMirrorTwin(b, move.to, move.captured);
    if (move.partnerCaptured) killMirrorTwin(b, move.partnerTo, move.partnerCaptured);
    return b;
  }
  if (move.kind === "resurrect" && move.resurrectPieceId) {
    // Legacy path (graveyard-based resurrect). Necromancer stays.
    b[move.to.r][move.to.c] = { id: move.resurrectPieceId, color: move.piece.color };
    return b;
  }
  if (move.kind === "necroRaise" && move.resurrectPieceId) {
    // Necromancer stays at `from`. New piece appears on the corpse square.
    // Enemy corpse → undead under the necromancer's control. Friendly → restored.
    const isEnemyCorpse =
      !!move.resurrectOriginalOwner && move.resurrectOriginalOwner !== move.piece.color;
    b[move.to.r][move.to.c] = isEnemyCorpse
      ? { id: move.resurrectPieceId, color: move.piece.color, undead: true, raisedOnce: true }
      : { id: move.resurrectPieceId, color: move.piece.color, raisedOnce: true };
    return b;
  }
  if (move.kind === "juggShift" || move.kind === "juggCharge" || move.kind === "juggExit") {
    if (!move.from) return b;
    const color = move.piece.color;
    const partner = juggHalfAt(board, move.from, color);
    if (!partner) return b;
    // All of a big piece goes, whichever of its squares they run over.
    if (move.juggTrampled?.some((p) => p.part)) {
      const steps = move.kind === "juggCharge" ? Math.abs(move.to.r - move.from.r) + Math.abs(move.to.c - move.from.c) : 1;
      for (let s = 1; s <= steps; s++)
        for (const lane of [move.from, partner])
          for (const q of bodyAt(board, { r: lane.r + ((move.to.r - move.from.r) * s) / steps, c: lane.c + ((move.to.c - move.from.c) * s) / steps })) if (board[q.r]?.[q.c]?.part) b[q.r][q.c] = null;
    }
    // Clear current pair cells.
    b[move.from.r][move.from.c] = null;
    b[partner.r][partner.c] = null;
    if (move.kind === "juggExit") return b;
    const dr = move.to.r - move.from.r;
    const dc = move.to.c - move.from.c;
    // For charges, clear any trampled cells along the path on the partner lane too.
    if (move.kind === "juggCharge") {
      const stepCount = Math.abs(dr) + Math.abs(dc);
      const sDr = dr === 0 ? 0 : Math.sign(dr);
      const sDc = dc === 0 ? 0 : Math.sign(dc);
      const trampledJuggs: { sq: Square; color: Color }[] = [];
      for (let s = 1; s <= stepCount; s++) {
        const fr = move.from.r + s * sDr;
        const fc = move.from.c + s * sDc;
        const pr = partner.r + s * sDr;
        const pc = partner.c + s * sDc;
        for (const cell of [{ r: fr, c: fc }, { r: pr, c: pc }]) {
          const t = b[cell.r][cell.c];
          if (t && t.id === "J" && t.color !== color) trampledJuggs.push({ sq: cell, color: t.color });
        }
        b[fr][fc] = null;
        b[pr][pc] = null;
      }
      // Whatever is left of a trampled Juggernaut goes with it.
      for (const tj of trampledJuggs) {
        const half = juggHalfAt(board, tj.sq, tj.color);
        if (half) b[half.r][half.c] = null;
      }
    }
    b[move.to.r][move.to.c] = { id: "J", color };
    b[partner.r + dr][partner.c + dc] = { id: "J", color };
    return b;
  }
  if (move.from) {
    b[move.from.r][move.from.c] = null;
  }
  let piece: Piece = move.rest !== undefined ? withWaitAt(move.piece, move.ability!, move.rest) : move.piece;
  if (move.cells) {
    standOn(b, board, move, piece);
    clearTaken(b, board, move);
    return b;
  }
  if (move.shapeshiftTo) {
    piece = { id: move.shapeshiftTo, color: move.piece.color, ...shieldOf(move.piece) };
  } else if (move.promotion) {
    piece = { id: move.promotion, color: move.piece.color, ...shieldOf(move.piece) };
  } else if (move.face !== undefined) piece = facingTo(piece, move.face);
  b[move.to.r][move.to.c] = piece;
  if (move.kind === "run" || move.kind === "pair") {
    clearTaken(b, board, move);
    return b;
  }
  if (move.epCapture) b[move.epCapture.r][move.epCapture.c] = null;
  // Side/rear capture of a juggernaut destroys its partner too.
  killJuggHalf(b, board, takenAt(move), move.captured);
  killMirrorTwin(b, takenAt(move), move.captured);
  return b;
}

/** Is `sq` attacked by any piece of `byColor`? Ignores drops & King's Hand (since it can't deliver check to a king relative to royalty — it CAN deliver check actually). */
/**
 * Every square the piece at `from` threatens — i.e. every square it could
 * capture an enemy on if one were standing there. Used by the Board UI to
 * paint "attackable" squares orange (vs blue move-only squares). For a
 * dragon this differs from its move pattern: flights to empty squares are
 * not attacks, but the strike pattern over empty squares still threatens.
 */
export function attackSquaresFrom(state: GameState, from: Square): Square[] {
  return threatsFrom(state, from).map((t) => t.square);
}

function threatsFrom(state: GameState, from: Square, emptyOnly = false): { square: Square; ranged: boolean; melee: boolean }[] {
  const piece = state.board[from.r]?.[from.c];
  if (!piece) return [];
  const victimColor: Color = piece.color === "w" ? "b" : "w";
  const rows = state.board.length;
  const cols = state.board[0]?.length ?? 0;
  const out: { square: Square; ranged: boolean; melee: boolean }[] = [];
  // For the side to move, probe with the full legality filter so we don't
  // paint orange "threat" dots on squares the piece can't actually reach
  // (e.g. a pinned assassin / dragon / archer). For enemy inspection we
  // still show the raw pseudo threat pattern.
  // Halfway through a two-step move, only the piece that is moving may go on.
  const ph = state.pendingHand;
  const useLegal = piece.color === state.turn && (!ph || inBody(state.board, ph, from));
  const body = bodyAt(state.board, from);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (body.some((q) => q.r === r && q.c === c)) continue;
      if (state.board[r][c] === undefined || (emptyOnly && state.board[r][c])) continue;
      const probeBoard = state.board.map((row, ri) =>
        ri === r
          ? row.map((cell, ci) => (ci === c ? ({ id: "P", color: victimColor } as Piece) : cell))
          : row,
      );
      const probeState = { ...state, board: probeBoard } as GameState;
      // Only the few moves that take here need the slow check for the king's safety.
      const at = { r, c }, takes = (m: Move) => !!m.captured && (m.kind === "run" || m.kind === "pair" ? takenBy(m).some((x) => same(x.square, at)) : same(m.kind === "jumpTake" ? takenAt(m) : m.to, at));
      const hits = pseudoMovesFrom(probeState, from).filter((m) => {
        const partnerHit = (m.kind === "shadowLink" || m.kind === "twinLink") &&
          !!m.partnerTo && m.partnerTo.r === r && m.partnerTo.c === c && !!m.partnerCaptured;
        if (!takes(m) && !partnerHit) return false;
        if (m.kind === "portalSwap" || m.kind === "resurrect" || m.kind === "necroRaise") return false;
        if (m.kind === "juggShift" || m.kind === "juggExit") return false;
        return !useLegal || obeysRules(probeState, m);
      });
      if (hits.length) out.push({ square: { r, c }, ranged: hits.some((m) => takes(m) && isRangedMove(m)), melee: hits.some((m) => takes(m) && !isRangedMove(m)) });
    }
  }
  return out;
}

/** Prism cancels attacks only when the attacker would flip color BEFORE reaching
 *  its target, i.e. it crosses an aura square on the way in (and didn't already
 *  start inside the aura). A royal standing inside the aura still dies on capture,
 *  because the king is removed before the end-of-turn prism sweep flips the
 *  attacker. Landing-in-aura alone does not cancel the threat. */
function prismStops(state: GameState, m: Move, aura: Set<string>, to: Square = m.kind === "jumpTake" ? takenAt(m) : m.to): boolean {
  // Royals, prisms, juggernauts, portals, wizards, and necromancers are
  // flip-exempt, so passing through the aura never cancels their attacks.
  const def = state.registry[m.piece.id];
  if (!m.from || !def || m.piece.part || neverTurns(def)) return false;
  if (aura.has(`${m.from.r},${m.from.c}`)) return false;
  // One that jumps over what it takes, or goes on through it, is stopped only by what comes before that.
  const dr = to.r - m.from.r, dc = to.c - m.from.c;
  const aR = Math.abs(dr), aC = Math.abs(dc);
  if (!(aR === 0 || aC === 0 || aR === aC)) return false;
  const steps = Math.max(aR, aC);
  for (let s = 1; s < steps; s++) {
    if (aura.has(`${m.from.r + (s * dr) / steps},${m.from.c + (s * dc) / steps}`)) return true;
  }
  return false;
}
const FLIP_EXEMPT = new Set<string>(["prism", "juggernaut", "portal", "wizard", "necromancer"]);
const neverTurns = (def: PieceDef): boolean => !!def.royal || (!!def.special && FLIP_EXEMPT.has(def.special)) || hasGain(def, "prism");

export function isSquareAttacked(state: GameState, sq: Square, byColor: Color): boolean {
  const board = state.board;
  const aura = prismAuraCells(board, state.registry, byColor);
  const hasAura = aura.size > 0;
  // When scanning enemy threats, ignore our own pendingHand — otherwise enemy
  // hand-pieces (H/G/L) won't generate their 2-square handDouble attacks, and
  // we'd miss threats from 2 squares away (e.g. enemy Regent/Lich King).
  const scanState: GameState = state.pendingHand ? { ...state, pendingHand: null } : state;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[0].length; c++) {
      const p = board[r][c];
      // All squares of a big piece have the same moves.
      if (!p || p.color !== byColor || !isFirst(p)) continue;
      const moves = pseudoMovesFrom(scanState, { r, c });
      for (const m of moves) {
        const partnerHits =
          (m.kind === "shadowLink" || m.kind === "twinLink") &&
          !!m.partnerTo && m.partnerTo.r === sq.r && m.partnerTo.c === sq.c;
        const run = (m.kind === "run" || m.kind === "pair") && [m.to, ...(m.kind === "pair" ? [m.mate!.to] : []), ...(m.cells ?? []), ...takenBy(m).map((x) => x.square)].some((q) => same(q, sq));
        if (m.kind === "jumpTake" ? same(takenAt(m), sq) : m.kind === "run" || m.kind === "pair" ? run : m.cells ? m.cells.some((q) => same(q, sq)) : ((m.to.r === sq.r && m.to.c === sq.c) || partnerHits) && m.kind !== "drop") {
          if (state.registry[p.id]?.special === "dragon" && !m.captured) continue;
          if (m.kind === "portalSwap") continue;
          if (m.kind === "resurrect" || m.kind === "necroRaise") continue;
          if (m.kind === "juggExit") continue;
          if (m.kind === "castle" || m.kind === "juggCastle") continue;
          // A shield where the other half would land stops them both.
          if (m.captured?.shield || m.partnerCaptured?.shield || m.took?.some((x) => x.piece.shield)) continue;
          if (hasAura && !(m.kind === "pair" && same(m.mate!.to, sq)) && prismStops(state, m, aura, run ? sq : undefined)) continue;
          return true;
        }
      }
    }
  }
  return false;
}

export function inCheck(state: GameState, color: Color): boolean {
  // Where kings can be taken, nobody has to look after theirs.
  if (state.rules?.open) return false;
  const royals = findRoyals(state, color);
  if (royals.length === 0) return false;
  const opp: Color = color === "w" ? "b" : "w";
  return royals.some((sq) => isSquareAttacked(state, sq, opp));
}

/** Take one piece off a list of captured ones: one that can come back, if there is one. */
function dropLost(pool: Piece[], id: PieceId, color: Color, onlyFresh = false): boolean {
  const is = (p: Piece) => p.id === id && p.color === color;
  let at = pool.findIndex((p) => is(p) && !p.raisedOnce);
  if (at < 0 && !onlyFresh) at = pool.findIndex(is);
  if (at >= 0) pool.splice(at, 1);
  return at >= 0;
}

/** Whether a piece in this game has a power, so that turns have to be counted. */
const powered = new WeakMap<GameState["registry"], boolean>();
function hasWaiting(state: GameState): boolean {
  let on = powered.get(state.registry);
  if (on === undefined) {
    on = Object.values(state.registry).some((d) => abilitiesOf(d).length > 0 || facesOf(d)?.after);
    powered.set(state.registry, on);
  }
  return on;
}

const BRINGS = new Set<Move["kind"]>(["powerReturn", "powerSummon", "powerTurn", "necroRaise", "bite"]);
/** What a way that rests waits once it's used, with the turn it is used in still to be counted. */
const restAfter = (p: Power, was: number) => { const used = usedOf(p, was); return used < 0 ? used : used + 1; };

/** Changes a piece on every square it stands on. */
function onAll(board: Board, at: Square, change: (p: Piece) => Piece): void {
  for (const { r, c } of bodyAt(board, at)) board[r][c] = change(board[r][c]!);
}

/** Its pieces wait one turn less once a turn of the mover's is over, and a used ability starts
 *  waiting. Mutates `board`, which is the position after the move and before the Prism. */
function countTurn(state: GameState, move: Move, board: Board, over: boolean): void {
  // What comes into play has its own rests to start with, if any. What's left behind has them already.
  for (const { r, c } of BRINGS.has(move.kind) ? [move.to, ...(move.more ?? [])] : []) {
    const p = board[r][c];
    if (p) board[r][c] = freshPiece(p, state.registry[p.id]);
  }
  if (over)
    board.forEach((row, r) =>
      row.forEach((p, c) => {
        // What a taken piece left behind belongs to the other side, so its turns aren't counted here.
        if (p && p.color === state.turn) board[r][c] = turnOlder(p);
      }),
    );
  const on = state.pendingHand ? state.pendingUse ?? -1 : -1;
  if (on >= 0 && move.from && move.kind !== "handPass" && move.kind !== "rotate") {
    const { r, c } = move.kind === "bite" || move.kind === "crack" ? move.from : move.to, p = board[r][c], power = abilitiesOf(state.registry[move.piece.id])[on];
    if (power?.does === "again" && !goesOn(power) && p && p.id === move.piece.id && p.color === move.piece.color) onAll(board, { r, c }, (x) => withWaitAt(x, on, usedOf(power, waitAt(p, on))));
  }
  if (isPowerMove(move) && move.from && move.kind !== "powerBecome") {
    const moved = move.kind === "powerSwap" || move.kind === "powerTeleport" || move.kind === "teamCastle";
    const { r, c } = moved ? move.to : move.from;
    const p = board[r][c], i = move.ability ?? 0;
    // Nothing is left of one that blew up.
    if (!p || p.id !== move.piece.id || p.color !== move.piece.color) return;
    const power = abilitiesOf(state.registry[p.id])[i], used = usedOf(power, waitAt(p, i));
    // Used before the move, it rests from the end of this turn on.
    onAll(board, { r, c }, (x) => withWaitAt(x, i, over || used < 0 ? used : used + 1));
  } else if (move.kind === "drop" || move.promotion || move.shapeshiftTo) {
    const { r, c } = move.kind === "archerShoot" ? move.from! : move.to;
    const p = board[r][c];
    if (p) board[r][c] = freshPiece(p, state.registry[p.id]);
    // The other one of a pair as well, where it became something.
    const { r: y, c: x } = move.kind === "pair" ? move.mate!.to : move.to, q = board[y][x];
    if (q && move.kind === "pair" && q.id === move.promotion) board[y][x] = freshPiece(q, state.registry[q.id]);
  }
}

/** `pendingUse` of a piece that may turn now, with nothing else left to do. Its abilities come before that. */
export const TURN = MAX_ABILITIES;
/** What a player's piece may still do in the same turn, once it has moved, taken or fired: the place
 *  of that ability, -1 when it may go somewhere, or TURN. Nothing when the turn is over. */
function followUp(state: GameState, m: Move, board: Board): number | undefined {
  const use = abilityNext(state, m, board);
  if (use !== undefined || !m.from || !goes(m) || !facesOf(state.registry[m.piece.id])?.after) return use;
  // It has gone where it goes, so now it can turn.
  const p = board[m.to.r]?.[m.to.c];
  if (!p || p.id !== m.piece.id || p.color !== m.piece.color || p.frozen || crossesAura({ ...state, board, history: [...state.history, m] }, m)) return undefined;
  return TURN;
}
function abilityNext(state: GameState, m: Move, board: Board): number | undefined {
  if (!m.from) return undefined;
  const list = abilitiesOf(state.registry[m.piece.id]);
  if (!list.some((p) => p.when)) return undefined;
  // Halfway already, only one that goes on taking may go on.
  const on = state.pendingHand ? state.pendingUse ?? -1 : undefined;
  if (on !== undefined && !(goesOn(list[on]) && m.captured)) return undefined;
  const went = goes(m);
  const at = went ? m.to : m.from;
  const p = board[at.r]?.[at.c];
  if (!p || p.id !== m.piece.id || p.color !== m.piece.color || p.raisedOnce || p.frozen) return undefined;
  // What it just did counts, so a first move it still had is over.
  const next: GameState = { ...state, board, history: [...state.history, m] };
  // What it just took is lost by now, for one that brings pieces back.
  if (list.some((a) => a.does === "return" && a.when)) Object.assign(next, { captured: lostAfter(state, m), corpses: fallenAfter(state, m) });
  if (went && crossesAura(next, m)) return undefined;
  if (on !== undefined) return usesFrom(next, at, on).length ? on : undefined;
  if (m.kind === "powerFire" && list[m.ability ?? 0]?.when === "before")
    return pastArmor(next, pseudoMovesFrom(next, at).filter(goes)).length ? -1 : undefined;
  const took = !!m.captured && (went || m.kind === "archerShoot" || m.kind === "volley" || m.kind === "bite");
  const i = list.findIndex((a, n) => (!a.moveIds || a.moveIds.includes(m.moveId??"")) && (a.when === "take" ? took : a.when === "after" && went) && usesFrom(next, at, n).length > 0);
  return i < 0 ? undefined : i;
}

/** Ordered follow-ups are opt-in, so all old pieces retain their previous turn semantics. */
function actionsAfter(state:GameState,m:Move,board:Board):GameState["pendingActions"] {
  const list=abilitiesOf(state.registry[m.piece.id]);
  let queue=state.pendingActions;
  if(queue){
    const entry=queue.entries[queue.index];
    if(!entry)return undefined;
    const remaining=m.kind==="handPass"?0:queue.remaining-1;
    queue=remaining>0?{...queue,remaining}:{...queue,index:queue.index+1,remaining:queue.entries[queue.index+1]?.count??0};
  }else{
    if(!m.from || !list.some(p=>p.order!==undefined))return undefined;
    const entries=list.flatMap((p,use)=>(p.when === "take" || p.when === "after") && readyAt(m.piece,use) && (!p.moveIds||p.moveIds.includes(m.moveId??"")) && (p.when==="take"?!!m.captured:p.when==="after"?goes(m):false)?[{use,count:p.count??1,must:!!p.must,order:p.order??(use+1)}]:[]).sort((a,b)=>a.order-b.order);
    if(!entries.length)return undefined;
    queue={entries,index:0,remaining:entries[0].count,moveId:m.moveId};
  }
  const at=goes(m)||["powerSwap","powerTeleport","teamCastle"].includes(m.kind??"")?m.to:m.from;
  if(!at||board[at.r]?.[at.c]?.id!==m.piece.id||board[at.r]?.[at.c]?.color!==m.piece.color)return undefined;
  while(queue.index<queue.entries.length){
    const entry=queue.entries[queue.index];
    const next={...state,board,history:[...state.history,m],pendingHand:at,pendingUse:entry.use,pendingActions:queue};
    if(entry.must||usesFrom(next,at,entry.use).length)return queue;
    queue={...queue,index:queue.index+1,remaining:queue.entries[queue.index+1]?.count??0};
  }
  return undefined;
}

/** The first step of a King's Hand, a Regent or a Lich King leaves the turn with the same player. */
function endsTurn(state: GameState, move: Move): boolean {
  // One that went up with what it took has no second step.
  if (move.blown?.some((b) => same(b.square, move.to))) return true;
  const isHand = (move.piece.id === "H" || move.piece.id === "G" || move.piece.id === "L") && (move.kind === "normal" || move.kind === undefined);
  return !isHand || !!state.pendingHand;
}

/** Apply a move to a full GameState (for "would this leave me in check" tests). */
function applyMoveToState(state: GameState, move: Move): GameState {
  const next = afterMove(state, move, false);
  // More moves in this turn, but nothing to do with them: the turn is over after all.
  return next.left !== undefined && next.turn === state.turn && !next.pendingHand && !anyLegalMove({ ...next, history: [...state.history, move] }) ? afterMove(state, move, true) : next;
}

function anyLegalMove(state: GameState): boolean {
  for (let r = 0; r < state.board.length; r++)
    for (let c = 0; c < state.board[0].length; c++) if (state.board[r][c]?.color === state.turn && freeMovesFrom(state, { r, c }).length) return true;
  return safeDrops(state).length > 0;
}

/** What each side has taken once this move is made, less what it brought back. */
function lostAfter(state: GameState, move: Move): GameState["captured"] {
  if (!(move.captured || move.partnerCaptured || move.kind === "resurrect" || move.kind === "necroRaise" || move.kind === "powerReturn" || move.juggTrampled || move.blown)) return state.captured;
  const w = [...state.captured.w];
  const b = [...state.captured.b];
  const targetPool = state.turn === "w" ? w : b;
  // For juggCharge/juggShift, `captured` is also the first entry in juggTrampled — don't double-count.
  if (move.captured && move.kind !== "juggCharge" && move.kind !== "juggShift") {
    for (const { square, piece } of takenBy(move)) {
      targetPool.push(piece);
      if (piece.id === "J") targetPool.push({ id: "J", color: piece.color });
      // Mirrored twins die in pairs (Shadow Knight, Twin Tower).
      if ((piece.id === "E" || piece.id === "V") && mirrorTwinAt(state.board, square, piece)) targetPool.push({ id: piece.id, color: piece.color });
    }
  }
  if (move.partnerCaptured) {
    targetPool.push(move.partnerCaptured);
    if ((move.partnerCaptured.id === "E" || move.partnerCaptured.id === "V") &&
        move.partnerTo && mirrorTwinAt(state.board, move.partnerTo, move.partnerCaptured)) {
      targetPool.push({ id: move.partnerCaptured.id, color: move.partnerCaptured.color });
    }
  }
  if (move.juggTrampled) {
    for (const p of move.juggTrampled) {
      targetPool.push(p);
      if (p.id === "J") targetPool.push({ id: "J", color: p.color });
    }
  }
  if (move.kind === "resurrect" && move.resurrectPieceId) {
    const friendly = state.turn === "w" ? b : w;
    const idx = friendly.findIndex((p) => p.id === move.resurrectPieceId);
    if (idx >= 0) friendly.splice(idx, 1);
  }
  // necroRaise consumes one matching piece from the graveyard (the pool
  // belonging to the opposite color of the victim's original owner).
  if (move.kind === "necroRaise" && move.resurrectPieceId) {
    const owner = move.resurrectOriginalOwner;
    if (owner) {
      const pool = owner === "w" ? b : w; // captor pool
      dropLost(pool, move.resurrectPieceId, owner);
    }
  }
  // What goes in a blast counts for the other side of each piece, its own included.
  for (const { piece } of move.blown ?? []) if (isFirst(piece)) (piece.color === "w" ? b : w).push(piece);
  if (move.kind === "powerReturn") {
    const own = move.resurrectOriginalOwner ?? move.piece.color;
    if (raisesThere(state, move)) dropLost(own === "w" ? b : w, move.resurrectPieceId!, own);
    else if (!dropLost(own === "w" ? b : w, move.resurrectPieceId!, own, true)) dropLost(own === "w" ? w : b, move.resurrectPieceId!, own, true);
  }
  return { w, b };
}
/** Who lies where once this move is made. */
function fallenAfter(state: GameState, move: Move): Corpse[] {
  // Corpse tracking: only pieces ACTUALLY captured by this move become
  // corpses. (Earlier diff-based tracking incorrectly added "corpses" for
  // pieces that merely moved away from a square.)
  const prevCorpses = state.corpses ?? [];
  let nextCorpses = [...prevCorpses];
  // The other half of a pair and the rest of a big piece die with it.
  if (move.captured && move.kind !== "necroRaise")
    for (const { square, piece } of takenBy(move))
      // What a Juggernaut runs over stands somewhere else: see below.
      if (!piece.raisedOnce) for (const q of [square, ...(move.juggTrampled && piece.part ? [] : restOf(state.board, square, piece, state.registry))]) nextCorpses.push({ square: q, pieceId: piece.id, originalOwner: piece.color });
  for (const { square, piece } of move.blown ?? [])
    if (!piece.raisedOnce) nextCorpses.push({ square, pieceId: piece.id, originalOwner: piece.color });
  // Linked-piece partner capture: record corpse at partnerTo.
  if (move.partnerCaptured && move.partnerTo && !move.partnerCaptured.raisedOnce) {
    nextCorpses.push({
      square: move.partnerTo,
      pieceId: move.partnerCaptured.id,
      originalOwner: move.partnerCaptured.color,
    });
    for (const q of restOf(state.board, move.partnerTo, move.partnerCaptured, state.registry)) nextCorpses.push({ square: q, pieceId: move.partnerCaptured.id, originalOwner: move.partnerCaptured.color });
  }
  // Juggernaut trample: record a corpse on each trampled square along the
  // charge lane (both lead and partner rows/cols).
  if (move.juggTrampled && move.juggTrampled.length && move.from && (move.kind === "juggCharge" || move.kind === "juggExit")) {
    const wide = boardIsWide(state.board);
    const partner = findJuggPartner(state.board, move.from, move.piece.color, state.registry);
    const stepDr = wide ? 0 : (move.piece.color === "w" ? 1 : -1);
    const stepDc = wide ? (move.piece.color === "w" ? 1 : -1) : 0;
    const lanes = partner ? [move.from, partner] : [move.from];
    const { rows, cols } = rowsCols(state.board);
    for (const start of lanes) {
      let cur = { r: start.r + stepDr, c: start.c + stepDc };
      while (cur.r >= 0 && cur.r < rows && cur.c >= 0 && cur.c < cols) {
        const pre = state.board[cur.r][cur.c];
        if (pre && pre.color !== move.piece.color && !pre.raisedOnce) {
          nextCorpses.push({ square: { r: cur.r, c: cur.c }, pieceId: pre.id, originalOwner: pre.color });
        }
        // Stop the lane at the lead's destination row/col (juggExit walks off).
        if (move.kind === "juggCharge" && (cur.r === move.to.r && wide === false) || (wide && cur.c === move.to.c)) break;
        cur = { r: cur.r + stepDr, c: cur.c + stepDc };
      }
    }
  }
  // Juggernaut sideways shift: trampled enemies sit on the two destination cells.
  if (move.juggTrampled && move.juggTrampled.length && move.from && move.kind === "juggShift") {
    const wide = boardIsWide(state.board);
    const partner = findJuggPartner(state.board, move.from, move.piece.color, state.registry);
    const dRow = move.to.r - move.from.r;
    const dCol = move.to.c - move.from.c;
    const cells: Square[] = [{ r: move.to.r, c: move.to.c }];
    if (partner) cells.push({ r: partner.r + dRow, c: partner.c + dCol });
    void wide;
    for (const cell of cells) {
      const pre = state.board[cell.r]?.[cell.c];
      if (pre && pre.color !== move.piece.color && !pre.raisedOnce) {
        nextCorpses.push({ square: cell, pieceId: pre.id, originalOwner: pre.color });
      }
    }
  }
  // necroRaise: the target square is no longer a corpse square — clear ALL
  // corpses there so it cannot be raised from again.
  if (raisesThere(state, move)) {
    nextCorpses = nextCorpses.filter(
      (cp) => !(cp.square.r === move.to.r && cp.square.c === move.to.c),
    );
  }
  return nextCorpses;
}

function afterMove(state: GameState, move: Move, lastMove: boolean): GameState {
  const board = applyMoveToBoard(state.board, move);
  const actions=actionsAfter(state,move,board);
  const advanced=!!state.pendingActions||!!actions;
  const use=advanced ? actions?.entries[actions.index]?.use : hasWaiting(state) ? followUp(state, move, board) : undefined;
  const whole = use === undefined && endsTurn(state, move);
  // With more than one move in a turn, a check ends it: nobody takes a king with the second one.
  const goesOnTurn = whole && !lastMove && (state.left ?? 1) > 1 && !inCheck({ ...state, board, enPassant: null, pendingHand: null, history: [...state.history, move] }, otherSide(state.turn));
  const flipTurn = whole && !goesOnTurn;
  if (hasWaiting(state)) countTurn(state, move, board, flipTurn);
  const reserves = {
    w: { ...state.reserves.w },
    b: { ...state.reserves.b },
  };
  if (move.kind === "drop" && move.dropPieceId) {
    reserves[move.piece.color][move.dropPieceId] = Math.max(0, (reserves[move.piece.color][move.dropPieceId] ?? 0) - 1);
  }
  const captured = lostAfter(state, move);
  if (state.rules?.keep)
    for (const p of handTaken(state, move)) reserves[state.turn][p.id] = (reserves[state.turn][p.id] ?? 0) + 1;
  const nextCorpses = fallenAfter(state, move);
  // King's Hand makes two king-steps per turn. The first move keeps the
  // turn with the same player; the second (or a handPass) flips it. End-of-
  // turn effects (prism aura sweep, enPassant clearing) only run when the
  // turn actually flips.
  const rests = use !== undefined && !goes(move) ? move.from! : move.to, stands = board[rests.r]?.[rests.c];
  const nextPendingHand = whole ? null : { ...firstOf(rests, stands?.part) };
  const next: GameState = {
    ...state,
    board,
    reserves,
    captured,
    corpses: nextCorpses,
    enPassant: flipTurn
      ? (move.kind === "double" && move.from
          ? (move.from.r !== move.to.r
              ? { r: (move.from.r + move.to.r) / 2, c: move.from.c }
              : { r: move.from.r, c: (move.from.c + move.to.c) / 2 })
          : null)
      : goesOnTurn ? null : state.enPassant,
    ...(state.left !== undefined ? { left: flipTurn ? movesPer(state.rules, otherSide(state.turn)) : goesOnTurn ? state.left - 1 : state.left } : {}),
    turn: flipTurn ? (state.turn === "w" ? "b" : "w") : state.turn,
    pendingHand: nextPendingHand,
    pendingActions: actions,
    ...(use !== undefined || state.pendingUse !== undefined ? { pendingUse: use } : {}),
  };
  applyPrismFlips(next.board, move, state.registry, flipTurn);
  if (next.checks && flipTurn && inCheck({ ...next, history: [...state.history, move] }, next.turn)) next.checks = { ...next.checks, [state.turn]: next.checks[state.turn] + 1 };
  return next;
}

/** What a move adds to the hand of the player who made it, where taken pieces change sides. */
function handTaken(state: GameState, m: Move): Piece[] {
  const hit = [...takenBy(m), ...(m.partnerCaptured ? [{ square: m.partnerTo!, piece: m.partnerCaptured }] : [])];
  const too = m.kind === "bite" || m.juggTrampled || m.kind === "juggShift" ? [] : hit.flatMap(({ square, piece }) => { const at = lifeTwin(state.board, square, piece, state.registry); return at && !hit.some((x) => same(x.square, at)) ? [piece] : []; });
  return [...hit.map((x) => x.piece), ...too].filter((p): p is Piece => !!p && p.color !== state.turn && canBeHeld(state.registry[p.id]));
}
/** Pieces that can wait in a hand: no kings, nothing that stands still, no half of a pair and no big piece. */
export const canBeHeld = (d: PieceDef | undefined): boolean => counts(d) && !d!.royal && !sizeOf(d) && !["portal", "juggernaut", "shadowKnight", "twinTower"].includes(d!.special ?? "");

/** Whether a move takes something from the other side. */
export const takes = (m: Move): boolean =>
  [m.captured, m.partnerCaptured, ...(m.juggTrampled ?? [])].some((p) => !!p && p.color !== m.piece.color) && m.kind !== "portalSwap";

/** PRISM EFFECTS — flip non-royal pieces that pass through or sit in the
 *  rainbow aura around any Prism. Mutates `board` in place. With a color, only
 *  the squares where a piece of that color changes sides: a player's own Prism
 *  can leave the pieces of its own side alone. */
function prismAuraCells(board: Board, registry: Record<PieceId, PieceDef>, color?: Color): Set<string> {
  const aura = new Set<string>();
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = board[r][c];
      if (!p || registry[p.id]?.special !== "prism") continue;
      if (color && registry[p.id].turnsOnly === "foes" && p.color === color) continue;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          const o = board[nr]?.[nc];
          if (o === undefined) continue;
          if (o && registry[o.id]?.special === "prism") continue;
          aura.add(`${nr},${nc}`);
        }
      }
    }
  }
  return aura;
}

function flipPieceAt(board: Board, r: number, c: number, registry: Record<PieceId, PieceDef>): boolean {
  const p = board[r][c];
  if (!p) return false;
  const d = registry[p.id];
  if (!d) return false;
  // One on several squares would come apart.
  if (p.part || neverTurns(d)) return false;
  const now: Piece = { ...p, color: p.color === "w" ? "b" : "w" };
  board[r][c] = facesOf(d) ? facingTo(now, wayOf(p, d)) : now;
  return true;
}

/** Shots leave the piece where it is, so nothing goes through the light around a Prism. */
const staysPut = (m: Move) => m.kind === "crack" || m.kind === "archerShoot" || m.kind === "dragonAttack" || m.kind === "volley" || m.kind === "bite";

/** Whether a piece that goes somewhere passes the light around a Prism and lands outside it. */
function crossesAura(state: GameState, m: Move): boolean {
  const def = state.registry[m.piece.id];
  if (!m.from || !hasPrism(state) || !def || m.piece.part || neverTurns(def)) return false;
  const aura = prismAuraCells(state.board, state.registry, m.piece.color);
  return !aura.has(`${m.to.r},${m.to.c}`) && prismStops(state, m, aura, m.to);
}

function applyPrismFlips(board: Board, move: Move, registry: Record<PieceId, PieceDef>, endOfTurn: boolean = true): boolean {
  const aura = prismAuraCells(board, registry);
  if (aura.size === 0) return false;
  let changed = false;
  const own = { w: prismAuraCells(board, registry, "w"), b: prismAuraCells(board, registry, "b") };
  const inAura = (r: number, c: number) => own[move.piece.color].has(`${r},${c}`);
  // Pass-through flip on a linear move that crossed the aura and ended
  // outside it. Always applies (even on the King's Hand first step), but
  // a 1-square king leap never has intermediate squares so this is a no-op
  // for KH in practice.
  if (move.from && move.kind !== "drop" && move.kind !== "portalSwap" &&
      move.kind !== "necroRaise" && move.kind !== "resurrect" &&
      move.kind !== "handPass" && !isPowerMove(move) && !staysPut(move) &&
      move.kind !== "juggShift" && move.kind !== "juggCharge" && move.kind !== "juggExit") {
    const dr = move.to.r - move.from.r;
    const dc = move.to.c - move.from.c;
    const aR = Math.abs(dr), aC = Math.abs(dc);
    const linear = aR === 0 || aC === 0 || aR === aC;
    if (linear) {
      const steps = Math.max(aR, aC);
      const sR = steps ? dr / steps : 0;
      const sC = steps ? dc / steps : 0;
      // If the piece STARTED inside the aura, it's already been claimed
      // by the prism on a previous turn — moving out (even through other
      // aura squares) should not re-flip it.
      const startedInAura = inAura(move.from.r, move.from.c);
      let crossed = false;
      for (let s = 1; s < steps; s++) {
        if (inAura(move.from.r + s * sR, move.from.c + s * sC)) { crossed = true; break; }
      }
      if (!startedInAura && crossed && !inAura(move.to.r, move.to.c)) {
        changed = flipPieceAt(board, move.to.r, move.to.c, registry);
      }
    }
  }
  // End-of-turn sweep — only when the turn actually ends.
  if (!endOfTurn) return changed;
  for (const key of aura) {
    const [r, c] = key.split(",").map(Number);
    const p = board[r][c];
    if (p && own[p.color].has(key) && flipPieceAt(board, r, c, registry)) changed = true;
  }
  return changed;
}

/** The pieces a Prism turned to the other side with this move, as they stand on `after`. */
export function turnedBy(state: GameState, move: Move, after: Board): { square: Square; piece: Piece }[] {
  if (!hasPrism(state) && !putsPrism(state, move)) return [];
  const before = applyMoveToBoard(state.board, move);
  return after.flatMap((row, r) =>
    row.flatMap((piece, c) => (piece && before[r][c] && before[r][c]!.color !== piece.color ? [{ square: { r, c }, piece }] : [])),
  );
}

/** What the ability that is waiting asks for. */
const afterLine = (state: GameState) => {
  if (state.pendingUse === TURN) return "It can turn now";
  const { r, c } = state.pendingHand!, p = abilitiesOf(state.registry[state.board[r]?.[c]?.id ?? ""])[state.pendingUse!];
  return p?.does === "again" ? (p.only ? "It can take again" : "It can go again") : p && isAction(p) ? POWERS[p.does].ask.replace(/\.$/, "") : "Tap a square";
};

/** What to do after the first step of a piece that takes two. Null when no one is between steps. */
export function secondStepLine(state: GameState): string | null {
  if (state.pendingActions) { const q=state.pendingActions,e=q.entries[q.index];return `${e?.must?"Required action":"Next action"} ${q.index+1}: ${q.remaining} left${e?.must?"":". Tap the piece to skip"}`; }
  if (!state.pendingHand) return null;
  if (state.pendingUse !== undefined) return state.pendingUse < 0 ? "Now move it, or tap it to stay" : `${afterLine(state)}, or end your turn`;
  if (!mayStay(state)) return "Take a second step";
  return legalMovesFrom(state, state.pendingHand).length > 1 ? "Step again, or tap the piece to stay" : "Tap the piece to stay";
}

/** Whether a piece between its two steps may end the turn where it stands. */
export function mayStay(state: GameState): boolean {
  return !!state.pendingHand && legalMovesFrom(state, state.pendingHand).some((m) => m.kind === "handPass");
}

/** What goes when the piece blows up: itself, then everything beside it but Kings, Prisms and what
 *  has a shield. The other half of a pair goes along, wherever it is. */
function blastFrom(state: GameState, from: Square): { square: Square; piece: Piece }[] {
  const { board, registry } = state;
  const gone = new Map<string, { square: Square; piece: Piece }>();
  const add = (square: Square | null) => {
    const piece = square && board[square.r]?.[square.c];
    if (piece) gone.set(`${square.r},${square.c}`, { square, piece });
  };
  const body = bodyAt(board, from), high = body[body.length - 1];
  for (const q of body) add(q);
  for (let r = body[0].r - 1; r <= high.r + 1; r++)
    for (let c = body[0].c - 1; c <= high.c + 1; c++) {
      const p = board[r]?.[c];
      if (!p || body.some((q) => q.r === r && q.c === c) || p.shield || registry[p.id]?.royal || isFixture(p, registry)) continue;
      const square = { r, c };
      for (const q of [square, ...restOf(board, square, p, registry)]) add(q);
    }
  return [...gone.values()];
}

/** What the piece can do with the abilities that have a button right now. These are moves like any
 *  other, but they threaten nothing: they can't take a king, so they never give check by themselves.
 *  With `only`, just that one of its abilities. */
export function powerMovesFrom(state: GameState, from: Square, only?: number): Move[] {
  const piece = state.board[from.r]?.[from.c];
  if (!piece || piece.color !== state.turn || state.pendingHand) return [];
  return abilitiesOf(state.registry[piece.id]).flatMap((p, i) =>
    (only === undefined || only === i) && isAction(p) && !isSteady(p) && (!p.when || p.when === "before") ? allowed(state, usesFrom(state, from, i)) : []);
}

/** Of what an ability could do, what the rules allow. */
function allowed(state: GameState, moves: Move[]): Move[] {
  const prism = hasPrism(state);
  const safe = new Map<string, boolean>();
  return withTraits(state, moves).filter((m) => {
    // Which piece blocks a line makes no difference, unless a Prism turns it round or it stands there like a wall.
    if (prism || !m.resurrectPieceId || m.kind === "bite") return obeysRules(state, m);
    const comes = state.registry[m.resurrectPieceId], own = comes?.immobile || abilitiesOf(comes).length ? comes!.id : "";
    const k = `${own}${[m.to, ...(m.more ?? [])].map((q) => `${q.r},${q.c}`).join()}`;
    if (!safe.has(k)) safe.set(k, obeysRules(state, m));
    return safe.get(k)!;
  });
}

/** The last piece that fell on each square. Those below it stay where they are. */
function lastFallen(state: GameState): Corpse[] {
  const last = new Map<number, Corpse>();
  for (const x of state.corpses ?? []) last.set(x.square.r * 100 + x.square.c, x);
  return [...last.values()];
}
/** Whether this move brings a piece back where it fell. */
const raisesThere = (state: GameState, m: Move): boolean =>
  m.kind === "necroRaise" || (m.kind === "powerReturn" && !!abilitiesOf(state.registry[m.piece.id])[m.ability ?? 0]?.fell);

/** Everything one ability of a piece could be used for, without looking at the own king's safety. */
function usesFrom(state: GameState, from: Square, i: number): Move[] {
  const { board, registry } = state;
  const piece = board[from.r]?.[from.c];
  if (!piece || (!readyAt(piece, i) && state.pendingActions?.entries[state.pendingActions.index]?.use!==i)) return [];
  const turn = piece.color, def = registry[piece.id], power = abilitiesOf(def)[i];
  if (!power) return [];
  if (power.does === "again")
    return pastArmor(state, pseudoMovesFrom(state, from, power.use).filter(goes)).filter((m) => (m.captured ? !registry[m.captured.id]?.royal && !m.took?.some((x) => registry[x.piece.id]?.royal) && (!power.only || m.captured.color !== turn) : !power.only));
  if (!isAction(power)) return [];
  const { does } = power;
  const { kind, brings, on, self } = POWERS[does];
  const base = { from, piece, captured: null, kind, ability: i, ...((does === "freeze" || does === "shield") && power.turns ? { turns: power.turns } : {}) };
  const stuck = (id: PieceId, at: Square) => stuckAt(state, id, at, turn);
  if (does === "fire") return firesFrom(state, from, power, i);
  if (does === "castle") return castlesWith(state, from, power, i);
  if (does === "throw") return throwsFrom(state, from, power, i);
  if (on === "around") return [{ ...base, to: from, blown: blastFrom(state, from) }];
  const named = powerPieces(def, power);
  if (on === "itself")
    return [...new Set(named)].filter((id) => id !== piece.id && canBeBrought(registry[id]) && !stuck(id, from)).map((id) => ({ ...base, to: from, promotion: id }));
  if (does === "return" && power.fell) {
    const out: Move[] = [], body = bodyAt(board, from);
    for (const { square: to, pieceId: id, originalOwner: owner } of lastFallen(state)) {
      if (board[to.r][to.c] !== null || !reaches(power, body, to.r, to.c) || !bringsFrom(power, turn, owner)) continue;
      if (!canBeBrought(registry[id]) || (named && !named.includes(id)) || stuck(id, to)) continue;
      if (!state.captured[owner === "w" ? "b" : "w"].some((p) => p.id === id && p.color === owner)) continue;
      out.push({ ...base, to: { ...to }, resurrectPieceId: id, ...(owner === turn ? {} : { resurrectOriginalOwner: owner }) });
    }
    return out;
  }
  const other: Color = turn === "w" ? "b" : "w", mine = does === "return" && power.whose !== "foes" ? lostPieces(state, turn).map((p) => p.id) : [];
  const ids = !brings ? [] : [...new Set(does === "return" ? [...mine, ...(power.whose ? lostPieces(state, other).map((p) => p.id) : [])] : named)]
    .filter((id) => canBeBrought(registry[id]) && (!named || named.includes(id)));
  if (brings && !ids.length) return [];
  if (power.each && does === "summon") {
    const beside = besides(board, registry, from, piece), around = aroundPlaces(power.dir)!.flatMap((k) => beside[k]);
    return ids.flatMap((id) => {
      const [to, ...more] = around.filter((sq) => board[sq.r]?.[sq.c] === null && !stuck(id, sq));
      return to ? [{ ...base, to, resurrectPieceId: id, ...(more.length ? { more } : {}), ...(power.gifts ? { gifted: true as const } : {}) }] : [];
    });
  }
  const out: Move[] = [], body = bodyAt(board, from);
  board.forEach((row, r) =>
    row.forEach((there, c) => {
      const here = body.some((q) => q.r === r && q.c === c);
      if (here ? !self : !reaches(power, body, r, c)) return;
      const to = { r, c };
      if (on !== "empty") {
        if (!there) return;
        const king = there.color === turn && swapsKing(power, registry[there.id]);
        if (!king && !worksOn(does, registry[there.id])) return;
        if (does === "swap" && power.whose !== undefined ? power.whose === "foes" && there.color === turn : (there.color === turn) !== (on === "own")) return;
        // Nothing gets through a shield, and nobody is frozen or shielded twice at once.
        if (there.shield && does !== "swap") return;
        if (there.frozen && does === "freeze") return;
        if (named && !king && !named.includes(there.id)) return;
        if (does === "turn" && stuck(there.id, to)) return;
        if (does === "swap" && (stuckAt(state, there.id, from, there.color) || stuck(piece.id, to))) return;
        const m: Move = { ...base, to, captured: does === "take" ? there : null, ...(does === "take" ? {} : { target: there }), ...(does === "turn" && facesOf(registry[there.id]) ? { face: wayOf(there, registry[there.id]) } : {}) };
        out.push(...pastArmor(state, [m]));
        return;
      }
      if (there !== null) return;
      if (!brings) {
        if (!stuck(piece.id, to)) out.push({ ...base, to });
        return;
      }
      for (const id of ids) if (!stuck(id, to)) out.push({ ...base, to, resurrectPieceId: id, ...(power.gifts ? { gifted: true as const } : {}), ...(does === "return" && !mine.includes(id) ? { resurrectOriginalOwner: other } : {}) });
    }),
  );
  // Magic on all of them is one move: to the first of them, with the others in `also`.
  if (power.all && (does === "freeze" || does === "shield") && out.length > 1) return [{ ...out[0], also: out.slice(1).map((m) => ({ square: m.to, piece: m.target! })) }];
  return out;
}

/** The ways a piece can be turned right now, for one that its player turns. Nothing is taken by it, but it
 *  can give check, and it's a move like any other. */
export function rotationsFrom(state: GameState, from: Square): Move[] {
  const piece = state.board[from.r]?.[from.c], faces = piece && facesOf(state.registry[piece.id]);
  if (!piece || !faces || faces.how !== "turn" || piece.frozen || piece.color !== state.turn) return [];
  const ph = state.pendingHand;
  // One that turns after it moves does so in the second half of its turn, whatever else it could do there.
  if (faces.after ? !ph || !inBody(state.board, ph, from) || (state.pendingUse ?? -1) < 0 : !!ph) return [];
  const def = state.registry[piece.id], way = wayOf(piece, def), base = { from, to: { ...from }, piece, captured: null, kind: "rotate" as const };
  const all: Move[] = piece.part
    ? swings(def, from, piece.part, turnsTo(faces, way, sizeOf(def) !== "square"), (r, c) => state.board[r]?.[c] === null, way).map((x) => ({ ...base, face: x.way, cells: cellsOf(x.first, x.shape) }))
    : turnsTo(faces, way).map((face) => ({ ...base, face }));
  return all.filter((m) => obeysRules(state, m));
}

/** Whether the piece on a square may go along in a castle or a throw. */
function teammate(state: GameState, at: Square, color: Color, named: PieceId[] | undefined, whose?: Power["whose"]): Piece | null {
  const p = state.board[at.r]?.[at.c];
  return p && (whose === "both" || (whose === "foes") !== (p.color === color)) && !p.frozen && canTeam(state.registry[p.id]) && (!named || named.includes(p.id)) ? p : null;
}

/** Castling with any piece: it goes a few squares toward another one in a straight line, which lands
 *  on its other side. */
function castlesWith(state: GameState, from: Square, p: Power, i: number): Move[] {
  const { board, registry } = state;
  const piece = board[from.r][from.c]!, color = piece.color, far = p.far ?? 2;
  if (p.first && !untouched(state, from)) return [];
  const foe: Color = color === "w" ? "b" : "w";
  /** Asked as for a King, whatever the piece is. */
  const danger = (sq: Square) => {
    const b = cloneBoard(board);
    b[from.r][from.c] = null;
    b[sq.r][sq.c] = { id: "K", color };
    return isSquareAttacked({ ...state, board: b }, sq, foe);
  };
  const named = powerPieces(registry[piece.id], p);
  const out: Move[] = [];
  let inDanger: boolean | undefined;
  for (const d of STRAIGHT) {
    let k = 1;
    while (board[from.r + k * d.dr]?.[from.c + k * d.dc] === null) k++;
    const at = plus(from, d, k), to = plus(from, d, far), land = plus(from, d, far - 1);
    const mate = teammate(state, at, color, named);
    if (!mate || (p.beside && k > 1) || (p.first && !untouched(state, at))) continue;
    let open = true;
    for (let n = k + 1; n <= far; n++) if (board[from.r + n * d.dr]?.[from.c + n * d.dc] !== null) open = false;
    if (!open || stuckAt(state, piece.id, to, color) || stuckAt(state, mate.id, land, color)) continue;
    if (!p.bold) {
      if (inDanger ??= danger(from)) return [];
      let safe = true;
      for (let n = 1; n <= far && safe; n++) safe = !danger(plus(from, d, n));
      if (!safe) continue;
    }
    out.push({ from, to, piece, captured: null, kind: "teamCastle", ability: i, mate: { from: at, to: land } });
  }
  return out;
}

/** Throwing a piece beside it: on in the same direction, over anything in between, onto an empty square.
 *  Or pulling the first one in a line right beside it. */
function throwsFrom(state: GameState, from: Square, p: Power, i: number): Move[] {
  const { board, registry } = state;
  const piece = board[from.r][from.c]!, named = powerPieces(registry[piece.id], p);
  const out: Move[] = [];
  for (const d of [...STRAIGHT, ...SLANTED]) {
    if (p.pull) {
      let k = 1;
      while (k <= p.far! && board[from.r + k * d.dr]?.[from.c + k * d.dc] === null) k++;
      const at = plus(from, d, k), to = plus(from, d), mate = k > 1 && k <= p.far! ? teammate(state, at, piece.color, named, p.whose) : null;
      if (mate && !stuckAt(state, mate.id, to, mate.color)) out.push({ from, to, piece, captured: null, target: mate, kind: "teamThrow", ability: i, mate: { from: at, to } });
      continue;
    }
    const at = plus(from, d), mate = teammate(state, at, piece.color, named, p.whose);
    if (!mate) continue;
    let edge = false;
    for (let n = 1; n <= (p.far ?? 3); n++) {
      const to = plus(at, d, n);
      // There's no board left to land on, so it hits the edge. Only an enemy is taken that way.
      if (p.crush && !edge && board[to.r]?.[to.c] === undefined) {
        edge = true;
        if (mate.color !== piece.color && worksOn("take", registry[mate.id])) out.push(...pastArmor(state, [{ from, to: at, piece, captured: mate, kind: "powerTake", ability: i }]));
      }
      if (board[to.r]?.[to.c] !== null || stuckAt(state, mate.id, to, mate.color)) continue;
      out.push({ from, to, piece, captured: null, target: mate, kind: "teamThrow", ability: i, mate: { from: at, to } });
    }
  }
  return out;
}

const forced = new WeakMap<GameState, boolean>();
/** Whether the side to move can take something, in a game where it then has to. */
function hasToTake(state: GameState): boolean {
  if (!state.rules?.mustTake || state.pendingHand) return false;
  let on = forced.get(state);
  if (on === undefined) {
    on = state.board.some((row, r) => row.some((p, c) => p?.color === state.turn && freeMovesFrom(state, { r, c }).some(takes)));
    forced.set(state, on);
  }
  return on;
}
export function legalMovesFrom(state: GameState, from: Square): Move[] {
  const all = freeMovesFrom(state, from).filter(m=>completesRequired(state,m));
  return all.length && hasToTake(state) ? all.filter(takes) : all;
}
/** Bounded to three extras. A mandatory sequence must have a legal completion. */
function completesRequired(state:GameState,m:Move,depth=0):boolean {
  if(depth>3)return false;
  if(!state.pendingActions&&!abilitiesOf(state.registry[m.piece.id]).some(p=>p.order!==undefined&&p.must))return true;
  const next=played(state,m),q=next.pendingActions;
  if(!q||!q.entries.slice(q.index).some(e=>e.must))return true;
  if(!next.pendingHand)return false;
  return freeMovesFrom(next,next.pendingHand).some(x=>completesRequired(next,x,depth+1));
}
function freeMovesFrom(state: GameState, from: Square): Move[] {
  if (state.pendingHand && state.pendingUse !== undefined) return secondStepFrom(state, from, state.pendingUse);
  const out = safeMovesFrom(state, from);
  out.push(...powerMovesFrom(state, from), ...rotationsFrom(state, from));
  const ph = state.pendingHand;
  if (out.length === 0 && ph && ph.r === from.r && ph.c === from.c) {
    // A first step is only allowed when the turn can still end well, so this is just for games
    // saved before that rule: let the turn end where the piece stands.
    const p = state.board[from.r]?.[from.c];
    if (p && (p.id === "H" || p.id === "G" || p.id === "L") && p.color === state.turn) {
      out.push({ from, to: from, piece: p, kind: "handPass" });
    }
  }
  return out;
}

/** The second half of a turn of a player's piece: use the ability that is waiting, or go somewhere
 *  after an attack, or leave it at that. */
function secondStepFrom(state: GameState, from: Square, use: number): Move[] {
  const at = state.pendingHand!, piece = state.board[from.r]?.[from.c];
  if (!piece || !inBody(state.board, at, from) || piece.color !== state.turn) return [];
  const out = use < 0
    ? withTraits(state, pastArmor(state, pseudoMovesFrom(state, from).filter(goes))).filter((m) => obeysRules(state, m))
    : allowed(state, usesFrom(state, from, use));
  out.push(...rotationsFrom(state, from));
  if (!state.pendingActions?.entries[state.pendingActions.index]?.must) out.push({ from, to: { ...from }, piece, kind: "handPass" });
  return out;
}

/** On which side of the piece on `at` the one that attacks it from `from` stands, by its place in SIDES. */
function sideAt({ board, registry }: GameState, at: Square, from: Square): number {
  const p = board[at.r]?.[at.c], way = p ? wayOf(p, registry[p.id]) : 0;
  return p?.part || board[from.r]?.[from.c]?.part ? sideBetween(bodyAt(board, at), way, bodyAt(board, from)) : sideOf(way, from.r - at.r, from.c - at.c);
}
/** Knights leap onto their target and treat juggernauts like ordinary capturable pieces. Trebuchets go through armor too. */
const piercesArmor = (state: GameState, piece: Piece): boolean => piece.id === "N" || isTrebuchet(state.registry[piece.id]) || hasGain(state.registry[piece.id], "pierce");
/** Whether the piece on `to` can't be taken from the side that the attack comes from. */
function frontStops(state: GameState, to: Square, from: Square, piece: Piece): boolean {
  const t = state.board[to.r]?.[to.c];
  if (!t || piercesArmor(state, piece)) return false;
  const side = sideAt(state, to, from);
  return (side === 0 && (t.id === "J" || isImmobileBarricade(t, state.registry))) || strengthOf(state, to, "front", side);
}
/** Whether a shield or armor keeps a piece from going on through the one on `at`. */
const haltsRun = (state: GameState, at: Square, from: Square, piece: Piece): boolean =>
  !!state.board[at.r][at.c]!.shield || frontStops(state, at, from, piece) || (hasBreaking(state.registry) && breaksOn(state, at, from, piece));
/** Whether the armor of the piece on `at` stops something that runs into it from that side. */
function stopsFrom(state: GameState, at: Square, dr: number, dc: number): boolean {
  const p = state.board[at.r]?.[at.c];
  if (!p) return false;
  const side = sideOf(wayOf(p, state.registry[p.id]), dr, dc);
  return strengthOf(state, at, "front", side) || breakable(state, at, side);
}
/** The sides from which the piece there can't be taken, by their place in SIDES. */
export const armorOf = (state: GameState, at: Square): number[] => {
  return state.board[at.r]?.[at.c] ? [0, 1, 2, 3].filter((k) => strengthOf(state, at, "front", k) || breakable(state, at, k)) : [];
};
/** The sides where its armor broke, the same way. */
export const crackedOf = ({ board, registry }: GameState, at: Square): number[] => {
  const p = board[at.r]?.[at.c];
  return p?.cracked ? [0, 1, 2, 3].filter((k) => abilitiesOf(registry[p.id]).some((x) => x.breaks && sidesOf(x).includes(SIDES[k]))) : [];
};

/** Juggernauts and barricades can't be taken from the front, except by the few pieces that can. */
function armourStops(state: GameState, m: Move): boolean {
  // Looked at already, from where each of the two comes.
  if (m.kind === "pair") return false;
  // Nothing takes a piece with a shield.
  if (m.captured?.shield || m.partnerCaptured?.shield || m.juggTrampled?.some((p) => p.shield) || m.took?.some((x) => x.piece.shield)) return true;
  // What a Juggernaut runs over was looked at square by square already.
  if (m.captured && m.from && m.kind !== "ep" && !m.juggTrampled) {
    if (frontStops(state, takenAt(m), m.from, m.piece) || m.took?.some((x) => frontStops(state, x.square, m.from!, m.piece))) return true;
    // Beside a tower that keeps shots away.
    if ((m.kind === "archerShoot" || m.kind === "dragonAttack" || m.kind === "powerTake") && strengthOf(state, m.to, "shot", sideAt(state, m.to, m.from))) return true;
  }
  // Juggernaut charges that would trample a front-protected barricade are also blocked.
  if (m.juggTrampled && m.from) {
    for (const tp of m.juggTrampled) {
      if (isImmobileBarricade(tp, state.registry)) {
        const dir = m.piece.color === "w" ? 1 : -1;
        const bDir = tp.color === "w" ? 1 : -1;
        if (m.piece.color !== tp.color && dir === -bDir) {
          return true;
        }
      }
    }
  }
  if (m.juggTrampled && m.juggTrampled.some((p) => p.id === "J") && m.from) {
    const enemyColor = m.juggTrampled.find((p) => p.id === "J")!.color;
    const dir = m.piece.color === "w" ? 1 : -1;
    if (m.piece.color !== enemyColor && dir === (enemyColor === "w" ? 1 : -1)) {
      return true;
    }
    if (m.piece.color !== enemyColor) return true;
  }
  return false;
}

const prismOn = new WeakMap<Board, boolean>();
function hasPrism(state: GameState): boolean {
  let on = prismOn.get(state.board);
  if (on === undefined) {
    on = state.board.some((row) => row.some((p) => !!p && state.registry[p.id]?.special === "prism"));
    prismOn.set(state.board, on);
  }
  return on;
}

/** Whether a Prism is put on the board just now. It changes pieces from that moment on. */
const putsPrism = (state: GameState, m: Move) => m.kind === "drop" && state.registry[m.piece.id]?.special === "prism";

/** Whether the turn would end with the mover's own king in check once the Prism has changed pieces. */
function prismExposes(state: GameState, m: Move): boolean {
  if (!hasPrism(state) && !putsPrism(state, m)) return false;
  const exposed = (over: boolean) => {
    const board = applyMoveToBoard(state.board, m);
    if (hasWaiting(state)) countTurn(state, m, board, over);
    // Nothing changed sides, so the position is the one that was already checked.
    if (!applyPrismFlips(board, m, state.registry, over)) return false;
    return inCheck({ ...state, board, enPassant: null, pendingHand: null, history: [...state.history, m] }, state.turn);
  };
  const at = exposed(true);
  // In the middle of a turn of several moves the Prism doesn't change what stands beside it yet.
  return (state.left ?? 1) < 2 || at === exposed(false) || turnOver(state, m) ? at : !at;
}

/** Whether a turn of more than one move is over with this one. Where it opens a second step, that may be left out. */
function turnOver(state: GameState, m: Move): boolean {
  const next = played(state, m);
  if (next.turn !== state.turn) return true;
  if (!next.pendingHand) return false;
  const at = next.pendingHand;
  return applyMoveToState(next, { from: at, to: at, piece: next.board[at.r][at.c]!, captured: null, kind: "handPass" }).turn !== state.turn;
}

/** The position after a move, with the move on record: some pieces have moves only until they've moved. */
const played = (state: GameState, m: Move): GameState => ({ ...applyMoveToState(state, m), history: [...state.history, m] });

/** A move that would be fine if the Prism didn't then turn a piece against the mover's own king. */
export function prismForbids(state: GameState, from: Square, to: Square): boolean {
  if (!hasPrism(state) || state.board[from.r]?.[from.c]?.color !== state.turn) return false;
  if (state.pendingHand && !inBody(state.board, state.pendingHand, from)) return false;
  return withTraits(state, pastArmor(state, pseudoMovesFrom(state, from))).some((m) => m.to.r === to.r && m.to.c === to.c
    && !inCheck({ ...state, board: applyMoveToBoard(state.board, m) }, state.turn) && !obeysRules(state, m));
}

/** Whether a move the piece can make is also allowed: armour, and the own king's safety. */
function obeysRules(state: GameState, m: Move): boolean {
  if (armourStops(state, m)) return false;
  // What the Prism stops isn't check, so it can't take a king either.
  const royal = (p: Piece | null | undefined) => !!p && !!state.registry[p.id]?.royal;
  // The other one of a pair isn't turned on its way.
  const kings: (Square | undefined)[] = takenBy(m).filter((x) => royal(x.piece) && !(m.kind === "pair" && same(x.square, m.mate!.to))).map((x) => (m.kind === "run" ? x.square : undefined));
  if (royal(m.partnerCaptured)) kings.push(undefined);
  if (kings.length) {
    const aura = prismAuraCells(state.board, state.registry, m.piece.color);
    if (kings.some((at) => prismStops(state, m, aura, at))) return false;
  }
  // First-of-two King's Hand move: the king only has to be safe once the
  // turn is over, so this step may leave it in check as long as staying here
  // or some second step puts that right.
  // Royal hand-pieces (Regent/Lich King) must satisfy king-safety on BOTH
  // steps — they can never move into or pass through check.
  const prism = hasPrism(state) || putsPrism(state, m);
  const twoSteps = m.piece.id === "H" || m.piece.id === "G" || m.piece.id === "L";
  const isFirstStep = !state.pendingHand && twoSteps && m.kind !== "handDouble" && !endsTurn(state, m);
  const crowned = !!state.registry[m.piece.id]?.royal;
  if (isFirstStep && !crowned) {
    const halfway = played(state, m);
    return (!prism && !inCheck(halfway, state.turn)) || safeMovesFrom(halfway, m.to).length > 0;
  }
  const preFlipBoard = applyMoveToBoard(state.board, m);
  // An enemy that changed places isn't on the square it started on any more, and neither is one left behind.
  const history = m.leaves || (m.kind === "powerSwap" || m.kind === "teamThrow") && m.target?.color !== state.turn ? [...state.history, m] : state.history;
  if (inCheck({ ...state, board: preFlipBoard, history }, state.turn)) return false;
  // The Prism changes pieces as the turn ends, and one of them may then attack the own king.
  if (prism && (isFirstStep
    ? !safeMovesFrom(played(state, m), m.to).length
    : prismExposes(state, m))) return false;
  // Royal hand-pieces (Regent/Lich King) using the 2-square combo must
  // also not pass through an attacked intermediate square (classic
  // can't-move-through-check rule).
  if (m.kind === "handDouble" && m.from && crowned) {
    const midR = (m.from.r + m.to.r) >> 1;
    const midC = (m.from.c + m.to.c) >> 1;
    // Simulate royal at the intermediate square (origin emptied).
    const midBoard = cloneBoard(state.board);
    midBoard[m.from.r][m.from.c] = null;
    midBoard[midR][midC] = m.piece;
    if (inCheck({ ...state, board: midBoard }, state.turn)) return false;
  }
  return true;
}

function safeMovesFrom(state: GameState, from: Square): Move[] {
  const p = state.board[from.r][from.c];
  if (!p || p.color !== state.turn) return [];
  // King's Hand mid-turn lock: only the KH that just moved may move, and
  // only with another single king-step.
  if (state.pendingHand) {
    if (from.r !== state.pendingHand.r || from.c !== state.pendingHand.c) return [];
    if (p.id !== "H" && p.id !== "G" && p.id !== "L") return [];
  }
  const filtered = withTraits(state, pastArmor(state, pseudoMovesFrom(state, from))).filter((m) => obeysRules(state, m));

  // King's Hand 2nd step is OPTIONAL: always offer a "stay put" pass move
  // so the player (and AI) can end the turn here without making another
  // king-step. Not while the own king is in check: a turn can't end that way.
  if (state.pendingHand && (p.id === "H" || p.id === "G" || p.id === "L")) {
    const stay: Move = { from, to: { r: from.r, c: from.c }, piece: p, kind: "handPass" };
    if (!inCheck(state, state.turn) && !prismExposes(state, stay)) filtered.push(stay);
  }
  return filtered;
}

/** A custom piece's movement the way the piece faces: "up" in the piece builder is ahead of it. */
const turnedToFace = (spec: MovementSpec, def: PieceDef, piece: Piece): MovementSpec => (def.facesForward ? specFacing(spec, wayOf(piece, def)) : spec);

const rangedMoveKinds = new Set<Move["kind"]>(["archerShoot", "dragonAttack", "volley", "powerFire"]);
const attackOnlyMoveKinds = new Set<Move["kind"]>([
  "crack",
  "archerShoot",
  "dragonAttack",
  "volley",
  "bite",
  "portalSwap",
  "resurrect",
  "necroRaise",
  "juggExit",
  "castle",
  "juggCastle",
]);

function isRangedMove(move: Move): boolean {
  return rangedMoveKinds.has(move.kind);
}

function canRelocateTo(move: Move): boolean {
  return !attackOnlyMoveKinds.has(move.kind);
}

/** Rich target data for UI markers: blue movement-only, orange melee attack,
 * orange where a king may castle to (two squares over, or three past a Juggernaut),
 * red melee capture, pink target for a shot, red target with an enemy to hit,
 * purple ring round a piece a Portal can trade places with, and where a
 * Necromancer can bring a piece back. */
export function moveTargetsFrom(state: GameState, from: Square, legal = true): MoveTarget[] {
  const piece = state.board[from.r]?.[from.c];
  if (!piece) return [];
  const onPendingHand = !!state.pendingHand && inBody(state.board, state.pendingHand, from);
  const useLegal = legal && piece.color === state.turn && (!state.pendingHand || onPendingHand);
  const moves = useLegal
    ? legalMovesFrom(state, from).filter((m) => !isPowerMove(m) && m.kind !== "rotate")
    : pastArmor(state, pseudoMovesFrom(state, from));
  const targets = new Map<string, MoveTarget>();
  const rank: Record<MoveTarget["kind"], number> = {
    move: 0,
    castle: 1,
    attack: 1,
    ranged: 2,
    capture: 3,
    rangedCapture: 4,
    swap: 5,
    raise: 5,
  };
  const put = (square: Square, kind: MoveTarget["kind"], melee = false) => {
    const key = `${square.r},${square.c}`;
    const prev = targets.get(key);
    if (prev && rank[kind] <= rank[prev.kind]) return;
    targets.set(key, kind === "ranged" && prev?.kind === "move" ? { square, kind, walks: melee ? "attack" : "move" } : { square, kind });
  };

  for (const m of moves) {
    if (m.kind === "drop") continue;
    const ranged = isRangedMove(m);
    const captured = !!m.captured;
    // It hits armor from where it stands, like a shot.
    if (m.cracks?.length) for (const x of m.cracks) put(x.square, "rangedCapture");
    else if (ranged) put(m.to, captured ? "rangedCapture" : "ranged");
    else if (m.kind === "pair" && !same(takenAt(m), m.to)) put(m.to, "move");
    else if (captured) put(m.to, "capture");
    else if (m.kind === "castle" || m.kind === "juggCastle") put(m.to, "castle");
    else if (canRelocateTo(m)) put(m.to, "move");
    // The other half of a linked pair takes at the same time.
    if (m.partnerTo && m.partnerCaptured) put(m.partnerTo, "capture");
    if (m.kind === "pair" && takenBy(m).some((x) => same(x.square, m.mate!.to))) put(m.mate!.to, "capture");
    if (m.kind === "portalSwap") put(m.to, "swap");
    if (m.kind === "necroRaise") put(m.to, "raise");
  }

  // Empty squares it could take on. Where a piece stands, the moves above have the answer.
  for (const t of threatsFrom(state, from, true)) put(t.square, t.ranged ? "ranged" : "attack", t.melee);

  return [...targets.values()];
}

/** The square to mark, and to tap, for a move of a big piece: where its foremost square lands, so it's never
 *  under the piece itself. Straight ahead or to the side, it's in line with the square that's in hand. */
export function markFor(state: GameState, from: Square, to: Square): Square {
  const piece = state.board[from.r]?.[from.c];
  // The end of a train that goes first is what `to` already says.
  if (!piece?.part || isTrain(state.registry[piece.id])) return to;
  const body = bodyAt(state.board, from), first = body[0], last = body[body.length - 1];
  const out = (d: number, at: number, low: number, high: number) => (d > 0 ? high - at : d < 0 ? low - at : 0);
  return { r: to.r + out(to.r - from.r, from.r, first.r, last.r), c: to.c + out(to.c - from.c, from.c, first.c, last.c) };
}

/** What to mark for the piece on a square: its targets, and for a big one the moves where `markFor` has them.
 *  `of` gives the targets of one square. */
export function marksFrom(state: GameState, from: Square, of: (sq: Square) => MoveTarget[] = (sq) => moveTargetsFrom(state, sq)): MoveTarget[] {
  const piece = state.board[from.r]?.[from.c], own = of(from);
  if (!piece?.part || isTrain(state.registry[piece.id])) return own;
  const isShot = (t: MoveTarget) => t.kind === "ranged" || t.kind === "rangedCapture", out = new Map<string, MoveTarget>();
  const key = (sq: Square) => `${sq.r},${sq.c}`;
  for (const t of own) if (isShot(t)) out.set(key(t.square), { square: t.square, kind: t.kind });
  for (const q of bodyAt(state.board, from))
    for (const t of of(q)) {
      // Only what this square is the foremost one for, or in line with the one in hand.
      if (!same(markFor(state, q, t.square), t.square) || (t.square.r === q.r && q.r !== from.r) || (t.square.c === q.c && q.c !== from.c)) continue;
      const shot = out.get(key(t.square));
      if (shot) { if (t.walks) shot.walks = t.walks; continue; }
      // What it takes there can stand under another of its squares, and has a ring of its own.
      if (!isShot(t)) out.set(key(t.square), t.kind === "capture" && !state.board[t.square.r]?.[t.square.c] ? { ...t, kind: "attack" } : t);
    }
  return [...out.values()];
}

export function allLegalMoves(state: GameState): Move[] {
  const out: Move[] = [];
  // A pair can be turned round either of its halves.
  if (state.pendingHand) return bodyAt(state.board, state.pendingHand).flatMap((q) => legalMovesFrom(state, q));
  for (let r = 0; r < state.board.length; r++) {
    for (let c = 0; c < state.board[0].length; c++) {
      const p = state.board[r][c];
      if (!p || p.color !== state.turn) continue;
      out.push(...legalMovesFrom(state, { r, c }));
    }
  }
  if (!hasToTake(state)) out.push(...safeDrops(state));
  return out;
}
const safeDrops = (state: GameState): Move[] =>
  dropMoves(state, state.turn).filter((m) => !inCheck({ ...state, board: applyMoveToBoard(state.board, m) }, state.turn) && !prismExposes(state, m));

export { applyMoveToState };
