/** The rules in plain words, worked out from the pieces themselves. Nobody writes
 *  these lines, so they can't be wrong or out of date, and every player's piece has them. */
import { compileOption, straightOnly, type MoveOption, type StepDirAbs, type StepDirRel } from "./customMovement";
import { isTrain, SIZE_WORDS, sizeOf } from "./big";
import { facesOf, type Side } from "./facing";
import { crowned, movesPer } from "./game-rules";
import { allLegalMoves, isTrebuchet, promotionOptionsFor, takes } from "./moves";
import { isShaped } from "./squares";
import { buildRegistry, nameOfPiece, PIECE_LIBRARY, PIECE_LINES } from "./pieces";
import { abilitiesOf, dashesOf, goesOn, MAX_RANGE, isAction, isSteady, picksPieces, picksReach, POWERS, REACHES, SELF, sidesOf, TOOK, type Action, type Power } from "./powers";
import type { Design, GameState, Hop, MovementSpec, Offset, PieceDef, PieceId } from "./types";
import { canCastle, canCastleJuggernaut } from "./castling";

type Dir = Exclude<StepDirAbs, "any-orth" | "any-diag" | "any-8">;
const WIDE: Record<string, Dir[]> = { "any-orth": ["N", "E", "S", "W"], "any-diag": ["NE", "SE", "SW", "NW"], "any-8": ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] };
const each = (d: StepDirAbs): Dir[] => WIDE[d] ?? [d as Dir];
const AT: Record<Dir, Offset> = {
  N: { dr: -1, dc: 0 }, NE: { dr: -1, dc: 1 }, E: { dr: 0, dc: 1 }, SE: { dr: 1, dc: 1 },
  S: { dr: 1, dc: 0 }, SW: { dr: 1, dc: -1 }, W: { dr: 0, dc: -1 }, NW: { dr: -1, dc: -1 },
};
const DIRS = Object.keys(AT) as Dir[];

/** Longest first, so four single ones become one phrase. */
const PHRASES: [Dir[], string][] = [
  [WIDE["any-8"], "in any direction"],
  [WIDE["any-orth"], "in a straight line"],
  [WIDE["any-diag"], "diagonally"],
  [["NE", "NW"], "diagonally forward"],
  [["SE", "SW"], "diagonally back"],
  [["N", "S"], "forward or back"],
  [["E", "W"], "sideways"],
  [["N"], "straight forward"], [["S"], "straight back"], [["E"], "to the right"], [["W"], "to the left"],
  [["NE"], "diagonally forward to the right"], [["NW"], "diagonally forward to the left"],
  [["SE"], "diagonally back to the right"], [["SW"], "diagonally back to the left"],
];
/** Pieces from before 1.2 go the same way on the board for both sides, so "forward" would be wrong for one of them. */
const FIXED_PHRASES: [Dir[], string][] = [
  ...PHRASES.slice(0, 3),
  [["N", "S"], "forward or back"], [["E", "W"], "sideways"],
  [["NE", "NW"], "diagonally toward White's side"], [["SE", "SW"], "diagonally toward Black's side"],
  [["N"], "straight toward White's side"], [["S"], "straight toward Black's side"], [["E"], "to White's right"], [["W"], "to White's left"],
  [["NE"], "diagonally toward White's side, to White's right"], [["NW"], "diagonally toward White's side, to White's left"],
  [["SE"], "diagonally toward Black's side, to White's right"], [["SW"], "diagonally toward Black's side, to White's left"],
];
export const list = (words: string[], and = "or") => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} ${and} ${words.at(-1)}`);
function towards(dirs: Dir[], fixed = false): string {
  let left = [...new Set(dirs)];
  const out: string[] = [];
  for (const [set, words] of fixed ? FIXED_PHRASES : PHRASES) {
    if (left.length && set.every((d) => left.includes(d))) {
      out.push(words);
      left = left.filter((d) => !set.includes(d));
    }
  }
  return list(out);
}

export const count = (n: number) => (n === 1 ? "1 square" : `${n} squares`);
const TURN: Record<StepDirRel, string> = { same: "further on", "perp-cw": "to its right", "perp-ccw": "to its left", "any-perp": "to either side", "half-cw": "after half a turn to the right", "half-ccw": "after half a turn to the left", "any-half": "after half a turn to either side" };

/** 1, 2, 5 as "1, 2 or 5", and 4, 5, 6 as "4 to 6". */
const distances = (all: number[]) => {
  const n = [...new Set(all)].sort((a, b) => a - b);
  return n.length > 2 && n.at(-1)! - n[0] === n.length - 1 ? `${n[0]} to ${n.at(-1)}` : list(n.map(String));
};

type Kind = MoveOption["kind"];
interface Way {
  kind: Kind;
  first: boolean;
  dirs?: Dir[];
  far?: number | "unlimited";
  /** All of `far` or nothing, with a clear way there. */
  exact?: boolean;
  /** Jumps to exactly these distances. */
  jumps?: number[];
  /** Jumps only over a piece. */
  over?: boolean;
  /** Goes over a piece on its way, maybe only over one side's. */
  hop?: Hop;
  whose?: "mine" | "foes";
  /** Jumps to every one of these squares, as far as the board goes. */
  each?: true;
  /** Jumps so far straight, then so far to the side, whichever way. */
  bent?: [number, number];
  /** That jump over and over in one line. */
  again?: true;
  words?: string;
}

const squaresAway = (n: number[]) => (n.length === 1 ? count(n[0]) : `${distances(n)} squares`);
const isKnight = (w: Way) => w.bent?.[0] === 2 && w.bent[1] === 1;

function sentence(w: Way, fixed: boolean): string {
  let how = w.words ?? "";
  if (w.bent) how = isKnight(w)
    ? "jumps in an L like a Knight: 2 squares straight, then 1 to the side"
    : `jumps in a long L: ${w.bent[0]} squares straight, then ${w.bent[1]} to the side`;
  if (w.again) how += ". It can make the same jump again and again in one line, until a piece is in the way";
  if (w.dirs) {
    const to = towards(w.dirs, fixed), whom = w.whose === "mine" ? "one of your own pieces" : w.whose === "foes" ? "an enemy" : "a piece";
    const within = w.far === "unlimited" ? "" : w.exact ? ` and lands exactly ${count(w.far as number)} away` : `, up to ${count(w.far as number)} away`;
    how = w.hop === "take" ? `jumps over an enemy ${to} and takes it, landing right behind it${w.far === "unlimited" || (w.far === 2 && !w.exact) ? "" : within}`
      : w.hop === "behind" ? `goes ${to} up to ${whom} and lands right behind it${w.far === "unlimited" || (w.far === 2 && !w.exact) ? "" : within}`
      : w.hop === "run" ? `goes ${w.far === "unlimited" ? "any distance" : `${w.exact ? "exactly" : "up to"} ${count(w.far as number)}`} ${to}, taking every enemy in its way`
      : w.hop === "through" ? `goes ${w.far === "unlimited" ? "any distance" : `${w.exact ? "exactly" : "up to"} ${count(w.far as number)}`} ${to}, jumping over its own side's pieces`
      : w.hop === "past" ? `goes ${to} to any square past ${whom} on its way${within}`
      : w.each ? `goes ${w.far === "unlimited" ? "any distance" : `up to ${count(w.far as number)}`} ${to}, over anything in between`
      : w.over ? `hops exactly ${squaresAway(w.jumps!)} ${to}, only when there's a piece to hop over`
      : w.jumps ? `jumps exactly ${squaresAway(w.jumps)} ${to}, over anything in between`
      : w.far === "unlimited" ? `goes any distance ${to}`
      : w.far === 1 ? `goes 1 square ${to}`
      : w.exact ? `goes exactly ${count(w.far as number)} ${to}, only when nothing is in the way`
      : `goes up to ${count(w.far as number)} ${to}`;
  }
  const only = w.kind === "move-only" ? ", but it can't capture that way" : w.kind === "capture-only" ? ", but only to capture" : "";
  const line = `${w.first ? "from the square it starts on, it " : "it "}${how}${only}.`;
  return line.charAt(0).toUpperCase() + line.slice(1);
}

