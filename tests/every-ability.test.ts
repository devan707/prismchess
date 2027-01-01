/**
 * Every ability with every other one, in random games on all kinds of boards.
 *
 * The pieces are made the way a player makes them, out of sentences with every setting picked at random,
 * so a new ability or setting gets its games by itself. After each move:
 *  - the rules and the computer opponent's own board allow the same moves, and get the same position
 *  - only the pieces that the move is about changed: none doubled, none lost
 *  - every move that's allowed can be made by tapping the board, and has its words and its animation
 *  - the game is over, or somebody can move
 * And of the whole game: played again from its list of moves, the way undo, saved games and online games
 * do it, every position is the same, and the referee of online games takes every move for what it was.
 *
 *   bun test tests/every-ability.test.ts          a round of games
 *   ROUNDS=20 SEED=5 bun test tests/every-ability.test.ts   many more, for after a change to the rules
 */
import { expect, test } from "bun:test";
import { moveLine } from "../src/components/chess/moveText";
import { planMove } from "../src/fx/plan";
import { anyRules, pick, reseed, rnd, snapshot, snapshotState } from "../src/game/ai/coreCheck";
import { coreKey, coreSupports, moveKeyOf, Position, Rules } from "../src/game/ai/core";
import { bodyAt, cellsOf, eachOnce, inBody, isFirst, shapeOf, sizeOf } from "../src/game/big";
import { isChoice, moveFor } from "../src/game/choose";
import { pieceLines } from "../src/game/explain";
import { rulesProblem, withRules } from "../src/game/game-rules";
import { reachOf } from "../src/components/pieces/reach";
import { WAYS } from "../src/game/facing";
import { allLegalMoves, applyMoveToState, inCheck, matesOf, TURN } from "../src/game/moves";
import { getPiecePoints } from "../src/game/pieceValue";
import { isPowerMove, SELF, sharesLife } from "../src/game/powers";
import { applyMove, gameStatus, initialStateFromDesign } from "../src/game/rules";
import {
  ABILITY_KINDS, abilityCount, build, isWay, KIND, line, linesOf, partOf, problemWith, sameRules, setPart, START_WAYS, STRUCTURE_KINDS, type Line,
} from "../src/game/sentences";
import type { Design, GameState, Move, PieceDef, PieceId, Square } from "../src/game/types";
import { Thinker } from "../src/game/ai/think";
import { refereeMove } from "../src/lib/match-rules";

// ── Pieces, out of sentences ───────────────────────────────────────────────

