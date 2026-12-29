import { WAYS, aheadBy, facesOf, wayBy } from "./facing";
import type { Board, MovementSpec, Offset, Piece, PieceDef, SlideDir, Square } from "./types";

/**
 * Pieces that stand on more than one square.
 *
 * A player's piece can be two squares side by side, two in a line, or four in a square
 * (`PieceDef.size`). Each square it covers holds the whole piece, and `Piece.part` says which square of the
 * piece that is. So whoever looks at a square finds the others from there, without asking what kind it is.
 *
 * The rules (moves.ts) and the computer opponent (ai/core.ts) both read this file, so that they agree on
 * where such a piece can go, on what is beside it and on which of its sides something is.
 *
 * What holds for all of them:
 *  - Every square it would stand on has to be there, and be free, its own, or hold an enemy that it takes.
 *    Going far, it stops at the first enemy it touches. It takes everything it lands on.
 *  - Taking any square of it takes all of it, and it counts once.
 *  - Its attacks go from each of its squares, but never through itself.
 *  - It's never a king. Nothing freezes, shields, turns, throws, carries, swaps or brings back one, nothing
 *    turns into one, and a Prism leaves it alone. All that goes for our Juggernaut too, which has rules of
 *    its own in moves.ts.
 *  - Two in a line that face the way they last moved follow each other like a train: the end that goes
 *    first takes the new square, and the other one the square right behind it.
 */
export type Size = "wide" | "long" | "square";
export const SIZES: Size[] = ["wide", "long", "square"];
export const SIZE_WORDS: Record<Size, string> = { wide: "two squares side by side", long: "two squares in a line", square: "four squares" };

/** Nothing for one square, and a king always stands on one. */
export const sizeOf = (def: PieceDef | undefined): Size | undefined =>
  def?.size && def.facesForward && !def.special && !def.royal && SIZES.includes(def.size) ? def.size : undefined;
/** How many squares a piece of this kind covers. */
export const squaresOf = (def: PieceDef | undefined): number => ({ wide: 2, long: 2, square: 4, "": 1 })[sizeOf(def) ?? ""];
/** Follows like a train. */
export const isTrain = (def: PieceDef | undefined): boolean => sizeOf(def) === "long" && facesOf(def)?.how === "moved";

// ── The squares it covers. A shape is 1 for two squares in a row, 2 for one above the other and 3 for four.
// `Piece.part` is four times the shape, plus the place of that square: along the rows, lowest first.
const ROWS = [1, 1, 2, 2], COLS = [1, 2, 1, 2];
/** The shape it has on the board while it faces that way. */
export const shapeOf = (size: Size, way: number): number => (size === "square" ? 3 : (size === "wide") === !(way & 2) ? 1 : 2);
export const tall = (shape: number): number => ROWS[shape];
export const broad = (shape: number): number => COLS[shape];
/** All squares of a body whose first one is there. */
export function cellsOf(first: Square, shape: number): Square[] {
  const out: Square[] = [];
  for (let r = 0; r < ROWS[shape]; r++) for (let c = 0; c < COLS[shape]; c++) out.push({ r: first.r + r, c: first.c + c });
  return out;
}
/** The first square of the body that a piece on this square is a part of. */
export function firstOf(sq: Square, part: number | undefined): Square {
  if (!part) return sq;
  const shape = part >> 2, i = part & 3;
  return { r: sq.r - Math.floor(i / COLS[shape]), c: sq.c - (i % COLS[shape]) };
}
/** Every square of the piece that stands there. Just that one for a piece on one square. */
export function bodyAt(board: Board, sq: Square): Square[] {
  const part = board[sq.r]?.[sq.c]?.part;
  return part ? cellsOf(firstOf(sq, part), part >> 2) : [sq];
}
/** The part of a piece that counts for the whole, so that nothing counts it twice. */
export const isFirst = (piece: Pick<Piece, "part">): boolean => !piece.part || (piece.part & 3) === 0;
/** Of pieces listed with their squares, each one once. */
export function eachOnce<T extends { square: Square; piece: Piece }>(all: T[]): T[] {
  const seen = new Set<string>();
  return all.filter(({ square, piece }) => { const q = firstOf(square, piece.part), k = `${q.r},${q.c}`; return !seen.has(k) && !!seen.add(k); });
}
export const inBody = (board: Board, at: Square, sq: Square): boolean => bodyAt(board, at).some((q) => q.r === sq.r && q.c === sq.c);

