/**
 * The boards in the piece maker, on the game's own rules: a small picture of what the sentence that is
 * open does, and a board to try the piece on where the other side stands still.
 */
import { broad, cellsOf, shapeOf, sizeOf, tall } from "./big";
import { compileOption } from "./customMovement";
import { legalMovesFrom, marksFrom, moveTargetsFrom, powerMovesFrom } from "./moves";
import { abilitiesOf, everyWay, isAction, isSteady, MAX_RANGE, reaches, SELF, TOOK, turnOlder, type Power } from "./powers";
import { applyMove, initialStateFromDesign } from "./rules";
import { build, isAbility, isWay, powerFrom, type Line } from "./sentences";
import { MAX_SIDE } from "./squares";
import type { Color, Design, GameState, Move, MoveTarget, Piece, PieceDef, PieceId, Placement, Square } from "./types";

export const TRY_SIZE = 7;
type Put = [id: PieceId, color: Color, r: number, c: number];
const ME: Square = { r: 1, c: 3 };
const near = (a: Square, b: Square) => a.r === b.r && a.c === b.c;
export const at = (s: Square) => `${s.r},${s.c}`;

/** What goes far needs a bigger board, or there would be nothing to see. */
export function roomFor(def: PieceDef): number {
  const ways = everyWay(def).map((o) => {
    const [s] = o.steps, { leaps } = compileOption(o).spec;
    if (o.steps.length < 2) return typeof s.distance === "number" && (s.exact || s.jumps) && !s.each ? s.distance : 0;
    return Math.min(...(leaps ?? []).map((q) => Math.max(Math.abs(q.dr), Math.abs(q.dc))), MAX_RANGE);
  });
  const does = abilitiesOf(def).map((p) => (p.does === "castle" ? (p.far ?? 0) + 3 : p.min ?? 0));
  return Math.min(MAX_SIDE, Math.max(TRY_SIZE, ...ways.map((n) => n + 2), ...does.map((n) => n + 2)));
}
/** Only how it moves, the ways that rest as well. */
const movesOnly = (def: PieceDef): PieceDef => ({ ...def, abilities: abilitiesOf(def).filter((p) => p.does === "dash"), power: undefined, rangedCapture: undefined, promotes: undefined });
/** Where it starts from: the usual square, or one it can go somewhere from. */
export function startOf(def: PieceDef): Square {
  const size = roomFor(def), ways = everyWay(def).filter((o) => !o.later && o.steps.every((s) => (!s.hop || s.hop === "through") && !s.over));
  if (!ways.length || def.immobile) return ME;
  const all = [ME, ...Array.from({ length: size * size }, (_, i) => ({ r: Math.floor(i / size), c: i % size })).filter((q) => q.r > 0 && q.r < size - 1 && q.c > 0 && q.c < size - 1), ...Array.from({ length: size }, (_, c) => ({ r: size - 1, c }))];
  const only = { ...movesOnly(def), options: ways, abilities: undefined };
  return all.find((q) => moveTargetsFrom(start(only, [[def.id, "w", q.r, q.c]]), q).some((t) => !near(t.square, q))) ?? ME;
}
function design(def: PieceDef, put: Put[], waiting = 0): Design {
  const size = roomFor(def);
  const seen = new Map<string, Placement>();
  for (const [pieceId, color, r, c] of spread(def, put, size)) seen.set(`${r},${c}`, { pieceId, color, r, c });
  return { rows: size, cols: size, placements: [...seen.values()], reserves: { w: waiting ? { [def.id]: waiting } : {}, b: {} }, customPieces: [def] };
}
/** A big piece on all of its squares: the one that was meant is its front right one, so what stands ahead of
 *  it or to its right stays where it is, and what stands behind or to its left makes room. */