const sameDirs = (a: Way, b: Way) => a.dirs!.length === b.dirs!.length && a.dirs!.every((d) => b.dirs!.includes(d));

/** Ways that differ only in direction become one: forward right and forward left are "diagonally
 *  forward". So do jumps of 2 and of 3 squares the same way. */
function join(ways: Way[]): Way[] {
  const out: Way[] = [];
  for (const w of ways) {
    const same = w.dirs && out.find((o) => o.dirs && o.kind === w.kind && o.first === w.first && o.far === w.far && o.exact === w.exact && o.over === w.over && o.hop === w.hop && o.whose === w.whose && o.each === w.each && String(o.jumps) === String(w.jumps));
    if (same) same.dirs = [...new Set([...same.dirs!, ...w.dirs!])];
    else out.push({ ...w });
  }
  // One square and jumps to every square after it are one way: up to so many, over anything.
  for (const w of [...out]) {
    if (w.far !== 1 || !w.dirs) continue;
    const go = (n: number) => out.find((o) => String(o.jumps) === String([n]) && !o.over && o.kind === w.kind && o.first === w.first && sameDirs(o, w));
    let n = 1;
    while (go(n + 1)) out.splice(out.indexOf(go(++n)!), 1);
    if (n > 1) Object.assign(w, { far: n >= MAX_RANGE ? "unlimited" : n, each: true });
  }
  return out.filter((w, i) => {
    const same = w.jumps && out.slice(0, i).find((o) => o.jumps && o.over === w.over && o.kind === w.kind && o.first === w.first && sameDirs(o, w));
    if (same) same.jumps = [...same.jumps!, ...w.jumps!].sort((a, b) => a - b);
    return !same;
  });
}

const along = (o: Offset): [Dir, number] | null => {
  const n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
  const dir = DIRS.find((d) => AT[d].dr * n === o.dr && AT[d].dc * n === o.dc);
  return n && dir ? [dir, n] : null;
};
const key = (o: Offset) => `${o.dr},${o.dc}`;
/** The eight squares of an L: so far straight, then so far to the side, every way round. */
const allEight = ([a, b]: [number, number]) => [[a, b], [b, a]].flatMap(([x, y]) => [`${x},${y}`, `${x},${-y}`, `${-x},${y}`, `${-x},${-y}`]);