/** Whether a square of a body is one of those farthest out that way. */
export function atEdge(board: Board, sq: Square, way: number): boolean {
  return bodyAt(board, sq).every((q) => aheadBy(way, q.r - sq.r, q.c - sq.c) <= 0);
}

/** Tells the squares of big pieces apart on a board that is only filled with kinds of pieces, as a game starts.
 *  They stand whole and face the other side there, so from the first row on, the first square that belongs
 *  to nobody yet is the first one of its piece. One that isn't whole is left out. */
export function joinBodies(board: Board, registry: Record<string, PieceDef>): void {
  for (let r = 0; r < board.length; r++)
    for (let c = 0; c < board[r].length; c++) {
      const p = board[r][c], size = p && !p.part ? sizeOf(registry[p.id]) : undefined;
      if (!p || !size) continue;
      const shape = shapeOf(size, 0), cells = cellsOf({ r, c }, shape);
      const whole = cells.every((q) => { const t = board[q.r]?.[q.c]; return t && !t.part && t.id === p.id && t.color === p.color; });
      cells.forEach((q, i) => {
        if (whole) board[q.r][q.c] = { ...board[q.r][q.c]!, part: shape * 4 + i };
        else if (!i) board[r][c] = null;
      });
    }
}

/** Which square of its piece each placement is, by "r,c", for the big ones that stand whole on this design. */
export function partsOf(d: { rows: number; cols: number; placements?: { r: number; c: number; pieceId: string; color: "w" | "b" }[] }, registry: Record<string, PieceDef>): Map<string, number> {
  const out = new Map<string, number>(), big = (d.placements ?? []).filter((p) => sizeOf(registry[p.pieceId]) && p.r >= 0 && p.c >= 0 && p.r < d.rows && p.c < d.cols);
  if (!big.length) return out;
  const board: Board = Array.from({ length: d.rows }, () => Array(d.cols).fill(null));
  for (const p of big) board[p.r][p.c] = { id: p.pieceId, color: p.color };
  joinBodies(board, registry);
  board.forEach((row, r) => row.forEach((p, c) => { if (p?.part) out.set(`${r},${c}`, p.part); }));
  return out;
}

/** The squares beside a body, by their place as the piece sees them: left, right, behind, ahead, then the
 *  corners, as in `aroundWay`. More than one square can be ahead of a big piece. */
export function ringOf(first: Square, shape: number, way: number): Square[][] {
  const out: Square[][] = [[], [], [], [], [], [], [], []];
  const h = ROWS[shape], w = COLS[shape], mine = cellsOf(first, shape);
  for (let r = first.r - 1; r <= first.r + h; r++)
    for (let c = first.c - 1; c <= first.c + w; c++) {
      if (r >= first.r && r < first.r + h && c >= first.c && c < first.c + w) continue;
      const a = beyond(mine, { r, c }, way), b = beyond(mine, { r, c }, (way + 2) % 8);
      out[a > 0 ? (b < 0 ? 6 : b > 0 ? 7 : 3) : a < 0 ? (b < 0 ? 4 : b > 0 ? 5 : 2) : b < 0 ? 0 : 1].push({ r, c });
    }
  return out;
}
/** 1 past all of the body that way, -1 past all of it the other way, 0 beside it. */
function beyond(body: Square[], q: Square, way: number): number {
  let ahead = true, behind = true;
  for (const s of body) {
    const by = aheadBy(way, q.r - s.r, q.c - s.c);
    if (by <= 0) ahead = false;
    if (by >= 0) behind = false;
  }
  return ahead ? 1 : behind ? -1 : 0;
}
/** On which side of a piece that covers these squares and faces that way another one is, by its place in
 *  SIDES: ahead of all of it is its front, behind all of it its back, and the rest its right or its left. */