function spread(def: PieceDef, put: Put[], rows: number): Put[] {
  const is = sizeOf(def), at = put.findIndex(([id]) => id === def.id);
  if (!is || at < 0) return put;
  const shape = shapeOf(is, 0), up = tall(shape) - 1, side = broad(shape) - 1, [, , r, c] = put[at], out: Put[] = [];
  const free = (q: Square) => q.r >= 0 && q.c >= 0 && q.r < rows && q.c < rows && !out.some(([, , a, b]) => a === q.r && b === q.c);
  for (const [id, color, y, x] of [put[at], ...put.filter((_, i) => i !== at)]) {
    const first = out.length ? { r: y < r ? y - up : y, c: x < c ? x - side : x } : { r: r - up, c: c - side };
    const all = id === def.id ? cellsOf(first, shape) : [[first, { r: y, c: x }].find(free) ?? first];
    if (all.every(free)) for (const q of all) out.push([id, color, q.r, q.c]);
  }
  return out;
}
/** Every ability is ready from the start here, so nobody has to wait to see it. */
function ready(state: GameState): GameState {
  const { board } = state;
  return { ...state, board: board.map((row) => row.map((p) => { if (!p) return p; const { wait: _a, wait2: _b, wait3: _c, ...rest } = p; return rest as Piece; })) };
}
const start = (def: PieceDef, put: Put[], waiting = 0) => ready(initialStateFromDesign(design(def, put, waiting)));

/** After a move of the player's, the other side lets its turn go by. */
export function standStill(state: GameState): GameState {
  if (state.turn === "w" || state.pendingHand) return state;
  return { ...state, turn: "w", enPassant: null, board: state.board.map((row) => row.map((p) => (p?.color === "b" ? turnOlder(p) : p))) };
}

/** The piece that an ability is about, or this one. */
const named = (p: Power | undefined, me: PieceId, or: PieceId) => {
  const id = p?.pieces?.find((x) => x !== TOOK);
  return id === SELF ? me : (id ?? or);
};

/** A lost piece for one that brings them back, and where it fell when that matters. */
function fallen(p: Power, id: PieceId, at: Square, put: Put[]): Partial<GameState> {
  const color: Color = p.whose === "foes" || p.whose === "both" ? "b" : "w", all: Square[] = [];
  for (let r = 6; r >= 0; r--) for (let c = 0; c < 7; c++) if (reaches(p, [at], r, c) && !put.some(([, , y, x]) => y === r && x === c)) all.push({ r, c });
  const near = all.sort((a, b) => Math.hypot(a.r - at.r - 0.6, a.c - at.c - 0.5) - Math.hypot(b.r - at.r - 0.6, b.c - at.c - 0.5))[0], lost = [{ id, color } as Piece];
  return { captured: color === "b" ? { w: lost, b: [] } : { w: [], b: lost }, ...(p.fell && near ? { corpses: [{ square: near, pieceId: id, originalOwner: color }] } : {}) };
}