const NAMED = ["P", "N", "B", "R", "Q", "A", "D", "X", "M", "S", "Z", "T", "W", "H"];
/** Another value for one word of a sentence. */
function anyValue(l: Line, part: string): string | undefined {
  const info = partOf(l, part);
  if (!info) return undefined;
  if (info.pick) {
    const some = [...NAMED.filter(() => rnd() < 0.2), ...(info.pick.self && rnd() < 0.3 ? [SELF] : [])];
    return (info.pick.many ? some : some.slice(0, 1)).join(",") || (info.pick.any !== undefined ? "" : pick(NAMED));
  }
  if (info.squares) return pick(["1", "any", "2", "3", "x2", "x3", "L", "L3", "LL"]);
  if (info.sides) return pick(["F", "R", "B", "L", "F,R", "B,L", "F,R,L", "R,B,L", "F,R,B,L"]);
  if (info.compass && rnd() < 0.2) return pick(["N,E", "NE,W", "SW,W,NE", "N,S"]);
  if (info.range && rnd() < 0.3) return pick(["1-2", "2-4", "2-", "3-3"]);
  if (info.number) return String(info.number[0] + Math.floor(rnd() * (Math.min(6, info.number[1]) - info.number[0] + 1)));
  // What rests for long would hardly show in a short game.
  const all = info.options!.map((o) => o.value).filter((v) => v !== "steps" && !((part === "often" || part === "when") && +v > 5));
  return all.length ? pick(all) : undefined;
}
function anyLine(k: Exclude<Line["k"], "path" | "kept">, set: Line["v"] = {}): Line {
  let l = line(k, set);
  for (const part of Object.keys({ ...KIND[k].start, dir: "", who: "", where: "", reach: "", whose: "", turns: "", sides: "", many: "", room: "", kings: "", spot: "", life: "", at: "", wall: "" })) {
    if (part in set || rnd() < 0.35) continue;
    const v = anyValue(l, part);
    if (v !== undefined) l = setPart(l, part, v);
  }
  return l;
}
/** One of everything that an ability can be: each first word of each sentence. */
const EVERY: [name: string, make: () => Line][] = [
  ["rests", () => { const l = pick([...Object.values(START_WAYS).flat(), anyLine("own", { when: "3" })]); return { ...l, v: { ...l.v, when: pick(["2", "2", "3", "0", "x2"]) } }; }],
  ["takes everything in its way", () => anyLine("own", { far: pick(["any", "any", "3", "4", "x3"]), jump: "run", does: pick(["both", "both", "take"]) })],
  ["shares one life", () => line("team", { then: "mirror", life: "one" })],
  ["faces the way it moved", () => line("body", { how: "moved" })],
  ["is turned", () => anyLine("body", { how: "turn" })],
  ["armor that breaks", () => anyLine("guard", { who: "self", gain: "front", strong: "once" })],
  ...["wide", "long", "square"].map((size): [string, () => Line] => [`is ${size}`, () => line("body", { size })]),
  ...ABILITY_KINDS.flatMap((k): [string, () => Line][] => {
    const { first } = KIND[k], start = line(k);
    if (k === "place") return [["new", { from: "new" }], ["several", { from: "new", far: "each" }], ["lost", { from: "lost" }], ["where it fell", { from: pick(["any", "theirs", "any", "lost"]), at: "fell" }], ["left", { when: "hit" }], ["left, several", { when: "hit", far: "each" }]].map(([n, v]) => [`place ${n}`, () => anyLine(k, v as Line["v"])]);
    if (k === "team") return [...(partOf(start, first)!.options ?? []).map((o): [string, () => Line] => [`team ${o.label}`, () => anyLine(k, { then: o.value })]), ["team Carry", () => anyLine(k, { then: "along", who: pick(["", "", "P", "P,N"]), many: "all" })], ["team Get off", () => anyLine(k, { then: "along", who: pick(["", "", "P"]), room: "near" })]];
    const by = partOf(start, first)?.options ? first : "when";
    return (partOf(start, by)?.options ?? []).filter((o) => !o.more).map((o) => [`${k} ${o.label}`, () => anyLine(k, { [by]: o.value })]);
  }),
];
const piece = (id: string, lines: Line[], structure = false): PieceDef | null => {
  if (problemWith(lines, structure)) return null;
  const { __lines: _l, __rangedSource: _r, ...rules } = build(lines, structure) as ReturnType<typeof build> & { __lines?: unknown; __rangedSource?: unknown };
  return { id, name: id.slice(2), description: "", emoji: "o", ...rules, ...(!structure && (rules.faces || rules.size || rnd() < 0.3) ? { facesForward: true } : {}) } as PieceDef;
};
/** Null for what no piece can have together, such as two things that happen when it's taken. */
function made(id: string, has: (() => Line)[]): PieceDef | null {
  for (let tries = 0; tries < 60; tries++) {
    const ways = rnd() < 0.5 ? pick(Object.values(START_WAYS)) : [anyLine("own"), ...(rnd() < 0.4 ? [anyLine("own")] : [])];
    const more = has.map((f) => f()), lines = [...ways, ...more.filter(isWay), ...more.filter((l) => !isWay(l) && l.k !== "body")];
    // How big it is and which way it faces are one sentence.
    const body = [...(rnd() < 0.4 ? [anyLine("body")] : []), ...more.filter((l) => l.k === "body")].map((l) => Object.entries(l.v).filter(([p, v]) => v !== KIND.body.start[p]));
    if (body.length) lines.push(line("body", Object.fromEntries(body.flat())));
    if (abilityCount(lines) > 3) continue;
    const def = piece(id, lines);
    if (def) return def;
  }
  return null;
}
const some = (id: string, n: number): PieceDef => made(id, Array.from({ length: n }, () => pick(EVERY)[1])) ?? some(id, n);
const structure = (id: string): PieceDef => piece(id, [anyLine(pick(STRUCTURE_KINDS)), anyLine("stand"), anyLine("fall")], true) ?? structure(id);