/** A set of squares as ways to move. Null when some of them make no pattern. */
function waysOfSpec(spec: MovementSpec | undefined, kind: Kind, first = false): Way[] | null {
  if (!spec) return [];
  // A way that pieces can block is told step by step.
  if (spec.leaps?.some((o) => o.via)) return null;
  const out: Way[] = [];
  const base = { kind, first };
  const bent = new Map(spec.leaps?.filter((o) => !along(o)).map((o) => [key(o), o]));
  const riders = new Set(spec.slides?.filter((o) => !along(o) && !o.max && !o.exact).map(key));
  for (const o of spec.leaps ?? []) {
    const hit = along(o);
    if (hit) {
      out.push(hit[1] > 1 ? { ...base, dirs: [hit[0]], jumps: [hit[1]], ...(o.over ? { over: true } : {}) } : { ...base, dirs: [hit[0]], far: 1 });
    } else if (bent.has(key(o))) {
      const [a, b] = [Math.abs(o.dr), Math.abs(o.dc)].sort((x, y) => y - x);
      const all = allEight([a, b]);
      if (!all.every((k) => bent.has(k))) return null;
      all.forEach((k) => bent.delete(k));
      out.push({ ...base, bent: [a, b] });
    }
  }
  if (spec.slidersJump) return null;
  for (const s of spec.slides ?? []) {
    const hit = along(s);
    if (!hit && !s.max && !s.exact) {
      if (!riders.has(key(s))) continue;
      const [a, b] = [Math.abs(s.dr), Math.abs(s.dc)].sort((x, y) => y - x);
      const all = allEight([a, b]);
      if (!all.every((k) => riders.has(k))) return null;
      all.forEach((k) => riders.delete(k));
      out.push({ ...base, bent: [a, b], again: true });
      continue;
    }
    if (!hit || hit[1] !== 1) return null;
    out.push({ ...base, dirs: [hit[0]], far: s.max || "unlimited", ...(s.exact ? { exact: true } : {}), ...(s.hop ? { hop: s.hop } : {}), ...(s.whose ? { whose: s.whose } : {}) });
  }
  return out;
}

/** What a player set in the piece builder. Ways of the same kind are read together, since an L
 *  can be made of four of them. */
function waysOfOptions(all: MoveOption[], fixed: boolean): Way[] | null {
  // Some pieces were saved with a step that had no distance. It goes nowhere.
  const options = all.filter((o) => o.steps.every((s) => s.distance));
  const out: Way[] = [];
  const done = new Set<MoveOption>();
  for (const opt of options) {
    if (done.has(opt)) continue;
    const alike = options.filter((o) => o.kind === opt.kind && o.condition === opt.condition);
    alike.forEach((o) => done.add(o));
    const specs = alike.map(compileOption);
    if (specs.some((c) => c.error)) return null;
    const first = opt.condition === "from-starting-square";
    const together = waysOfSpec({ leaps: specs.flatMap((c) => c.spec.leaps ?? []), slides: specs.flatMap((c) => c.spec.slides ?? []) }, opt.kind, first);
    if (together) {
      // In the order the maker put them.
      const at = (w: Way) => specs.findIndex((c) => waysOfSpec(c.spec, opt.kind, first)?.some((x) => x.far === w.far && x.exact === w.exact && x.over === w.over && x.hop === w.hop && x.whose === w.whose && String(x.jumps) === String(w.jumps) && String(x.bent) === String(w.bent) && x.again === w.again && String(x.dirs) === String(w.dirs)));
      out.push(...together.map((w) => ({ w, at: at(w) })).sort((a, b) => (a.at < 0 ? 99 : a.at) - (b.at < 0 ? 99 : b.at)).map((x) => x.w));
      continue;
    }
    for (const [i, o] of alike.entries()) {
      const ways = waysOfSpec(specs[i].spec, opt.kind, first);
      if (ways) { out.push(...ways); continue; }
      // Part of an L, so the path itself says it best.
      if (fixed || o.steps.some((x) => x.direction.kind === "absolute" && !DIRS.includes(x.direction.dir as Dir) && o.steps.length < 2)) return null;
      const path = o.steps.map((x) => `${x.distance === "unlimited" ? "any distance" : `${x.each ? "up to " : ""}${count(x.distance)}`} ${x.direction.kind === "absolute" ? towards(each(x.direction.dir)) : TURN[x.direction.rel]}`);
      const clear = o.steps.filter((x) => !x.jumps).length;
      out.push({ kind: opt.kind, first, words: `${clear ? "goes" : "jumps"} ${path.join(", then ")}, ${!clear ? "over anything in between" : clear === o.steps.length ? "and pieces in the way block it" : "and pieces can block a part of it"}`, ...(o.again ? { again: true as const } : {}) });
    }
  }
  return out;
}

/** One way made of several steps, as a sentence. `often` is how often it can, for one that rests. */
export const pathInWords = (opt: MoveOption, often?: string): string => {
  if(opt.steps.some(s=>s.stop||s.take)) return `It follows ${opt.steps.map((s,i)=>`step ${i+1}: ${s.distance==="unlimited"?"any distance":count(s.distance)} ${s.direction.kind==="absolute"?towards(each(s.direction.dir)):TURN[s.direction.rel]}${s.jumps?", jumping over pieces":", with a clear path"}${s.stop?", and may stop here":""}${s.take?", and may take here and continue":""}`).join("; ")}.`;
  return waysInWords([opt], false, often).join(" ") || "It has a path of its own.";
};
/** Ways of moving, a sentence for each. */
function waysInWords(options: MoveOption[], fixed: boolean, often?: string): string[] {
  if(options.some(o=>o.steps.some(s=>s.stop||s.take))) return options.map(o=>pathInWords(o, often));
  return join(waysOfOptions(options, fixed) ?? []).map((w) => (often ? sentence(w, fixed).replace(/^It /, `${START_CASE(often)}, it `) : sentence(w, fixed)));
}