export function sideBetween(body: Square[], way: number, other: Square[]): number {
  let ahead = true, behind = true, right = 0;
  for (const s of body)
    for (const q of other) {
      const dr = q.r - s.r, dc = q.c - s.c, by = aheadBy(way, dr, dc);
      if (by <= 0) ahead = false;
      if (by >= 0) behind = false;
      right += aheadBy((way + 2) % 8, dr, dc);
    }
  return ahead ? 0 : behind ? 2 : right > 0 ? 1 : 3;
}

// ── Going somewhere.
/** What a big piece meets on a square: nothing, an enemy, a gate of its own side, or something that stops it.
 *  OFF is a square that isn't there. */
export const FREE = 0, FOE = 1, GATE = 2, STOP = 3, OFF = 4;
/** One of the ways it goes, already turned to face the way it faces. */
export interface Going { spec: MovementSpec; move: boolean; capture: boolean }

/** What one that takes every enemy in its way has to know about an enemy on a square. */
export interface Meets {
  /** The same number for every square of the same piece, and for the two halves of a pair. */
  who: (r: number, c: number) => number;
  /** Whether a shield or armor stops it there. */
  stops: (r: number, c: number) => boolean;
}
const PLAIN: Meets = { who: (r, c) => r * 256 + c, stops: () => false };

/** Every place a big piece can go: the first square of the body there, the way it faces then, and whether it
 *  takes anything. The same place can come up more than once. `ran` says that it takes something it went
 *  through and doesn't stand on: `ranOver` has the squares. */