/** Where the pieces stand to try this one out: things to take, and friends for what needs them. */
export function tryState(def: PieceDef): GameState {
  const me = def.id, list = abilitiesOf(def), put: Put[] = [];
  const has = (d: Power["does"]) => list.find((p) => p.does === d);
  if (def.immobile) {
    put.push([me, "w", 3, 3], ["R", "w", 1, 1], ["A", "w", 1, 4], ["N", "w", 2, 2], ["R", "b", 6, 3], ["N", "b", 5, 5], ["P", "b", 4, 1], ["B", "b", 6, 0]);
    return start(def, put, def.defaultReserve ? Math.max(0, def.defaultReserve - 1) : 0);
  }
  const mine = startOf(def);
  if (!near(mine, ME)) {
    // Something to take, and nothing in its way.
    const alone: Put = [me, "w", mine.r, mine.c], [to] = moveTargetsFrom(start(def, [alone]), mine);
    return start(def, [alone, ...(to ? [["P", "b", to.square.r, to.square.c] as Put] : [])]);
  }
  put.push([me, "w", 1, 3], ["P", "b", 3, 3], ["R", "b", 5, 3], ["N", "b", 6, 3], ["P", "b", 2, 1], ["N", "b", 4, 6], ["P", "b", 1, 6], ["N", "w", 0, 1]);
  const castle = has("castle"), beside = has("along") ?? has("throw"), mirror = has("mirror"), swap = has("swap");
  if (castle) {
    const row = 1, c = castle.beside ? 4 : Math.max(6, 4 + (castle.far ?? 0));
    // Nothing may stand between them.
    put.splice(put.findIndex(([, , r, x]) => r === row && x === 6), 1, [named(castle, me, "R"), "w", row, c]);
  }
  if (beside) put.push([named(beside, me, "P"), "w", 1, 2]);
  if (beside?.all) put.push([named(beside, me, "P"), "w", 1, 4]);
  if (mirror) { put.splice(0, 1, [me, "w", 1, 1]); put.push([named(mirror, me, "P"), "w", 1, 5], ["P", "b", 2, 1]); if (mirror.bound) put.push(["P", "b", 3, 5]); }
  if (swap) put.push([named(swap, me, "R"), "w", 2, 4]);
  // One of the pieces it works on has to be there.
  const thrown = has("throw");
  if (thrown?.pull) put.push([thrown.pieces?.[0] ?? "R", thrown.whose === "foes" ? "b" : "w", 3, 1]);
  else if (thrown?.whose === "foes") put.push([thrown.pieces?.[0] ?? "P", "b", 1, 2]);
  if (swap?.whose === "foes") put.push([swap.pieces?.[0] ?? "R", "b", 2, 4]);
  // What jumps over pieces gets one of each side beside it.
  if (everyWay(def).some((o) => o.steps.some((s) => s.hop || s.over))) put.push(["P", "b", 2, 3], ["P", "w", 2, 4], ["P", "b", 2, 2]);
  const foe = list.find((p) => (p.does === "take" || p.does === "freeze" || p.does === "turn") && (p.pieces?.length || p.reach === "next"));
  if (foe) put.push([foe.pieces?.[0] ?? "B", "b", 2, 4]);
  // A burst wants somebody close by, and the move before it lands among them too.
  if (list.some((p) => p.hits === "ring")) put.push(["N", "b", 2, 4], ["B", "b", 3, 4]);
  const back = has("return");
  const state = start(def, put);
  return !back ? state : back.whose || back.fell ? { ...state, ...fallen(back, named(back, me, "Q"), ME, put) }
    : { ...state, captured: { ...state.captured, w: [{ id: named(back, me, "Q"), color: "w" }, { id: "P", color: "w" }] } };
}

export interface Scene {
  state: GameState;
  /** The piece in hand. */
  from?: Square;
  marks: { square: Square; kind: MoveTarget["kind"] | "power" | "bring"; walks?: MoveTarget["walks"] }[];
  /** Squares that just changed. */
  lit: Square[];
}

const powerMarks = (moves: Move[]): Scene["marks"] => moves.flatMap((m) =>
  (m.kind === "powerBlast" ? m.blown! : [{ square: m.to }, ...(m.more ?? []).map((square) => ({ square })), ...(m.blown ?? []), ...(m.also ?? [])]).map(({ square }) => ({
    square, kind: m.kind !== "teamThrow" && (m.captured || m.target || m.blown || m.promotion) ? "power" as const : "bring" as const,
  })));

/** What the small board on top shows: the sentence that's open, or else the first ability, or the moves. */
export function sceneFor(def: PieceDef, lines: Line[], open: number | null): Scene {
  const scene = oneSentence(def, lines, open);
  if (open !== null || def.immobile) return scene;
  // What came of an ability says nothing about how the piece moves, and that's what they look for first.
  if (!scene.from) return oneSentence(def, lines.filter(isWay), null);
  // Nothing is open, so the board shows the whole piece: where it goes as well as what it can do.
  const taken = new Set(scene.marks.map((m) => at(m.square)));
  const goes = movesOnly(def);
  const state = { ...scene.state, registry: { ...scene.state.registry, [def.id]: goes } };
  return { ...scene, marks: [...scene.marks, ...marksFrom(state, scene.from).filter((t) => !taken.has(at(t.square)))] };
}