function shooting(def: PieceDef): string[] | null {
  const leaps = def.rangedCapture?.spec.leaps ?? [];
  if (!leaps.length) return [];
  // The squares themselves, not how the maker picked them: forward and back and sideways are one line.
  const far = new Map<Dir, number[]>();
  for (const o of leaps) {
    const hit = along(o);
    if (!hit) return null;
    far.set(hit[0], [...new Set([...(far.get(hit[0]) ?? []), hit[1]])].sort((a, b) => a - b));
  }
  const groups = new Map<string, { n: number[]; dirs: Dir[] }>();
  for (const dir of DIRS) {
    const n = far.get(dir);
    if (!n) continue;
    const g = groups.get(String(n)) ?? { n, dirs: [] };
    g.dirs.push(dir);
    groups.set(String(n), g);
  }
  const where = [...groups.values()].map(({ n, dirs }) =>
    `${n.length > 2 && n[0] === 1 && n.at(-1) === n.length ? `up to ${count(n.length)}` : squaresAway(n)} away ${towards(dirs, !def.facesForward)}`);
  const [does, it] = def.fx?.shot === "snowball" ? ["throw a snowball at", "the snowball"] : ["shoot", "the shot"];
  return [`Instead of moving, it can ${does} an enemy ${list(where)}. It stays where it is, and ${it} flies over other pieces.`];
}

/** "a Pawn or a Knight", for the pieces a player's piece can bring in or turn into. */
export const aPiece = (ids: PieceId[]) => list(ids.map((id) => {
  if (id === SELF) return "a copy of itself";
  if (id === TOOK) return "that piece";
  const name = nameOfPiece(id);
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}));

/** "every 3 turns", "once a game". */
export const often = (p: Power) => (p.times ? `${p.times === 2 ? "twice" : "three times"} a game` : p.every === 0 ? "once a game" : `every ${p.every} turns`);
const START_CASE = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** How often and when, up to "it can". */
function whenOf(p: Power): string {
  const often = p.times ? `${p.times === 2 ? "twice" : "three times"} a game, ` : p.every === 0 ? "once a game, " : p.every === 1 ? "" : `every ${p.every} turns, `;
  return START_CASE(`${often}${p.when === "take" ? "when it takes a piece," : p.when === "before" ? "before it moves," : p.when === "after" ? "after it moves," : "instead of moving,"}`);
}
const WAY: Record<string, string> = { orth: "in a straight line", diag: "diagonally", all: "in any direction", fwd: "straight forward", fdiag: "diagonally forward", back: "straight back", bdiag: "diagonally back", side: "sideways", any: "",
  N: "straight forward", S: "straight back", E: "to the right", W: "to the left", NE: "forward and right", NW: "forward and left", SE: "back and right", SW: "back and left" };
const wayWords = (dir?: string) => (dir ?? "").split(",").map((d) => WAY[d]).filter(Boolean).join(", ").replace(/, ([^,]*)$/, " or $1");
const farAway = (min = 1, max?: number) =>
  !max ? (min > 1 ? `${min} or more squares away` : "any distance away")
    : min === max ? `${max === 1 ? "right next to it" : `exactly ${count(max)} away`}` : min === 1 ? `up to ${count(max)} away` : `${min} to ${max} squares away`;
/** Where an ability reaches. */
const reachOf = (p: Power) =>
  p.reach === "near" && (p.min || p.max) ? farAway(p.min, p.max ?? 3)
    : (p.min ?? 1) > 1 && p.reach === "anywhere" ? farAway(p.min)
    : REACHES[p.reach].words;
function fireLines(p: Power): string[] {
  const { max } = p;
  if (p.hits === "ring") return [`${whenOf(p)} it can burst and take every ${p.whose === "both" ? "piece" : "enemy"} ${max === 1 ? "right around it" : `within ${count(max!)} all around it`}${p.whose === "both" ? ", your own too" : ""}. It stays where it is, unharmed. Kings are safe from that, and there has to be an enemy in reach.`];
  const far = p.dir === "any" ? "anywhere on the board" : farAway(p.min, max);
  const where = [far, wayWords(p.dir)].filter(Boolean).join(" ");
  const what = p.hits === "line" ? "every enemy in the line at once" : p.hits === "blast" ? "an enemy and the enemies right beside it" : "an enemy";
  const out = [`${whenOf(p)} it can hit ${what}, ${where}. It stays where it is.`];
  if (p.dir !== "any" && (!max || max > 1)) out.push(p.blocked && p.hits !== "line" ? "Other pieces block it." : "It goes over other pieces.");
  if (!isSteady(p)) out.push("A King is safe from that.");
  return out;
}

/** Where several pieces at once come. */
export const AROUND: Record<string, string> = { orth: "on all 4 sides of it", diag: "on all 4 corners of it", all: "all around it", side: "on both sides of it" };
const aroundWords = (dir?: string) => AROUND[dir ?? "orth"] ?? `next to it, ${wayWords(dir)}`;

