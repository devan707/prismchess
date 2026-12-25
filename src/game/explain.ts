/** The rules in plain words, worked out from the pieces themselves. Nobody writes
 *  these lines, so they can't be wrong or out of date, and every player's piece has them. */
import { compileOption, type MoveOption, type RangedAttackOption, type StepDirAbs, type StepDirRel } from "./customMovement";
import { promotionOptionsFor } from "./moves";
import { buildRegistry, PIECE_LIBRARY } from "./pieces";
import type { Design, MovementSpec, Offset, PieceDef, PieceId } from "./types";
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
export const list = (words: string[], and = "or") => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} ${and} ${words.at(-1)}`);
function towards(dirs: Dir[]): string {
  let left = [...new Set(dirs)];
  const out: string[] = [];
  for (const [set, words] of PHRASES) {
    if (left.length && set.every((d) => left.includes(d))) {
      out.push(words);
      left = left.filter((d) => !set.includes(d));
    }
  }
  return list(out);
}

const count = (n: number) => (n === 1 ? "1 square" : `${n} squares`);
const TURN: Record<StepDirRel, string> = { same: "further on", "perp-cw": "to its right", "perp-ccw": "to its left", "any-perp": "to either side" };

type Kind = MoveOption["kind"];
interface Way { kind: Kind; first: boolean; dirs?: Dir[]; far?: number | "unlimited"; jumps?: boolean; words?: string }

function sentence(w: Way): string {
  let how = w.words ?? "";
  if (w.dirs) {
    const to = towards(w.dirs);
    how = w.jumps ? `jumps exactly ${count(w.far as number)} ${to}, over anything in between`
      : w.far === "unlimited" ? `goes any distance ${to}`
      : w.far === 1 ? `goes 1 square ${to}`
      : `goes up to ${count(w.far as number)} ${to}`;
  }
  const only = w.kind === "move-only" ? ", but it can't capture that way" : w.kind === "capture-only" ? ", but only to capture" : "";
  const line = `${w.first ? "from the square it starts on, it " : "it "}${how}${only}.`;
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Ways that differ only in direction become one: forward right and forward left are "diagonally forward". */
function join(ways: Way[]): Way[] {
  const out: Way[] = [];
  for (const w of ways) {
    const same = w.dirs && out.find((o) => o.dirs && o.kind === w.kind && o.first === w.first && o.far === w.far && o.jumps === w.jumps);
    if (same) same.dirs = [...same.dirs!, ...w.dirs!];
    else out.push({ ...w });
  }
  return out;
}

const KNIGHT = "1,2|1,-2|-1,2|-1,-2|2,1|2,-1|-2,1|-2,-1".split("|").sort().join("|");
const isKnight = (leaps: Offset[] = []) => leaps.map((o) => `${o.dr},${o.dc}`).sort().join("|") === KNIGHT;
const LEAP = "jumps in an L like a Knight: 2 squares straight, then 1 to the side";

function wayOf(opt: MoveOption): Way | null {
  const base = { kind: opt.kind, first: opt.condition === "from-starting-square" };
  const made = compileOption(opt);
  if (made.error) return null;
  if (isKnight(made.spec.leaps) && !made.spec.slides?.length) return { ...base, words: LEAP };
  const [s, ...more] = opt.steps;
  if (s.direction.kind !== "absolute") return null;
  if (!more.length) {
    // The game counts "any distance, over pieces" as one square.
    const far = s.distance === "unlimited" && s.jumps ? 1 : s.distance;
    return { ...base, dirs: each(s.direction.dir), far, jumps: s.jumps && far !== 1 };
  }
  const path = opt.steps.map((x) => `${count(x.distance as number)} ${x.direction.kind === "absolute" ? towards(each(x.direction.dir)) : TURN[x.direction.rel]}`);
  return { ...base, words: `jumps ${path.join(", then ")}, over anything in between` };
}

/** Older pieces have finished squares and lines, not steps. */
function waysOfSpec(spec: MovementSpec | undefined, kind: Kind): Way[] | null {
  if (!spec) return [];
  const out: Way[] = [];
  const base = { kind, first: false };
  let leaps = spec.leaps ?? [];
  if (isKnight(leaps)) { out.push({ ...base, words: LEAP }); leaps = []; }
  const along = (o: Offset): [Dir, number] | null => {
    const n = Math.max(Math.abs(o.dr), Math.abs(o.dc));
    const dir = DIRS.find((d) => AT[d].dr * n === o.dr && AT[d].dc * n === o.dc);
    return n && dir ? [dir, n] : null;
  };
  for (const o of leaps) {
    const hit = along(o);
    if (!hit) return null;
    out.push({ ...base, dirs: [hit[0]], far: hit[1], jumps: hit[1] > 1 });
  }
  if (spec.slidersJump) return null;
  for (const s of spec.slides ?? []) {
    const hit = along(s);
    if (!hit || hit[1] !== 1) return null;
    out.push({ ...base, dirs: [hit[0]], far: s.max || "unlimited", jumps: false });
  }
  return out;
}

function shooting(def: PieceDef): string[] | null {
  const leaps = def.rangedCapture?.spec.leaps ?? [];
  if (!leaps.length) return [];
  const bands = (def as { __rangedSource?: { options?: RangedAttackOption[] } }).__rangedSource?.options;
  let where: string[];
  if (bands?.length) {
    where = bands.map((b) => `${b.minDistance === b.maxDistance ? count(b.minDistance) : `${b.minDistance} to ${count(b.maxDistance)}`} away ${towards(each(b.direction))}`);
  } else {
    const ways = waysOfSpec({ leaps }, "capture-only");
    if (!ways || ways.some((w) => !w.dirs)) return null;
    where = join(ways).map((w) => `${count(w.far as number)} away ${towards(w.dirs!)}`);
  }
  return [`Instead of moving, it can shoot an enemy ${list(where)}. It stays where it is, and the shot flies over other pieces.`];
}

function waysOf(def: PieceDef): Way[] | null {
  if (def.options?.length) {
    const all = def.options.map(wayOf);
    return all.some((w) => !w) ? null : (all as Way[]);
  }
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
  T: "With any piece of its own side",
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
  if (def.immobile) return "Never moves";
  const ways = def.special ? null : waysOf(def);
  if (!ways?.length) return ways && def.rangedCapture ? "Stays put and shoots" : "Tap to see what it does";
  const said = join(ways).map((w) => {
    const to = w.dirs && towards(w.dirs);
    const how = !to ? (w.words === LEAP ? "jumps in an L" : "jumps along a path")
      : w.jumps ? `jumps ${count(w.far as number)} ${to}`
      : w.far === "unlimited" ? `any distance ${to}`
      : `${w.far === 1 ? "" : "up to "}${count(w.far as number)} ${to}`;
    return w.kind === "capture-only" ? `${how} to take` : how;
  });
  const more = said.length > 1 ? " and more" : "";
  const line = said.map((s) => s + more).find((s) => s.length <= LINE) ?? "Moves in a way of its own";
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** How a player's own piece moves and captures, one line for each way. Null for the
 *  game's own pieces, which have their own text, and for anything these words can't
 *  describe exactly. */
export function movesInWords(def: PieceDef | undefined): string[] | null {
  if (!def || PIECE_LIBRARY[def.id] || def.special || def.immobile) return null;
  const ways = waysOf(def);
  const shots = shooting(def);
  if (!ways || !shots || (!ways.length && !shots.length)) return null;
  const joined = join(ways);
  const lines = joined.map(sentence);
  // Before 1.2 "up" was the same way for both sides, so forward means nothing exact.
  if (!def.facesForward && [...lines, ...shots].some((l) => /forward|back|sideways|the right|the left|its right|its left|either side/.test(l))) return null;
  if (joined.some((w) => w.dirs && !w.jumps && w.far !== 1))
    lines.push(joined.some((w) => w.jumps || w.words) ? "Other pieces block its way, except when it jumps." : "Other pieces block its way.");
  return [...lines, ...shots, ...(def.royal ? ["It's the king of its side. If it's trapped, the game is over."] : [])];
}

/** As a game starts: what's on the board, and what waits beside it. */
const startingIds = (d: Design): PieceId[] => [...new Set([
  ...d.placements.map((p) => p.pieceId),
  ...[d.reserves?.w, d.reserves?.b].flatMap((r) => Object.keys(r ?? {}).filter((id) => (r?.[id] ?? 0) > 0)),
])];

/** The rules of a whole game that a new player would ask about. */
export function rulesInWords(design: Design): string[] {
  const registry = buildRegistry(design.customPieces);
  const name = (id: PieceId) => registry[id]?.name ?? id;
  const royal = (c: "w" | "b") => design.placements.find((p) => p.color === c && registry[p.pieceId]?.royal)?.pieceId;
  const [w, b] = [royal("w"), royal("b")];
  const out: string[] = [];
  if (w && w === b) out.push(`Trap the other side's ${name(w)} so it can't get away, and you win. That's checkmate.`);
  else if (w && b) out.push(`White's king is the ${name(w)}. Black's is the ${name(b)}. Trap the other side's so it can't get away, and you win. That's checkmate.`);
  out.push("If you can't move at all and your king isn't attacked, the game is a draw.");
  const jugg = canCastleJuggernaut(design);
  if (canCastle(design)) out.push("You can castle, as in normal chess.");
  else if (!jugg && design.placements.some((p) => p.pieceId === "K")) out.push("There's no castling in this game.");
  if (jugg) out.push(`The ${name("K")} can castle with a ${name("J")}: he jumps 3 squares toward it, and it lands on the 2 squares he crossed. Neither may have moved, and the squares between them must be empty.`);
  const pawns = ["P", "S"].filter((id) => design.placements.some((p) => p.pieceId === id));
  if (pawns.length) {
    const into = promotionOptionsFor({ registry, startingPieceIds: startingIds(design) }).map(name);
    if (into.length) out.push(`${list(pawns.map((id) => `${name(id)}s`), "and")} that reach the far end turn into another piece: ${list(into)}.`);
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