function oneSentence(def: PieceDef, lines: Line[], open: number | null): Scene {
  const l = open !== null ? lines[open] : lines.find((x) => isAbility(x));
  const me = def.id;
  if (def.immobile) return structureScene(def, l);
  const basic: Put[] = [[me, "w", ME.r, ME.c], ["P", "b", 3, 3], ["R", "b", 5, 3], ["P", "b", 2, 1], ["N", "b", 4, 6]];
  const moving = (put: Put[] = basic, from = ME): Scene => {
    const state = start(def, put);
    return { state, from, marks: marksFrom(state, from), lit: [] };
  };
  if (!l || isWay(l) || l.k === "body" || l.k === "stand" || l.k === "fall") {
    // Only the moves: a way to move that's open is shown by itself.
    const only = movesOnly(l && isWay(l) ? { ...def, abilities: undefined, ...build([l.v.when === "then" ? { ...l, v: { ...l.v, when: "any" } } : l], false) } : def);
    const from = startOf(only), show = (put: Put[]): Scene => { const state = start(only, put); return { state, from, marks: marksFrom(state, from), lit: [] }; };
    const scene = show(near(from, ME) ? basic : [[me, "w", from.r, from.c], ...show([[me, "w", from.r, from.c]]).marks.slice(0, 1).map((m): Put => ["P", "b", m.square.r, m.square.c])]), hop = everyWay(only).flatMap((o) => o.steps).find((s) => s.hop || s.over);
    // A friend in its way shows that it goes on past it.
    if (hop?.hop === "through") return show([...basic.filter(([, , r, c]) => !(r === 2 && c === 1)), ["P", "w", 2, 2], ["P", "w", 2, 3], ["P", "w", 2, 4], ["P", "w", 1, 4]]);
    if (!hop && scene.marks.length) return scene;
    // It needs something to jump over, so there's a piece in its way. Whose and where shows the most is the one.
    const at = [1, ...(hop?.exact || hop?.over ? [Number(hop.distance) - 1] : [])], room = scene.state.rows;
    const tried = (["b", "w"] as Color[]).flatMap((side) => at.map((n) => show([...basic, ...([["P", side, ME.r + n, ME.c], ["P", side, ME.r, ME.c + n], ["P", side, ME.r + n, ME.c + n], ["P", side, ME.r, ME.c - n], ["P", side, ME.r + n, ME.c - n]] as Put[]).filter(([, , r, c]) => r < room && c >= 0 && c < room)])));
    return [scene, ...tried].reduce((a, b) => (b.marks.length > a.marks.length ? b : a));
  }
  const p = powerFrom(l);
  // This one ability by itself, used on the spot whatever it waits for.
  const alone = { ...def, power: undefined, rangedCapture: undefined, promotes: undefined, ...build([...lines.filter(isWay), l], false) } as PieceDef;
  const now = p && isAction(p) ? { ...alone, abilities: [{ ...p, when: undefined }] } as PieceDef : alone;
  const using = (put: Put[], more: Partial<GameState> = {}): Scene => {
    const state = { ...start(now, put), ...more };
    return { state, from: ME, marks: powerMarks(powerMovesFrom(state, ME, 0)), lit: [] };
  };
  const played = (put: Put[], from: Square, want: (m: Move) => boolean, side: Color = "w"): Scene | null => {
    const before = { ...start(alone, put), turn: side };
    const m = legalMovesFrom(before, from).find(want);
    if (!m) return null;
    const state = applyMove(before, m);
    const lit = state.board.flatMap((row, r) => row.flatMap((q, c) => (q && (before.board[r][c]?.id !== q.id || before.board[r][c]?.color !== q.color) ? [{ r, c }] : [])));
    return { state, marks: [], lit };
  };
  const foe = (q: Put) => [...basic.filter(([, , r, c]) => r !== q[2] || c !== q[3]), q];
  switch (l.k) {
    case "attack": {
      // When it's taken: on its own square, by a Rook from the other side.
      if (l.v.when === "hit") {
        const s = played([[me, "w", 3, 3], ["R", "b", 5, 3], ["P", "b", 2, 2], ["N", "b", 4, 4], ["P", "b", 2, 6]], { r: 5, c: 3 }, (m) => near(m.to, { r: 3, c: 3 }), "b");
        return s ? { ...s, lit: [{ r: 3, c: 3 }, ...(l.v.hit === "taker" ? [] : [{ r: 2, c: 2 }, { r: 4, c: 4 }])] } : moving();
      }
      if (p?.hits === "ring") return using([...basic, ["N", "b", 2, 4], ["P", "b", 2, 3], ["R", "b", 1, 5]]);
      if (!p || isSteady({ ...p, when: undefined })) {
        const state = start({ ...now, options: [] }, basic);
        return { state, from: ME, marks: marksFrom(state, ME), lit: [] };
      }
      if (p.does === "blast") return using(foe(["R", "b", 2, 4]).concat([["P", "b", 2, 2], ["N", "w", 0, 4]]));
      const who = named(p, me, "P");
      return using(p.pieces?.length ? foe([who, "b", 2, 4]) : basic);
    }
    case "change": {
      if (l.v.when === "cap") {
        // Put something where it can take.
        const targets = moveTargetsFrom(start(alone, [[me, "w", ME.r, ME.c]]), ME).filter((t) => t.kind === "attack" && t.square.r >= ME.r);
        const best = targets.sort((a, b) => Math.abs(a.square.r - 3) + Math.abs(a.square.c - 4) - Math.abs(b.square.r - 3) - Math.abs(b.square.c - 4))[0];
        if (!best) return moving();
        const { r, c } = best.square;
        return played([[me, "w", ME.r, ME.c], ["R", "b", r, c]], ME, (m) => !!m.captured && near(m.to, best.square)) ?? moving();
      }
      if (l.v.when === "end") {
        const last = roomFor(alone) - 1;
        for (let r = last - 1; r > 0; r--) {
          const s = played([[me, "w", r, 3], ["P", "b", 3, 1], ["R", "b", 4, 6]], { r, c: 3 }, (m) => m.to.r === last && !!m.promotion);
          if (s) return s;
        }
        return moving();
      }
      if (l.v.when === "hit") return played([[me, "w", 3, 3], ["R", "b", 5, 3], ["P", "b", 2, 1]], { r: 5, c: 3 }, (m) => near(m.to, { r: 3, c: 3 }), "b") ?? moving();
      return played(basic, ME, (m) => m.kind === "powerBecome") ?? moving();
    }
    case "place": {
      if (l.v.when === "hit") return played([[me, "w", 3, 3], ["R", "b", 5, 3], ["P", "b", 2, 1]], { r: 5, c: 3 }, (m) => near(m.to, { r: 3, c: 3 }), "b") ?? moving();
      return using(basic, p!.does === "return" ? fallen(p!, named(p, me, "Q"), ME, basic) : {});
    }
    case "magic": {
      const who = named(p, me, "R");
      return using(p!.does === "shield" ? [...basic, [p!.pieces?.length ? who : "R", "w", 1, 4]] : p!.does === "teleport" ? basic : foe([p!.pieces?.length ? who : "R", "b", 2, 4]));
    }
    case "guard": {
      // An enemy Rook that would take it from the front, and can't. Or one that shoots.
      const { who, gain } = l.v, far = gain === "far", foe = gain === "shot" ? "A" : "R", r = gain === "shot" ? 4 : 5;
      const put: Put[] = who === "self" ? [[me, "w", 2, 3], [foe, "b", r, 3]] : [[me, "w", 2, 2], [far ? "A" : "R", "w", 2, 3], ...(far ? [] : [[foe, "b", r, 3]] as Put[]), ["P", "b", 6, 5]];
      const from = far ? { r: 2, c: 3 } : { r, c: 3 };
      const state = start(alone, put);
      return { state, from, marks: marksFrom(state, from, (q) => moveTargetsFrom(state, q, far)), lit: [] };
    }
    case "again": {
      // The second step, right after the first.
      const now = { ...alone, abilities: alone.abilities?.map((x) => (x.does === "again" ? { ...x, every: 1, times: undefined } : x)) } as PieceDef;
      const free = moveTargetsFrom(start(now, [[me, "w", ME.r, ME.c]]), ME);
      const half = (put: Put[], want: (m: Move) => boolean): Scene | null => {
        const before = start(now, put);
        for (const m of legalMovesFrom(before, ME).filter(want)) {
          const state = applyMove(before, m), at = state.pendingHand;
          const marks = at ? marksFrom(state, at).filter((t) => !near(t.square, at)) : [];
          if (marks.length) return { state, from: at!, marks, lit: [ME] };
        }
        return null;
      };
      const targets = free.map((t) => t.square).filter((s) => s.r >= ME.r);
      for (const s of targets) {
        const first: Put[] = [[me, "w", ME.r, ME.c], ["P", "b", s.r, s.c]];
        const found = half(l.v.next === "take" ? [...first, ...([[1, 0], [1, 1], [0, 1], [2, 1], [1, -1], [2, 0], [2, 2], [0, 2]] as const).map(([dr, dc]): Put => ["P", "b", s.r + dr, s.c + dc]).filter(([, , r, c]) => r < TRY_SIZE && c >= 0 && c < TRY_SIZE && !(r === ME.r && c === ME.c))] : first, (m) => (l.v.when === "cap" ? !!m.captured : true) && near(m.to, s));
        if (found) return found;
      }
      return moving();
    }
    case "team": {
      const { then } = l.v, side: Color = l.v.whose === "foes" ? "b" : "w";
      if (then === "castle") {
        const a = named(p, me, "R"), from = { r: ME.r, c: 2 };
        const state = start(now, [[me, "w", from.r, from.c], [a, "w", ME.r, l.v.where === "beside" ? 3 : Math.max(6, 3 + (p?.far ?? 0))], ["R", "b", 5, 0], ["P", "b", 4, 4]]);
        return { state, from, marks: powerMarks(powerMovesFrom(state, from, 0)), lit: [] };
      }
      if (then === "swap") return using([...basic, [named(p, me, "R"), side, 2, 4]]);
      if (then === "pull") return using([...basic, [named(p, me, "R"), side, ME.r, 5]]);
      if (then === "throw") return using([...basic, [named(p, me, "P"), side, ME.r, 4]]);
      const mirror = then === "mirror", from = mirror ? { r: ME.r, c: 1 } : ME;
      const put: Put[] = [[me, "w", from.r, from.c], [named(p, me, mirror ? me : "P"), "w", ME.r, mirror ? 5 : 2], ...(p?.all ? [[named(p, me, "P"), "w", ME.r, 4] as Put] : []), ["R", "b", 6, 3], ["P", "b", 6, 1]];
      return played(put, from, (m) => !!(p?.all ? m.mates : m.mate)) ?? played(put, from, (m) => !!m.mate) ?? moving(put, from);
    }
    default: return p ? using([...basic, ["R", "w", 2, 4]]) : moving();
  }
}