/** What one ability does. `fixed` is for a piece that goes the same way on the board for both sides. */
export function abilityInWords(p: Power, fixed = false): string[] {
  const text=bareAbilityInWords(p,fixed);
  const extra=[...(p.moveIds?[`This applies only to ${list(p.moveIds.map(id=>"move "+id.replace(/^move-/,"")))}.`]:[]),...(p.use?[`That extra move is ${list(p.use.map(id=>"move "+id.replace(/^move-/,"")))}.`]:[]),...(p.order?[`Extra action ${p.order}${p.count&&p.count>1?`, ${p.count} times`:""}${p.must?", required before the turn ends":"; optional"}.`]:[])];
  return [...text,...extra];
}
function bareAbilityInWords(p: Power, fixed = false): string[] {
  const some = p.pieces?.length ? aPiece(p.pieces) : null;
  if (!isAction(p)) {
    const whose = p.whose === "self" ? "This piece" : `${p.whose === "both" ? "Pieces of both sides" : "Your own pieces"} beside it`;
    switch (p.does) {
      case "grow": return [`When it takes a piece, it turns into ${some}${p.pieces!.length > 1 ? ". The player picks" : ""}.`];
      case "bite": return [
        !some ? "A piece it takes joins your side instead of leaving the board. It stays where it is."
          : `A piece it takes turns into ${some} on your side, and it stays where it is.`,
        `${p.pieces?.includes(SELF) ? "The new one does the same. " : !some ? "It can't use a power any more. " : ""}A King can't be turned.`,
      ];
      case "leave": return [p.each ? `When it's taken, it leaves ${some} ${aroundWords(p.dir)}, wherever there's room.` : `When it's taken, it leaves ${some} behind.`];
      case "dash": { const said = waysInWords(p.options!, fixed, often(p)); return said.length ? said : [`${START_CASE(often(p))}, it has another way to move.`]; }
      case "along": return [
        `When it moves, ${p.all ? (some ? `${some.replace(/^an? /, "every ").replace(/\ban? /g, "")} beside it comes` : "all your pieces beside it come") : `${some ?? "one of your pieces"} beside it comes`} along${p.near ? "" : p.all ? ", wherever there's room" : ", if there's room"}.`,
        ...(p.near ? ["One with no room on its side gets off on the nearest free square beside it."] : []),
      ];
      case "mirror": if (p.bound) return ["It shares one life with another of its kind on the mirrored square. They make the same move in a mirror, both or neither, and both can take. When one is taken, both are gone.", "Alone, it moves by itself."];
        return [`When it moves, ${some === "a copy of itself" ? "another one of its kind" : (some ?? "your piece")} on the mirrored square makes the same move in a mirror, if there's room.`];
      case "boost": return p.gain === "pierce" ? ["It goes through armor: no front and no armor that breaks stops it."] : p.gain === "prism" ? ["A Prism can't turn it to the other side."] : [`${whose} ${p.gain === "far" ? "shoot 1 square further" : `${p.gain === "shot" ? "can't be shot" : "can't be taken"}${sidesInWords(sidesOf(p))}`}.${p.breaks ? " The first attack from there breaks its armor for good and takes nothing." : ""} That doesn't help a King.`];
      case "burst": return [p.hits === "one" ? "Whatever takes it goes with it. A King is safe from that." : "When it's taken, it blows up with every piece beside it. Kings are safe from that."];
      case "again": return [p.when === "take"
        ? `When it takes a piece, it can ${p.only ? (goesOn(p) ? "take again, as long as it finds something to take" : "take one more") : "move once more"}${goesOn(p) || p.every === 1 && !p.times ? "" : `, ${often(p)}`}.`
        : `After it moves, it can ${p.only ? "take something with a second move" : "move once more"}${p.every === 1 && !p.times ? "" : `, ${often(p)}`}.`];
      case "door": return ["Your own pieces go past it as if it wasn't there."];
    }
    return [];
  }
  if (p.does === "fire") return fireLines(p);
  if (p.does === "castle") {
    const name = p.pieces?.length === 1 && p.pieces[0] !== SELF ? `the ${nameOfPiece(p.pieces[0])}` : "the other piece";
    return [
      `${whenOf(p)} it can go ${count(p.far!)} toward ${some ?? "one of your pieces"} ${p.beside ? "right beside it" : "in line with it"}, and ${name} lands on its other side.`,
      `${p.beside ? "" : "Nothing may stand between them. "}${p.first ? "Neither may have moved before. " : ""}${p.bold ? "It can do that in danger." : "It can't do that in danger, or through it."}`,
    ];
  }
  if (p.does === "throw" && p.pull)
    return [`${whenOf(p)} it can pull ${some ?? (p.whose === "foes" ? "an enemy" : p.whose === "both" ? "any piece" : "one of your pieces")} in line with it, up to ${count(p.far!)} away, right beside it. Nothing may stand between them.`];
  if (p.does === "throw")
    return [`${whenOf(p)} it can throw ${some ?? (p.whose === "foes" ? "an enemy" : p.whose === "both" ? "any piece" : "one of your pieces")} beside it up to ${count(p.far!)} further, over anything. It lands on an empty square.`, ...(p.crush ? ["An enemy that hits the edge of the board on the way is crushed there, and taken."] : [])];
  const { verb, any, after, note } = POWERS[(p as Action).does];
  const lostBy = p.does === "return" && p.whose ? ` that ${p.whose === "both" ? "either" : "the other"} side has lost` : "";
  const what = lostBy ? `${some ?? "a piece"}${lostBy},` : p.does === "become" ? some! : p.does === "swap" && p.whose && !some ? (p.whose === "foes" ? "an enemy" : "any piece")
    : p.all ? (some ? some.replace(/^an? /, "every ").replace(/\ban? /g, "") : p.does === "shield" ? "itself and all your pieces" : "every enemy") : picksPieces((p as Action).does) && some ? some : any;
  const out = [`${whenOf(p)} it can ${[verb, what, p.does !== "become" && picksReach((p as Action).does) && (p.each ? aroundWords(p.dir) : reachOf(p)), after].filter(Boolean).join(" ")}.`];
  if (p.all) out.push("It works on all of them in reach at once.");
  if (p.kings) out.push("Its own King can trade places too.");
  if (p.each) out.push("They come all at once, wherever there's room.");
  if (lostBy) out.push("It comes back on your side.");
  if (p.fell) out.push("It comes back on the square where it fell, when that's empty.");
  if (note) out.push(p.turns ? note.replace(/two turns/i, (x) => { const n = `${["one", "two", "three", "four", "five", "six"][p.turns! - 1]} turn${p.turns === 1 ? "" : "s"}`; return x[0] === "T" ? START_CASE(n) : n; }) : note);
  if (p.gifts) out.push(p.pieces?.length === 1 && p.pieces[0] === SELF ? "The copy can do the same." : "It comes with its own abilities.");
  else if (p.pieces?.includes(SELF) && POWERS[(p as Action).does].brings) out.push("The copy has no power of its own.");
  return out;
}

