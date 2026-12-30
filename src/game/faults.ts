/** What the Gatekeeper sends back: a shared piece or game with a fault that can be shown, not argued
 *  about. Each fault says what's wrong and what to change. A game that's only one-sided or dull is no
 *  fault. No server parts in here, so tests run all of it. */
import { validateDesign } from "./design";
import { withoutSpares } from "./design-key";
import { allLegalMoves, pseudoMovesFrom } from "./moves";
import { abilitiesOf } from "./powers";
import { applyMove, gameStatus, initialStateFromDesign, startProblem } from "./rules";
import { isStandardChess, standardDesign } from "./standard";
import type { Color, Design, PieceDef, Placement } from "./types";

export type FaultCode = "copy" | "still" | "broken" | "start" | "first-move" | "standard";
export interface Fault {
  code: FaultCode;
  /** What's wrong, in one sentence. */
  says: string;
  /** What to change so it can be shared. */
  fix: string;
}

const NORMAL = { K: "King", Q: "Queen", R: "Rook", B: "Bishop", N: "Knight", P: "Pawn" } as const;
type Normal = keyof typeof NORMAL;
const NORMAL_IDS = Object.keys(NORMAL) as Normal[];

/** What a piece may have and still be a normal piece with another name and picture. Anything else
 *  on it, such as an ability, a size or a way of facing, makes it a piece of its own. */
const ONLY_LOOKS = new Set<string>([
  "id", "name", "glyph", "emoji", "imageUrl", "look", "fx", "movement", "capture", "options", "facesForward",
  "promotes", "royal", "canBePromoted", "defaultReserve", "description", "movementSummary", "pointsOverride",
  // What the piece maker keeps for itself: how the piece was written, and a shot that's switched off.
  "__lines", "__rangedSource", "builtinCustom",
]);
const hasMore = (def: PieceDef) =>
  abilitiesOf(def).length > 0 ||
  Object.entries(def).some(([k, v]) => !ONLY_LOOKS.has(k) && v !== undefined && v !== null && v !== false && !(Array.isArray(v) && !v.length));

/** Boards to try a piece on: where it stands, and who else is there. Blockers and things to take sit
 *  at every distance and in every direction, so two pieces that differ anywhere differ here. */
const AT: { r: number; c: number }[] = [{ r: 4, c: 3 }, { r: 0, c: 0 }, { r: 7, c: 7 }, { r: 6, c: 4 }, { r: 1, c: 4 }, { r: 3, c: 0 }];
const OTHERS: [number, number, Color][][] = [
  [],
  [[2, 1, "b"], [4, 6, "b"], [6, 5, "b"], [1, 3, "b"], [5, 2, "b"], [3, 4, "b"], [5, 5, "b"], [2, 4, "b"], [6, 1, "w"], [4, 0, "w"], [7, 3, "w"], [2, 5, "w"], [3, 3, "w"]],
  [[2, 3, "b"], [2, 5, "b"], [5, 3, "b"], [5, 5, "b"], [2, 1, "b"], [5, 1, "b"], [5, 6, "b"], [2, 6, "b"], [3, 4, "w"], [4, 4, "w"]],
  [[2, 4, "b"], [5, 4, "b"], [2, 0, "w"], [5, 7, "w"], [2, 3, "w"], [5, 5, "w"]],
  [[3, 2, "b"], [3, 4, "b"], [5, 2, "b"], [5, 4, "b"], [5, 3, "b"], [4, 4, "b"], [2, 3, "w"], [4, 1, "w"], [6, 2, "b"], [2, 2, "b"], [1, 1, "b"], [5, 5, "b"], [7, 5, "b"], [0, 5, "b"], [2, 4, "b"]],
];

/** Everywhere a piece can go from every try, as one text. Two pieces with the same text move alike. */
function reach(id: string, custom: PieceDef[], second = false): string {
  const out: string[] = [];
  for (const color of ["w", "b"] as const) for (const at of second ? SECOND[color] : AT) for (const others of OTHERS) {
    const placements: Placement[] = [
      { ...at, color, pieceId: id },
      ...others.filter(([r, c]) => r !== at.r || c !== at.c).map(([r, c, side]) => ({ r, c, color: (color === "w" ? side : side === "w" ? "b" : "w") as Color, pieceId: "R" })),
    ];
    const state = initialStateFromDesign({ rows: 8, cols: 8, placements, reserves: { w: {}, b: {} }, customPieces: custom } as Design);
    state.turn = color;
    out.push([...new Set(pseudoMovesFrom(state, at).map((m) => `${m.to.r},${m.to.c}${m.captured ? "x" : ""}`))].sort().join(" "));
  }
  return out.join("|");
}
/** A pawn's first step is longer only from its own second row, and a player's piece has it from wherever
 *  it starts. So those two are compared where both have it. */