export function goBig(
  ways: Going[], def: PieceDef, first: Square, shape: number, way: number,
  look: (r: number, c: number) => number, go: (r: number, c: number, way: number, takes: boolean, ran: boolean) => void, meets: Meets = PLAIN,
): void {
  const train = isTrain(def), turns = !train && facesOf(def)?.how === "moved";
  const h = ROWS[shape], w = COLS[shape];
  const own = (r: number, c: number) => r >= first.r && r < first.r + h && c >= first.c && c < first.c + w;
  const at = (r: number, c: number) => (own(r, c) ? FREE : look(r, c));
  /** What all of it would meet once it stands so far on. */
  const block = (dr: number, dc: number): number => {
    let worst = FREE;
    for (let i = 0; i < h; i++)
      for (let j = 0; j < w; j++) {
        const x = at(first.r + i + dr, first.c + j + dc);
        if (x >= STOP) return STOP;
        // A gate it can't stand on, with somebody to take beside it.
        if (x !== FREE && worst !== FREE && x !== worst) return STOP;
        if (x !== FREE) worst = x;
      }
    return worst;
  };
  /** On through every enemy: `enters` are the squares it comes onto with each step, and `stands` all of its own. */
  const run = (g: Going, d: SlideDir, enters: (k: number) => Square[], stands: (k: number) => Square[], land: (k: number, takes: boolean, ran: boolean) => void) => {
    const took = new Set<number>(), max = d.max && d.max > 0 ? d.max : 256;
    for (let k = 1; k <= max; k++) {
      const met = new Set<number>(), on = stands(k);
      let stopped = false;
      for (const { r, c } of enters(k)) {
        const x = at(r, c);
        if (x >= STOP) return;
        if (x !== FOE || took.has(meets.who(r, c))) continue;
        met.add(meets.who(r, c));
        if (meets.stops(r, c)) stopped = true;
      }
      // Armor keeps it from going on. It can still run into that first, as any other move does.
      if ((met.size && !g.capture) || (stopped && took.size)) return;
      for (const id of met) took.add(id);
      const here = new Set(on.filter((q) => at(q.r, q.c) === FOE).map((q) => meets.who(q.r, q.c)));
      if ((!d.exact || k === max) && !on.some((q) => at(q.r, q.c) === GATE) && (took.size ? g.capture : g.move)) land(k, took.size > 0, [...took].some((id) => !here.has(id)));
      if (stopped) return;
    }
  };
  if (train) {
    const step = shape === 1 ? { dr: 0, dc: 1 } : { dr: 1, dc: 0 };
    const last = { r: first.r + step.dr, c: first.c + step.dc }, up = aheadBy(way, step.dr, step.dc) > 0;
    const front = up ? last : first, back = up ? first : last;
    /** Its leading end on one square and the other one right behind it. */
    const land = (l: Square, t: Square, g: Going) => {
      const a = at(l.r, l.c), b = at(t.r, t.c), takes = a === FOE || b === FOE;
      if (a > FOE || b > FOE || !(takes ? g.capture : g.move)) return;
      go(Math.min(l.r, t.r), Math.min(l.c, t.c), wayBy(l.r - t.r, l.c - t.c), takes, false);
    };
    for (const g of ways) {
      for (const o of g.spec.leaps ?? []) {
        const straight = !o.dr !== !o.dc, n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
        if (o.via) {
          // Round corners as well, a square at a time.
          const path = [...o.via, o];
          let was: Offset = { dr: 0, dc: 0 };
          if (path.some((q) => { const d = Math.abs(q.dr - was.dr) + Math.abs(q.dc - was.dc); was = q; return d !== 1; })) continue;
          const lead = aheadBy(way, path[0].dr, path[0].dc) < 0 ? back : front;
          const on = (q: Offset): Square => ({ r: lead.r + q.dr, c: lead.c + q.dc });
          if (o.via.some((q) => { const x = at(on(q).r, on(q).c); return x !== FREE && x !== GATE; })) continue;
          const end = on(o), tail = o.via.length ? on(o.via[o.via.length - 1]) : lead;
          if (!(end.r === tail.r && end.c === tail.c)) land(end, tail, g);
          continue;
        }
        if (!straight) continue;
        const d = { dr: Math.sign(o.dr), dc: Math.sign(o.dc) }, lead = aheadBy(way, d.dr, d.dc) < 0 ? back : front;
        const on = (k: number): Square => ({ r: lead.r + k * d.dr, c: lead.c + k * d.dc });
        if (o.over) {
          let any = false;
          for (let k = 1; k < n; k++) { const x = at(on(k).r, on(k).c); if (x > FREE && x < OFF) any = true; }
          if (!any) continue;
        }
        land(on(n), on(n - 1), g);
      }
      for (const d of g.spec.slides ?? []) {
        if (!d.dr === !d.dc) continue;
        const lead = aheadBy(way, d.dr, d.dc) < 0 ? back : front, max = d.max && d.max > 0 ? d.max : 256;
        if (d.hop === "run") {
          const on = (k: number): Square => ({ r: lead.r + k * d.dr, c: lead.c + k * d.dc });
          run(g, d, (k) => [on(k)], (k) => [on(k), on(k - 1)], (k, takes, ran) => {
            const l = on(k), t = on(k - 1);
            go(Math.min(l.r, t.r), Math.min(l.c, t.c), wayBy(d.dr, d.dc), takes, ran);
          });
        }
        if (d.hop) continue;
        for (let k = 1; k <= max; k++) {
          const l = { r: lead.r + k * d.dr, c: lead.c + k * d.dc }, x = at(l.r, l.c);
          if (x >= STOP) break;
          if (x !== GATE && (!d.exact || k === max)) land(l, { r: l.r - d.dr, c: l.c - d.dc }, g);
          if (x === FOE) break;
        }
      }
    }
    return;
  }
  const land = (dr: number, dc: number, x: number, g: Going) => {
    if (x > FOE || !(x === FOE ? g.capture : g.move) || (!dr && !dc)) return;
    go(first.r + dr, first.c + dc, turns ? wayBy(dr, dc) : way, x === FOE, false);
  };
  for (const g of ways) {
    for (const o of g.spec.leaps ?? []) {
      if (o.over) {
        const n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
        let any = false;
        for (let k = 1; k < n; k++)
          for (const s of cellsOf(first, shape)) { const x = at(s.r + (o.dr * k) / n, s.c + (o.dc * k) / n); if (x > FREE && x < OFF) any = true; }
        if (!any) continue;
      }
      if (o.via?.some((q) => { const x = block(q.dr, q.dc); return x !== FREE && x !== GATE; })) continue;
      land(o.dr, o.dc, block(o.dr, o.dc), g);
    }
    for (const d of g.spec.slides ?? []) {
      if (d.hop === "run") {
        const on = (k: number) => cellsOf({ r: first.r + k * d.dr, c: first.c + k * d.dc }, shape);
        run(g, d, on, on, (k, takes, ran) => go(first.r + k * d.dr, first.c + k * d.dc, turns ? wayBy(d.dr, d.dc) : way, takes, ran));
      }
      // Over the first piece in its way: not for one that's more than a square wide.
      if (d.hop) continue;
      const max = d.max && d.max > 0 ? d.max : 256;
      for (let k = 1; k <= max; k++) {
        const x = block(k * d.dr, k * d.dc);
        if (x >= STOP) break;
        if (!d.exact || k === max) land(k * d.dr, k * d.dc, x, g);
        if (x === FOE) break;
      }
    }
  }
}