// ── Boards ─────────────────────────────────────────────────────────────────

function board(one: PieceDef): Design {
  const customPieces = [one, some("u:two", 1), some("u:three", 2), structure("u:still")];
  const rows = 4 + Math.floor(rnd() * 5), cols = 4 + Math.floor(rnd() * 5), cut = rnd() < 0.3 ? 0.12 : 0;
  const squares: NonNullable<Design["squares"]> = [], free: Square[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (rnd() < cut) squares.push({ r, c, is: "gone" }); else free.push({ r, c });
  const placements: Design["placements"] = [];
  const put = (pieceId: PieceId, color: "w" | "b", at?: Square) => {
    const size = sizeOf(customPieces.find((d) => d.id === pieceId)), all = (q: Square) => (size ? cellsOf(q, shapeOf(size, 0)).map((x) => free.find((y) => same(x, y))) : [q]);
    // A big one needs room for all of it, or it isn't there.
    const from = at ? [at] : free.filter((q) => all(q).every(Boolean));
    if (from.length) for (const q of all(pick(from))) { free.splice(free.indexOf(q!), 1); placements.push({ pieceId, color, ...q! }); }
  };
  put(pick(["K", "K", "K", "G", "L"]), "w");
  put(pick(["K", "K", "K", "G", "L"]), "b");
  for (const c of ["w", "b"] as const) {
    // Two that share one life have to stand in a mirror.
    const at = sharesLife(one) && rnd() < 0.8 ? free.filter((q) => q.c * 2 !== cols - 1 && free.some((x) => x.r === q.r && x.c === cols - 1 - q.c)) : [];
    if (at.length > 2) { const q = pick(at); put("u:one", c, q); put("u:one", c, free.find((x) => x.r === q.r && x.c === cols - 1 - q.c)!); }
    else put("u:one", c);
    put("u:two", c);
  }
  put("u:three", "w");
  // The ones with rules of their own, two at a time where they come in twos.
  const odd = ["Y", "T", "M", "S", "W", "D", "A", "H", "X", "u:still", "u:still", "u:one", "u:three", "P", "P", "R", "N", "Q", "Z"];
  for (let i = Math.floor(rnd() * 7); i > 0 && free.length > 5; i--) put(pick(odd), rnd() < 0.5 ? "w" : "b");
  for (const pair of ["J", "E", "V"]) if (rnd() < 0.2) {
    const at = pick(free), beside = free.find((q) => q.r === at.r && q.c === (pair === "J" ? at.c + 1 : cols - 1 - at.c) && q !== at);
    if (beside && free.length > 5) { const c = rnd() < 0.5 ? "w" : "b"; put(pair, c, at); put(pair, c, beside); }
  }
  const reserves: Design["reserves"] = { w: {}, b: {} };
  if (rnd() < 0.25) { reserves.w[pick(["X", "P", "u:two", "u:still"])] = 1; reserves.b[pick(["N", "P", "u:one"])] = 1; }
  const d = { rows, cols, placements, reserves, customPieces, ...(squares.length ? { squares } : {}) };
  const ruled = rnd() < 0.4 ? withRules(d, anyRules(customPieces)) : d;
  const is = rulesProblem(ruled) ? d : ruled;
  // Nobody starts a game with a king that can be taken.
  return inCheck(initialStateFromDesign(is), "b") ? board(one) : is;
}

// ── What has to hold ───────────────────────────────────────────────────────

const key = (q: Square) => `${q.r},${q.c}`;
const who = (p: GameState["board"][number][number]) => (p ? `${p.color}${p.id}${p.raisedOnce ? "*" : ""}` : "");
/** Every square that a move may change by what it says itself. */
function about(s: GameState, m: Move): { all: Set<string>; paired: boolean } {
  const all = new Set([m.from, m.to, m.epCapture, ...(m.cells ?? []), ...(m.took ?? []).map((t) => t.square), m.rookFrom, m.rookTo, m.partnerFrom, m.partnerTo, ...matesOf(m).flatMap((x) => [x.from, x.to]), ...(m.juggFrom ?? []), ...(m.juggTo ?? []), ...(m.more ?? []), ...(m.leaves ?? []).map((l) => l.square), ...(m.blown ?? []).map((b) => b.square), ...(m.also ?? []).map((x) => x.square)].flatMap((q) => (q ? [key(q)] : [])));
  // The other half of a pair goes along: a Juggernaut's, and what it runs over, and a twin's.
  // A pair's halves are found on the board, not in the move.
  // All of a big piece changes with any square of it.
  for (const q of [...all].map((k) => { const [r, c] = k.split(",").map(Number); return { r, c }; })) for (const x of bodyAt(s.board, q)) all.add(key(x));
  const pairs = (id?: string) => ["juggernaut", "twinTower", "shadowKnight"].includes(s.registry[id ?? ""]?.special ?? "");
  const paired = [m.piece, m.captured, ...(m.took ?? []).map((t) => t.piece), ...(m.blown ?? []).map((b) => b.piece), ...(m.juggTrampled ?? [])].some((p) => pairs(p?.id));
  if (paired) s.board.forEach((row, r) => row.forEach((p, c) => { if (pairs(p?.id) || m.kind?.startsWith("jugg")) all.add(`${r},${c}`); }));
  return { all, paired };
}
const changes = (a: GameState, b: GameState) => a.board.flatMap((row, r) => row.flatMap((p, c) => (who(p) !== who(b.board[r][c]) ? [`${r},${c} ${who(p)} > ${who(b.board[r][c])}`] : []))).join("; ");
const count = (s: GameState) => s.board.flat().filter((p) => p && isFirst(p)).length;
/** Some pieces may walk through a Barricade of their own, which takes nothing and leaves nothing of it. */
const ownWall = (s: GameState, m: Move) => { const there = s.board[m.to.r][m.to.c]; return !!there && there.color === m.piece.color && !same(m.from!, m.to) && !["portalSwap", "castle", "juggCastle"].includes(m.kind!) && !!s.registry[there.id]?.immobile; };
const same = (a: Square, b: Square) => a.r === b.r && a.c === b.c;
/** How many pieces a move takes off it, both sides' together. */
const went = (s: GameState, m: Move) => (m.from && !m.captured && !isPowerMove(m) && ownWall(s, m) ? 1 : 0) + (m.juggTrampled?.length || (m.captured ? 1 : 0)) + (m.partnerCaptured ? 1 : 0) + (m.took?.length ?? 0) + eachOnce(m.blown ?? []).length;
/** How many pieces a move brings onto the board. */
const came = (m: Move) => (m.kind === "drop" ? 1 : 0) + (["powerSummon", "powerReturn", "necroRaise", "resurrect"].includes(m.kind!) ? 1 + (m.more?.length ?? 0) : m.kind === "bite" ? 1 : 0) + (m.leaves?.length ?? 0);
/** What decides how a game goes on. The pieces' own rules are the same all game. */
const position = ({ registry: _, ...s }: GameState) => JSON.stringify(s);

const seen: Record<string, number> = {}, buf = new Int32Array(1 << 16);
let both = 0, alone = 0;
const thinker = new Thinker();
function play(design: Design, plies: number): void {
  const states = [initialStateFromDesign(design)];
  let s = states[0];
  // A few boards are for the computer's older way of thinking, which uses the rules themselves.
  const R = coreSupports(s) ? new Rules(s.rows, s.cols, s) : null, p = R && new Position(R), own = new Map<string, number>();
  if (p) { both++; p.oneHalf = false; } else alone++;
  for (let ply = 0; ply < plies; ply++) {
    const legal = allLegalMoves(s), status = gameStatus(s);
    if (!legal.length && status.kind === "playing") throw new Error("nobody can move, and it isn't over");
    if (status.kind !== "playing" && (status.kind !== "draw" || !legal.length)) break;

    if (R && p) {
      p.load(s);
      own.clear();
      const before = snapshot(p, R);
      for (const m of buf.slice(0, p.gen(buf))) if (p.make(m)) { p.unmake(); own.set(coreKey(m, R), m); }
      if (snapshot(p, R) !== before) throw new Error("the computer's board isn't the same after taking a move back");
      const keys = legal.map((m) => moveKeyOf(m, R));
      const odd = [...keys.filter((k) => !own.has(k)).map((k) => `only the rules: ${k}`), ...[...own.keys()].filter((k) => !keys.includes(k)).map((k) => `only the computer: ${k}`)];
      if (odd.length) throw new Error(`${odd.slice(0, 4).join("\n")}\n${before}`);
      // Now and then it thinks about a move too, and finds one that's allowed.
      if (ply % 12 === 3) {
        const found = thinker.choose(s, { ms: 25, depth: 3, random: 0, wobble: 0, openingSpread: 0 });
        if (!found || !keys.includes(moveKeyOf(found.move!, R))) throw new Error("the computer finds no move");
      }
    }

    // Eight of them each time, or the boards with a thousand would take all day.
    for (const m of legal.length > 8 ? Array.from({ length: 8 }, () => pick(legal)) : legal) {
      if (m.kind === "rotate") {
        const { dr, dc } = WAYS[m.face!], got = moveFor(s, m.from!, { r: m.to.r + dr, c: m.to.c + dc }, TURN);
        if (!got || isChoice(got) || got.face !== m.face) throw new Error(`can't be turned: ${JSON.stringify(m)}`);
      }
      if (!m.from || (m.kind && !isPowerMove(m) && !["ranged", "volley", "crack", "bite", "jumpTake", "run", "pair"].includes(m.kind))) continue;
      const made = m.promotion ?? (isPowerMove(m) ? m.resurrectPieceId : m.shapeshiftTo), power = isPowerMove(m) ? m.ability ?? 0 : undefined;
      for (const to of [m.to, ...(m.more ?? [])]) {
        const got = moveFor(s, m.from, to, power);
        const there = got && (isChoice(got) ? moveFor(s, m.from, to, power, made) : got);
        // Where it can both go and shoot, a tap makes it go.
        const other = legal.some((x) => x.kind !== m.kind && x.from && same(x.from, m.from!) && same(x.to, to) && !isPowerMove(x));
        if ((!there || isChoice(there)) && (!other || power !== undefined)) throw new Error(`can't be tapped: ${JSON.stringify(m)}`);
      }
    }

    // What happens to be loud shows more, so it's picked more often.
    const loud = legal.filter((m) => m.captured || m.cracks || isPowerMove(m) || m.rest !== undefined || m.leaves || m.kind === "drop" || m.kind === "necroRaise");
    const m = loud.length && rnd() < 0.6 ? pick(loud) : pick(legal);
    const next = applyMove(s, m), done = next.history.at(-1)!;
    if (R && p) {
      p.make(own.get(moveKeyOf(m, R))!);
      if (snapshot(p, R) !== snapshotState(applyMoveToState(s, m))) throw new Error(`another position on the computer's board after ${moveLine(next, done).said}\nit has ${snapshot(p, R)}\nnot   ${snapshotState(applyMoveToState(s, m))}\nfrom  ${snapshotState(s)}`);
    }

    const { all: may, paired } = about(s, done), turned = new Set(done.turned?.map((t) => key(t.square)));
    s.board.forEach((row, r) => row.forEach((was, c) => {
      const q = `${r},${c}`, now = next.board[r][c];
      if (who(was) !== who(now) && !may.has(q) && !turned.has(q)) throw new Error(`${q} changed from ${who(was)} to ${who(now)} after ${JSON.stringify(done)}`);
    }));
    // What a hit lands on stays where it is, and only its armor goes. Nobody else's breaks.
    if (done.kind === "crack" && !done.turned && changes(s, next)) throw new Error(`a hit moved something: ${changes(s, next)}`);
    const hit = new Set((done.cracks ?? []).flatMap((x) => bodyAt(s.board, x.square).map(key)));
    s.board.forEach((row, r) => row.forEach((was, c) => {
      const now = next.board[r][c], q = `${r},${c}`;
      if (hit.has(q) && (was?.cracked || (now?.id === was?.id && !now?.cracked && !done.blown?.some((b) => key(b.square) === q)))) throw new Error(`${q} was hit and its armor is as before: ${JSON.stringify(done)}`);
      if (!hit.has(q) && !may.has(q) && !!now?.cracked !== !!was?.cracked && who(was) === who(now)) throw new Error(`${q} wasn't hit, and its armor changed: ${JSON.stringify(done)}`);
    }));
    // Only the piece that moves turns.
    const turner = s.board[m.from?.r ?? -1]?.[m.from?.c ?? -1];
    if (m.kind !== "rotate" && !done.turned) s.board.forEach((row, r) => row.forEach((was, c) => {
      const now = next.board[r][c];
      if (was && now && was !== turner && !(m.from && inBody(s.board, m.from, { r, c })) && who(was) === who(now) && !may.has(`${r},${c}`) && was.face !== now.face) throw new Error(`${r},${c} turned after ${JSON.stringify(done)}`);
    }));
    if (!paired && count(next) !== count(s) - went(s, done) + came(done)) throw new Error(`${count(s)} pieces, ${went(s, done)} taken and ${came(done)} new, but now ${count(next)} after ${JSON.stringify(done)}\n${changes(s, next)}`);

    if (!/\w/.test(moveLine(next, done).said)) throw new Error("no words");
    if (m.from && m.kind !== "handPass" && !planMove(s, next)) throw new Error("no animation");
    seen[m.rest !== undefined ? "rests" : m.kind ?? "goes"] = (seen[m.rest !== undefined ? "rests" : m.kind ?? "goes"] ?? 0) + 1;
    s = next;
    states.push(s);
  }

  // Again from the list of moves, as it's saved and sent.
  const sent: Move[] = JSON.parse(JSON.stringify(s.history)), saved: Design = JSON.parse(JSON.stringify(design));
  let again = initialStateFromDesign(saved);
  sent.forEach((m, i) => {
    if (position(again) !== position(states[i])) throw new Error(`move ${i} played again gives another position`);
    again = applyMove(again, m);
  });
  if (position(again) !== position(s)) throw new Error("the last move played again gives another position");
  for (const i of [0, 1, 2, 3].map(() => Math.floor(rnd() * sent.length)).filter((n) => n < sent.length)) {
    const got = refereeMove(saved, sent.slice(0, i), sent[i], states[i].turn);
    if (!got.ok) throw new Error(`the referee: ${got.error} ${JSON.stringify(sent[i])}`);
    if (got.nextTurn !== states[i + 1].turn || position(applyMove(states[i], got.move)) !== position(states[i + 1])) throw new Error(`the referee took it for another move: ${JSON.stringify(sent[i])}`);
  }
}

// ── The games ──────────────────────────────────────────────────────────────

const ROUNDS = Number(process.env.ROUNDS ?? 1), SEED = Number(process.env.SEED ?? 1);
const pairs = EVERY.flatMap((_, a) => EVERY.slice(a).map((_, i): [number, number] => [a, a + i]));

test(`every one of ${EVERY.length} abilities with every other one`, () => {
  const wrong: string[] = [], never = new Set<string>();
  for (let round = 0; round < ROUNDS && wrong.length < 5; round++) pairs.forEach(([a, b], i) => {
    if (wrong.length >= 5) return;
    const seed = SEED * 1_000_003 + round * 10_007 + i * 7 + 1;
    if (process.env.ONLY && seed !== +process.env.ONLY) return;
    reseed(seed);
    let d: Design | undefined;
    const one = made("u:one", [EVERY[a][1], EVERY[b][1]]);
    if (!one) return void never.add(`${EVERY[a][0]} with ${EVERY[b][0]}`);
    try {
      d = board(one);
      const from = performance.now();
      play(d, process.env.ROUNDS ? 24 : 14);
      if (process.env.SHOW && performance.now() - from > 1500) console.log("slow", seed, Math.round(performance.now() - from), d.rows, d.cols, d.placements.length);
    } catch (e) {
      wrong.push(`${EVERY[a][0]} with ${EVERY[b][0]} (seed ${seed}): ${(e as Error).message}\n${process.env.SHOW ? (e as Error).stack?.split("\n").slice(1, 5).join("\n") + JSON.stringify(d) : ""}`);
    }
  });
  if (process.env.SHOW) console.log(seen, never, { both, alone });
  expect(wrong).toEqual([]);
  if (!process.env.ONLY) expect(alone).toBeLessThan(both / 4);
  // Two that answer the same moment can't both be on one piece. Everything else goes together.
  const TAKEN = ["change It's taken", "place left", "place left, several"], TOOK = ["change It takes a piece"], WITH = ["team Come along", "team Mirror", "team Carry", "team Get off", "shares one life"], ONE_LIFE = ["shares one life", "takes everything in its way", "change It takes a piece"];
  // What would have to change places with something, or turn into it, stands on one square.
  const BIG = ["is wide", "is long", "is square"], SMALL = ["change You choose to", "change It takes a piece", "change It reaches the far end", "team Castle", "team Trade places", "team Throw", "team Pull", "team Mirror", "shares one life", "magic Teleport"];
  expect([...never].filter((x) => ![TAKEN, TOOK, WITH, ONE_LIFE].some((g) => x.split(" with ").every((n) => g.includes(n))) && !(BIG.some((n) => x.includes(n)) && SMALL.some((n) => x.includes(n))))).toEqual([]);
}, 600_000 * ROUNDS);

test("a piece with any of them keeps its sentences, and has its words and its worth", () => {
  reseed(SEED);
  for (let i = 0; i < 600 * ROUNDS; i++) {
    const def = some("u:one", 2);
    // The same squares said another way is the same piece.
    const again = build(linesOf(def).lines, false), goes = (d: Pick<PieceDef, "options">) => { const { map, conditional } = reachOf({ options: d.options }, 15); return JSON.stringify([[...map].sort(), [...conditional].sort()]); };
    if (goes(def) !== goes(again) || !sameRules({ ...def, options: [] }, { ...again, options: [] })) throw new Error(`${JSON.stringify([def.options, def.abilities])}\nbecomes ${JSON.stringify([again.options, again.abilities])}`);
    expect(pieceLines(def)?.every((l) => l.length > 5)).toBe(true);
    const worth = getPiecePoints(def.id, def);
    expect(worth >= 0.5 && worth < 100).toBe(true);
  }
});