/** What its abilities do, and what it becomes on the far side. */
export function giftsInWords(def: PieceDef): string[] {
  const out = abilitiesOf(def).flatMap((p) => abilityInWords(p, !def.facesForward)).filter((line, i, all) => all.indexOf(line) === i);
  if (def.promotes?.length) out.push(`When it gets to the far side, it turns into ${aPiece(def.promotes)}.`);
  return out;
}

/** A player's own structure: what it does by standing there. */
function structureInWords(def: PieceDef): string[] {
  return [
    "It never moves.",
    ...(def.special === "prism" ? [def.turnsOnly === "foes" ? "A piece of the other side that stops beside it changes sides. A King doesn't." : "A piece that stops beside it changes sides, whoever it belongs to. A King doesn't."] : []),
    ...giftsInWords(def),
    ...(def.defaultReserve ? [`It waits beside the board. Putting it down is your turn, ${def.inFront ? "right in front of one of your own pieces" : "on any empty square"}.`] : []),
    def.special === "prism" || def.falls === "never" ? "Nothing can take it." : def.falls === "any" ? "It can be taken like any piece." : "It can be taken only from the side or from behind. A Knight can also do it from the front.",
  ];
}

function waysOf(def: PieceDef): Way[] | null {
  const first = def.options?.filter((o) => !o.later);
  if (first?.length) return waysOfOptions(isTrain(def) ? straightOnly(first) : first, !def.facesForward);
  if (def.movement && def.capture) {
    const [go, take] = [waysOfSpec(def.movement, "move-only"), waysOfSpec(def.capture, "capture-only")];
    return go && take ? [...go, ...take] : null;
  }
  return waysOfSpec(def.movement, "move-or-capture");
}

/** The game's own pieces in a few words each, for one line on a phone. */
const SHORT: Record<string, string> = {
  K: "One square in any direction",
  Q: "Any distance, in any direction",
  R: "Any distance in a straight line",
  B: "Any distance diagonally",
  N: "Jumps in an L",
  P: "Goes forward, takes diagonally",
  H: "Up to two king steps a turn",
  G: "A king that goes up to two steps",
  L: "A king that goes up to two steps",
  A: "One square, or a dash of two",
  D: "Flies to any empty square",
  X: "Stays put and blocks the way",
  T: "Trades places with your own pieces",
  M: "Goes one square diagonally",
  S: "A pawn that becomes what it takes",
  J: "Charges up to five squares ahead",
  Z: "Three steps, takes on the third",
  W: "Any distance, on its own color",
  Y: "Never moves, can't be taken",
  E: "Jumps in an L, along with its twin",
  V: "Like a Rook, along with its twin",
};
/** The longest line that fits beside the picture on a small phone. */
const LINE = 36;

/** What a piece does in a few words, to fit one line. A player's own piece says its first
 *  way to move, and "and more" when there are others. */
export function inShort(def: PieceDef): string {
  if (PIECE_LIBRARY[def.id]) return SHORT[def.id] ?? def.name;
  if (def.immobile) {
    const p = abilitiesOf(def)[0];
    return def.special === "prism" ? "Never moves, changes pieces' sides"
      : p?.does === "boost" ? "Never moves, helps what's beside it"
      : p?.does === "door" ? "Never moves, lets its own side past"
      : p && isAction(p) ? `Never moves. ${POWERS[p.does].short}` : "Never moves";
  }
  if (def.special === "pawn") return !def.rangedCapture ? SHORT.P : def.fx?.shot === "snowball" ? "A pawn that throws snowballs" : "A pawn that can also shoot";
  const plain = def.special ? null : waysOf(def), rests = dashesOf(def);
  // One that has to rest after every move says that first.
  const ways = plain?.length || !rests.length ? plain : waysOfOptions(rests[0].p.options!, !def.facesForward);
  if (!ways?.length) return ways && def.rangedCapture ? "Stays put and shoots" : "Tap to see what it does";
  const said = join(ways).map((w) => {
    const to = w.dirs && towards(w.dirs, !def.facesForward);
    const how = w.bent ? (isKnight(w) ? "jumps in an L" : "jumps in a long L")
      : !to ? (w.words?.startsWith("goes") ? "goes along a path" : "jumps along a path")
      : w.hop ? (w.hop === "take" ? `jumps over an enemy ${to} to take it` : w.hop === "through" ? `${w.far === "unlimited" ? "any distance" : `up to ${count(w.far as number)}`} ${to}` : w.hop === "run" ? `runs over enemies ${to}` : `hops over a piece ${to}`)
      : w.jumps ? `${w.over ? "hops" : "jumps"} ${squaresAway(w.jumps)} ${to}`
      : w.far === "unlimited" ? `any distance ${to}`
      : `${w.far === 1 ? "" : w.exact ? "exactly " : "up to "}${count(w.far as number)} ${to}`;
    return w.kind === "capture-only" ? `${how} to take` : how;
  });
  const more = said.length + (rests.length && plain?.length ? 1 : 0) > 1 ? " and more" : "";
  // The first way as it is, or in fewer words, before any other.
  const lead = plain?.length || !rests.length ? said : [`${said[0]}, ${often(rests[0].p)}`];
  const line = lead.flatMap((s) => [s, tight(s)]).map((s) => s + more).find((s) => s.length <= LINE) ?? "Moves in a way of its own";
  return line.charAt(0).toUpperCase() + line.slice(1);
}
const tight = (s: string) => s.replace("in a straight line", "straight").replace("in any direction", "any way").replace(/(straight|diagonally) toward /, "toward ");

/** How a player's own piece moves and captures, one line for each way. Null for the
 *  game's own pieces, which have their own text, and for anything these words can't
 *  describe exactly. */