/** The squares that a big piece comes onto when it runs from one place to another in a straight line, in that
 *  order. Some of them can come up more than once. */
export function ranOver(def: PieceDef, first: Square, shape: number, way: number, to: Square, toWay: number): Square[] {
  const by = wentBy(isTrain(def), first, shape, way, to, shapeOf(sizeOf(def)!, toWay), toWay);
  const n = Math.max(Math.abs(by.dr), Math.abs(by.dc)), d = { dr: by.dr / n, dc: by.dc / n };
  const from = isTrain(def) ? [frontOf(first, shape, toWay === (way + 4) % 8 ? toWay : way)] : cellsOf(first, shape);
  return Array.from({ length: n }, (_, i) => from.map((q) => ({ r: q.r + d.dr * (i + 1), c: q.c + d.dc * (i + 1) }))).flat();
}

/** How far it went: for a train the end that led, and for any other all of it. */
export function wentBy(train: boolean, first: Square, shape: number, way: number, to: Square, toShape: number, toWay: number): Offset {
  if (!train) return { dr: to.r - first.r, dc: to.c - first.c };
  const led = frontOf(first, shape, toWay === (way + 4) % 8 ? toWay : way), now = frontOf(to, toShape, toWay);
  return { dr: now.r - led.r, dc: now.c - led.c };
}
/** The square at the end of a pair that is that way. */
export function frontOf(first: Square, shape: number, way: number): Square {
  const last = { r: first.r + ROWS[shape] - 1, c: first.c + COLS[shape] - 1 };
  return aheadBy(way, last.r - first.r, last.c - first.c) > 0 ? last : first;
}

/** Where it can be turned to: the first square of its body then, its shape and the way it faces. Two squares
 *  swing a quarter round the one on `sq`, where there's room for the other, or turn right round where they
 *  are. Four turn on the spot. */
export function swings(def: PieceDef, sq: Square, part: number, ways: number[], free: (r: number, c: number) => boolean, way: number): { first: Square; shape: number; way: number }[] {
  const size = sizeOf(def)!, shape = part >> 2, first = firstOf(sq, part);
  return ways.flatMap((to) => {
    const next = shapeOf(size, to);
    if (next === shape) return [{ first, shape, way: to }];
    // The other half goes round by as much as the way it faces.
    const other = { dr: 2 * first.r + ROWS[shape] - 1 - 2 * sq.r, dc: 2 * first.c + COLS[shape] - 1 - 2 * sq.c };
    const was = WAYS.findIndex((o) => o.dr === other.dr && o.dc === other.dc), o = WAYS[(was + to - way + 8) % 8], q = { r: sq.r + o.dr, c: sq.c + o.dc };
    return free(q.r, q.c) ? [{ first: { r: Math.min(sq.r, q.r), c: Math.min(sq.c, q.c) }, shape: next, way: to }] : [];
  });
}
/** For each square of a body, whether something goes out of it that way without passing the body itself. */
export function goesOut(first: Square, shape: number, sq: Square, dr: number, dc: number): boolean {
  const r = sq.r + Math.sign(dr), c = sq.c + Math.sign(dc);
  return !(r >= first.r && r < first.r + ROWS[shape] && c >= first.c && c < first.c + COLS[shape]);
}