function structureScene(def: PieceDef, l: Line | undefined): Scene {
  const me = def.id, mid: Put = [me, "w", 3, 3];
  const show = (put: Put[], from?: Square, power?: boolean): Scene => {
    const state = start(def, [mid, ...put]);
    return { state, from, marks: !from ? [] : power ? powerMarks(powerMovesFrom(state, from, 0)) : marksFrom(state, from, (q) => moveTargetsFrom(state, q, state.board[from.r][from.c]?.color === "w")), lit: [] };
  };
  switch (l?.k) {
    case "boost": return show([["A", "w", 2, 2], ["N", "b", 6, 6], ["R", "b", 5, 2], ["P", "b", 4, 0]], { r: 2, c: 2 });
    case "flip": {
      const before = start(def, [mid, ["R", "w", 0, 4], ["Q", "b", 6, 5]]);
      const m = legalMovesFrom(before, { r: 0, c: 4 }).find((x) => x.to.r === 2 && x.to.c === 4);
      return m ? { state: applyMove(before, m), marks: [], lit: [m.to] } : { state: before, marks: [], lit: [] };
    }
    case "carry": return show([["R", "w", 1, 1], ["R", "b", 5, 4], ["N", "w", 2, 4]], { r: 3, c: 3 }, true);
    default: return show([["R", "b", 5, 3], ["K", "w", 1, 3]], { r: 5, c: 3 });
  }
}