export function movesInWords(def: PieceDef | undefined): string[] | null {
  if (!def || PIECE_LIBRARY[def.id]) return null;
  if (def.immobile) return def.special && def.special !== "prism" ? null : structureInWords(def);
  // A pawn with a name of its own, and maybe a throw or a shot.
  if (def.special === "pawn") {
    const shots = shooting(def);
    return shots && [...PIECE_LINES.P, ...shots];
  }
  if (def.special) return null;
  const later = def.options?.filter((o) => o.later) ?? [];
  if (later.length) {
    const lines = movesInWords({ ...def, options: def.options!.filter((o) => !o.later) });
    return lines && [...lines, ...later.map((o) => `As its extra move only: ${pathInWords(o).replace(/^It /, "it ")}`)];
  }
  const ways = waysOf(def);
  const shots = shooting(def);
  const gifts = giftsInWords(def), rests = dashesOf(def).map(({ p }) => waysOfOptions(p.options!, !def.facesForward));
  if (!ways || !shots || (!ways.length && !shots.length && !gifts.length)) return null;
  const lines = def.options?.some(o=>o.steps.some(s=>s.stop||s.take)) ? def.options.map(o=>pathInWords(o)) : join(ways).map((w) => sentence(w, !def.facesForward));
  // The ones that rest come right after, and are in the way of the same pieces.
  const own = dashesOf(def).flatMap(({ p }) => abilityInWords(p, !def.facesForward));
  lines.push(...own);
  const joined = [...join(ways), ...rests.flatMap((x) => (x ? join(x) : []))];
  if (joined.some((w) => w.dirs && !w.jumps && !w.exact && !w.hop && !w.each && w.far !== 1))
    lines.push(joined.some((w) => w.jumps || w.hop || w.each || w.bent || w.words) ? "Other pieces block its way, except when it jumps." : "Other pieces block its way.");
  if (joined.some((w) => w.hop === "run")) lines.push("Where it takes everything in its way, only your own pieces, shields and armor stop it.");
  if (isTrebuchet(def)) shots.push("It can capture a Juggernaut or a Barricade from the front.");
  return [...lines, ...facingInWords(def), ...shots, ...gifts.filter((l) => !own.includes(l)), ...(def.royal ? ["It's the king of its side. If it's trapped, the game is over."] : [])];
}

/** " from the front or the left". Nothing for every side. */
export const sidesInWords = (sides: readonly Side[]): string => {
  const has = (s: Side) => sides.includes(s);
  if (sides.length === 4) return "";
  const at = [...(has("F") ? ["the front"] : []), ...(has("L") && has("R") ? ["the sides"] : has("L") ? ["the left"] : has("R") ? ["the right"] : []), ...(has("B") ? ["behind"] : [])];
  return ` from ${list(at)}`;
};

/** How big it is and which way it faces, when that isn't one square and always the other side. */
export function facingInWords(def: PieceDef): string[] {
  const f = facesOf(def), size = sizeOf(def);
  const big = size ? [`It stands on ${SIZE_WORDS[size]}. It takes everything it lands on, and taking any part of it takes all of it.`] : [];
  if (isTrain(def)) return [...big, "It goes straight ahead, back or round a corner, like a train. Forward is the way it last moved."];
  if (!f) return big;
  const far = f.by === 2 ? "a quarter of the way round" : f.by === 1 ? "an eighth of the way round" : "any way";
  return [...big, f.how === "moved" ? "It faces the way it last moved. Forward is wherever it faces."
    : `${f.after ? "After it moves, you can turn it" : "Instead of moving, you can turn it"} ${far}. Forward is wherever it faces.`];
}

/** What any piece does, one idea on a line: ours as we wrote it, a player's worked out from its moves. */
export const pieceLines = (def: PieceDef | undefined): string[] | null =>
  (def && PIECE_LINES[def.id]) ?? movesInWords(def);

const JUGGERNAUT_CASTLE = [
  "It can also castle with a Juggernaut: it jumps 3 squares toward it, and the Juggernaut lands on the 2 squares it crossed.",
  "Neither may have moved, and the squares between them must be empty.",
  "It can't castle out of check or across an attacked square.",
];

/** What a piece's card adds in this game: a King can castle with a Juggernaut, if there is one. */
export const linesHere = (id: PieceId, state: Pick<GameState, "board" | "registry">): string[] | undefined =>
  id === "K" && state.board.some((row) => row.some((p) => p && state.registry[p.id]?.special === "juggernaut")) ? JUGGERNAUT_CASTLE : undefined;

/** As a game starts: what's on the board, and what waits beside it. */
export const startingIds = (d: Design): PieceId[] => [...new Set([
  ...d.placements.map((p) => p.pieceId),
  ...[d.reserves?.w, d.reserves?.b].flatMap((r) => Object.keys(r ?? {}).filter((id) => (r?.[id] ?? 0) > 0)),
])];