const SECOND: Record<Color, { r: number; c: number }[]> = { w: [{ r: 1, c: 4 }, { r: 1, c: 0 }], b: [{ r: 6, c: 4 }, { r: 6, c: 7 }] };
let normalReach: Record<Normal, string> | undefined;
let pawnReach: string | undefined;
const sameSet = (a: string[] | undefined, b: string[]) => !!a && a.length === b.length && b.every((x) => a.includes(x));

/** The normal piece it moves exactly like, if it's nothing more than that. */
export function copyOf(def: PieceDef): Normal | null {
  if (hasMore(def)) return null;
  normalReach ??= Object.fromEntries(NORMAL_IDS.map((id) => [id, reach(id, [])])) as Record<Normal, string>;
  let its: string;
  try { its = reach(def.id, [def]); } catch { return null; }
  let like = NORMAL_IDS.find((id) => id !== "P" && normalReach![id] === its);
  if (!like) {
    pawnReach ??= reach("P", [], true);
    if (reach(def.id, [def], true) === pawnReach) like = "P";
  }
  if (!like) return null;
  // A pawn that stays a pawn at the far end, or turns into something else there, is its own piece.
  if (like === "P" && !sameSet(def.promotes, ["Q", "R", "B", "N"])) return null;
  if (like !== "P" && def.promotes?.length) return null;
  // A Bishop the game is lost with is its own piece. So is one that steps like a King and can be lost
  // like any other: chess variants know that one as the Mann.
  if (!!def.royal !== (like === "K")) return null;
  return like;
}

const a = (word: string) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

/** What's wrong with a piece that's shared by itself, or null. */
export function pieceFault(def: PieceDef): Fault | null {
  const like = copyOf(def);
  if (like) return {
    code: "copy",
    says: `It moves exactly like ${a(NORMAL[like])}, so it isn't a new piece yet.`,
    fix: "Change how it moves, or give it an ability. Then it can be shared.",
  };
  if (!hasMore(def)) {
    let still = false;
    try { still = !reach(def.id, [def]).replace(/\|/g, ""); } catch { still = false; }
    if (still) return { code: "still", says: "It can't move and can't do anything.", fix: "Give it a way to move, or an ability." };
  }
  return null;
}

const SIDE: Record<Color, string> = { w: "White", b: "Black" };

/** What's wrong with a shared game, or null. */
export function gameFault(design: Design): Fault | null {
  let d: Design;
  try {
    d = withoutSpares({ ...design, reserves: { w: design.reserves?.w ?? {}, b: design.reserves?.b ?? {} }, customPieces: design.customPieces ?? [] });
    const start = initialStateFromDesign(d);
    const broken = validateDesign(d, start.registry);
    if (broken) return { code: "broken", says: broken, fix: "Open it in Create, fix that, and share it again." };
    const stuck = startProblem(d);
    if (stuck) return { code: "start", says: stuck, fix: "Open it in Create and change the starting position." };
    for (const m of allLegalMoves(start)) {
      const st = gameStatus(applyMove(start, m));
      if ((st.kind === "won" || st.kind === "checkmate" || st.kind === "royal-loss") && st.winner === "w")
        return { code: "first-move", says: `${SIDE.w} can win with the very first move.`, fix: "Change the starting position or the way to win, so Black gets to play." };
    }
  } catch {
    // A game the engine can't even set up is for a person to look at, not for a verdict here.
    return null;
  }
  if (onlyNewNames(d)) return {
    code: "standard",
    says: "It plays exactly like normal chess. Only names or pictures are different.",
    fix: "Change a piece, the board or a rule. For normal chess with your own pictures, pick a chess set under Looks.",
  };
  return null;
}

/** Normal chess, once every piece that only copies a normal one is that normal one again. */
function onlyNewNames(d: Design): boolean {
  if (d.rows !== 8 || d.cols !== 8 || d.squares?.length || d.rules) return false;
  const swap = new Map<string, string>();
  for (const p of d.customPieces ?? []) {
    const like = copyOf(p);
    if (!like) return false;
    swap.set(p.id, like);
  }
  return isStandardChess({ ...standardDesign(), placements: d.placements.map((p) => ({ ...p, pieceId: swap.get(p.pieceId) ?? p.pieceId })), reserves: d.reserves });
}

/** How it reads to its maker, with the Gatekeeper's name on it. */
export const faultLine = (f: Fault) => `${f.says} ${f.fix}`;