/** Pawns, Snowmen. */
const many = (name: string) => (/man$/i.test(name) ? name.replace(/an$/, "en") : `${name}s`);

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** How a game is won, whose move it is and what taking does, where that isn't always the same. */
export function waysToWin(design: Design, all: Record<PieceId, PieceDef> = buildRegistry(design.customPieces)): string[] {
  const rules = design.rules ?? {}, registry = crowned(all, design.rules);
  const name = (id: PieceId) => registry[id]?.name ?? id;
  const kings = (c: "w" | "b") => design.placements.filter((p) => p.color === c && registry[p.pieceId]?.royal).map((p) => p.pieceId);
  const w = kings("w"), b = kings("b"), out: string[] = [];
  const his = (ids: PieceId[]) => (ids.length === 1 ? name(ids[0]) : "king");
  const same = [...w].sort().join() === [...b].sort().join();
  const trap = rules.open ? (x: string) => `Take ${x}, and you win. There's no check: nobody warns you.` : (x: string) => `Trap ${x} so it can't get away, and you win. That's checkmate.`;
  if (rules.lose) out.push("The first side with no pieces left wins. So give yours away.");
  if (w.length && b.length) {
    if (!same) out.push(`White's king is the ${list([...new Set(w)].map(name), "or")}. Black's is the ${list([...new Set(b)].map(name), "or")}.`);
    out.push(trap(`the other side's ${same ? his(w) : "king"}`));
    if (w.length > 1 || b.length > 1) out.push(rules.open ? "A side with more than one king goes on until the last one is taken." : "A side with more than one king has to keep all of them safe.");
  } else if (!rules.lose) {
    if (!w.length && !b.length) out.push("There are no kings. Take everything the other side has, and you win.");
    else {
      const [none, has, ids] = w.length ? ["Black", "White", w] : ["White", "Black", b];
      out.push(trap(`${has}'s ${his(ids)}`), `${none} has no king. ${has} wins by taking all of ${none}'s pieces.`);
    }
  }
  const { goal } = rules;
  if (goal) {
    const who = goal.who === "king" ? "your king" : goal.who === "any" ? "any of your pieces" : `your ${name(goal.who)}`;
    out.push(`You also win when you get ${who} to ${goal.where === "far" ? "the far side of the board" : goal.where === "middle" ? "the middle of the board" : "a marked square"}.`);
  }
  if (rules.checks && !rules.open) out.push(`You also win when you give check ${times(rules.checks)}.`);
  out.push(rules.stuck ? `If you can't move at all, you ${rules.stuck === "wins" ? "win" : "lose"}.` : w.length || b.length ? "If you can't move at all and your king isn't attacked, the game is a draw." : "If you can't move at all, the game is a draw.");
  if (rules.turns) {
    const { w: x, b: y, first } = rules.turns, n = (k: number) => (k === 1 ? "1 move" : `${k} moves`);
    out.push(`${x === y ? `Each side makes ${n(x)} in a turn.` : `White makes ${n(x)} in a turn, and Black makes ${n(y)}.`}${first && first < x ? ` White's very first turn is ${n(first)}.` : ""}${rules.open ? "" : " Giving check ends the turn."}`);
  }
  if (rules.mustTake) out.push("If you can take something, you have to.");
  if (rules.keep) out.push("What you take is yours. Put it down on an empty square later, in place of a move.");
  if (rules.blast) out.push(`Whatever is taken blows up, with the piece that took it and everything around it but pawns.${rules.open ? "" : " Kings are safe from it."}`);
  return out;
}

/** What to add to "Your move" in a game like that: moves left in this turn, or having to take. */
export function moveNote(state: GameState): string {
  const { rules, left } = state;
  const turn = rules?.turns && left && movesPer(rules, state.turn) > 1 ? (left === 1 ? ", the last of this turn" : `, ${left} left this turn`) : "";
  return turn + (rules?.mustTake && !state.pendingHand && allLegalMoves(state).some(takes) ? (turn ? ". You have to take" : ", and you have to take") : "");
}
/** What stands beside a player's name in a game that counts checks. */
export const checksNote = (state: GameState, color: "w" | "b"): string | undefined =>
  state.rules?.checks && state.checks ? `${state.checks[color]} of ${state.rules.checks} checks` : undefined;

/** The rules of a whole game that a new player would ask about. */
export function rulesInWords(design: Design): string[] {
  const registry = buildRegistry(design.customPieces);
  const name = (id: PieceId) => registry[id]?.name ?? id;
  const out: string[] = waysToWin(design, registry);
  if (isShaped(design)) out.push("Some squares are cut out of this board. No piece can stand there. A piece that slides stops at the gap, and a piece that jumps goes over it.");
  const jugg = canCastleJuggernaut(design);
  if (canCastle(design)) out.push("You can castle, as in normal chess.");
  else if (!jugg && design.placements.some((p) => p.pieceId === "K")) out.push("There's no castling in this game.");
  if (jugg) out.push(`The ${name("K")} can castle with a ${name("J")}: he jumps 3 squares toward it, and it lands on the 2 squares he crossed. Neither may have moved, and the squares between them must be empty.`);
  const pawns = [...new Set(design.placements.map((p) => p.pieceId))]
    .filter((id) => ["pawn", "shapeshifter"].includes(registry[id]?.special ?? ""))
    .sort((a, b) => +(b === "P") - +(a === "P"));
  if (pawns.length) {
    const into = promotionOptionsFor({ registry, startingPieceIds: startingIds(design) }).map(name);
    if (into.length) out.push(`${list(pawns.map((id) => many(name(id))), "and")} that reach ${isShaped(design) ? "the last square ahead of them" : "the far end"} turn into another piece: ${list(into)}.`);
  }
  for (const id of new Set([...Object.keys(design.reserves?.w ?? {}), ...Object.keys(design.reserves?.b ?? {})])) {
    const [w, b] = [design.reserves.w?.[id] ?? 0, design.reserves.b?.[id] ?? 0];
    if (!registry[id] || (!w && !b)) continue;
    const some = (n: number) => `${n} ${name(id)}${n > 1 ? "s" : ""}`;
    const who = w === b ? `Each side keeps ${some(w)}` : list([w && `White keeps ${some(w)}`, b && `Black keeps ${some(b)}`].filter((x): x is string => !!x), "and");
    out.push(`${who} off the board. Putting one down is your turn.`);
  }
  return out;
}

/** "an 8×8 board" */
export const aBoard = (rows: number, cols: number) => `${[8, 11].includes(rows) ? "an" : "a"} ${rows}×${cols} board`;
