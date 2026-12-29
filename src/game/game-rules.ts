/**
 * What a game changes about winning, turns and taking. A design keeps only what isn't the normal way,
 * so every game made before this has no rules at all and plays as it always did.
 */
import type { Board, Color, Design, GameRules, GameState, Piece, PieceDef, PieceId, Square } from "./types";
import { sizeOf } from "./big";
import { onFarSide } from "./board";

export const MAX_TURNS = 3;
export const MAX_CHECKS = 9;
/** The most of one kind that can wait beside the board. */
export const MAX_HELD = 16;
export const otherSide = (c: Color): Color => (c === "w" ? "b" : "w");

/** How many moves a side has in a turn. */
export const movesPer = (rules: GameRules | undefined, color: Color) => rules?.turns?.[color] ?? 1;

/** Only for pieces that can be driven into a corner: nothing that stands still, and no half of a pair. */
export const canBeKing = (d: PieceDef | undefined): boolean =>
  !!d && !d.immobile && !["prism", "portal", "juggernaut", "shadowKnight", "twinTower", "pawn", "shapeshifter"].includes(d.special ?? "") && d.id !== "J" && d.id !== "E" && d.id !== "V" && !sizeOf(d);

/** Walls, Prisms and other things that never move don't keep a side in the game. */
export const counts = (d: PieceDef | undefined): boolean => !!d && !d.immobile && d.special !== "prism";

/** The pieces of this game with the crown where its maker put it. */
export function crowned(registry: Record<PieceId, PieceDef>, rules: GameRules | undefined): Record<PieceId, PieceDef> {
  if (!rules?.royals) return registry;
  const kings = new Set(rules.royals), out: Record<PieceId, PieceDef> = {};
  for (const [id, d] of Object.entries(registry)) out[id] = !!d.royal === kings.has(id) ? d : { ...d, royal: kings.has(id) };
  return out;
}

/** The squares one side has to get to. */
export function goalsFor(design: Pick<Design, "squares" | "rules">, board: Board, color: Color): Square[] {
  const where = design.rules?.goal?.where, out: Square[] = [];
  if (!where) return out;
  if (where === "marked") return (design.squares ?? []).filter((s) => s.is === "goal" && (!s.for || s.for === color) && board[s.r]?.[s.c] !== undefined).map(({ r, c }) => ({ r, c }));
  const rows = board.length, cols = board[0].length;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (board[r][c] === undefined) continue;
      const mid = Math.abs(2 * r - rows + 1) <= 1 && Math.abs(2 * c - cols + 1) <= 1;
      if (where === "middle" ? mid : onFarSide(board, { r, c }, color)) out.push({ r, c });
    }
  return out;
}

export type Goal = Color | "both";
/** Where a star goes on the board. A whole far side needs none: the rules say it. */
export function goalMarks(goals: { w: Square[]; b: Square[] } | undefined, rules: GameRules | undefined): Map<string, Goal> {
  const out = new Map<string, Goal>();
  if (!goals || !rules?.goal || rules.goal.where === "far") return out;
  for (const c of ["w", "b"] as const) for (const s of goals[c]) out.set(`${s.r},${s.c}`, out.has(`${s.r},${s.c}`) ? "both" : c);
  return out;
}

/** Rules of games people know, to start from. */
export const KNOWN_RULES: { name: string; rules: GameRules }[] = [
  { name: "King of the Hill", rules: { goal: { who: "king", where: "middle" } } },
  { name: "Three-check", rules: { checks: 3 } },
  { name: "Losing chess", rules: { royals: [], lose: true, mustTake: true, stuck: "wins" } },
  { name: "Crazyhouse", rules: { keep: true } },
  { name: "Atomic chess", rules: { open: true, blast: true } },
  { name: "Two moves each", rules: { turns: { w: 2, b: 2, first: 1 } } },
  { name: "King race", rules: { goal: { who: "king", where: "far" } } },
];

/** The rules of a design after one kind of piece became another. */
export function rulesFor(rules: GameRules | undefined, from: PieceId, to: PieceId[]): GameRules | undefined {
  if (!rules || !to.length) return rules;
  return {
    ...rules,
    ...(rules.royals?.includes(from) ? { royals: [...rules.royals.filter((x) => x !== from), ...to] } : {}),
    ...(rules.goal?.who === from ? { goal: { ...rules.goal, who: to[0] } } : {}),
  };
}

/** What a game's rules add to the position it starts from. */
export function rulesAtStart(design: Design, board: Board, registry: Record<PieceId, PieceDef>, reserves: GameState["reserves"]): Partial<GameState> {
  const { rules } = design, out: Partial<GameState> = {};
  for (const color of ["w", "b"] as const)
    if (!board.some((row) => row.some((p) => p?.color === color && registry[p.id]?.royal)) && piecesLeft({ board, registry, reserves }, color)) out.kingless = { ...out.kingless, [color]: true };
  if (!rules) return out;
  out.rules = rules;
  if (rules.goal) out.goals = { w: goalsFor(design, board, "w"), b: goalsFor(design, board, "b") };
  if (rules.turns) out.left = Math.min(rules.turns.first ?? movesPer(rules, "w"), movesPer(rules, "w"));
  if (rules.checks) out.checks = { w: 0, b: 0 };
  return out;
}

export function piecesLeft(s: Pick<GameState, "board" | "registry" | "reserves">, color: Color): boolean {
  return s.board.some((row) => row.some((p) => p?.color === color && counts(s.registry[p.id]))) ||
    Object.entries(s.reserves[color] ?? {}).some(([id, n]) => n > 0 && counts(s.registry[id]));
}

const runs = (s: GameState, p: Piece): boolean => {
  const who = s.rules!.goal!.who;
  return who === "any" ? counts(s.registry[p.id]) : who === "king" ? !!s.registry[p.id]?.royal : p.id === who;
};

export type RuledEnd = "goal" | "checks" | "no-pieces" | "lost-all";

/** Who has won by a rule of this game, before anybody looks at the moves. The side that just moved comes
 *  first when both have what it takes. */
export function ruledWinner(s: GameState): { winner: Color; how: RuledEnd } | null {
  const now = s.turn, last = otherSide(now), { rules } = s;
  if (rules?.goal && s.goals)
    for (const c of [last, now]) if (s.goals[c].some(({ r, c: x }) => { const p = s.board[r]?.[x]; return p?.color === c && runs(s, p); })) return { winner: c, how: "goal" };
  if (rules?.checks && s.checks) for (const c of [last, now]) if (s.checks[c] >= rules.checks) return { winner: c, how: "checks" };
  if (rules?.lose) {
    for (const c of [last, now]) if (!piecesLeft(s, c)) return { winner: c, how: "lost-all" };
  } else if (s.kingless) for (const c of [now, last]) if (s.kingless[c] && !piecesLeft(s, c)) return { winner: otherSide(c), how: "no-pieces" };
  return null;
}

/** The rules as they're saved: nothing in them that is the normal way, and nothing at all when none is left. */
export function tidyRules(r: GameRules | undefined): GameRules | undefined {
  if (!r) return undefined;
  const out: GameRules = {};
  if (r.royals) out.royals = [...new Set(r.royals)].sort();
  for (const k of ["open", "lose", "mustTake", "keep", "blast"] as const) if (r[k]) out[k] = true;
  if (r.goal) out.goal = { who: r.goal.who, where: r.goal.where };
  // Where a king can be taken there is no check to count.
  if (r.checks && r.checks > 0 && !r.open) out.checks = r.checks;
  if (r.stuck) out.stuck = r.stuck;
  if (r.turns && (r.turns.w > 1 || r.turns.b > 1)) out.turns = { w: r.turns.w, b: r.turns.b, ...(r.turns.first && r.turns.first < r.turns.w ? { first: r.turns.first } : {}) };
  return Object.keys(out).length ? out : undefined;
}
export function withRules(d: Design, rules: GameRules | undefined): Design {
  const { rules: _, ...rest } = d, kept = tidyRules(rules);
  return kept ? { ...rest, rules: kept } : rest;
}

const whole = (n: unknown, from: number, to: number) => Number.isInteger(n) && (n as number) >= from && (n as number) <= to;
/** How it was won, as the game ends. */
export const wonHow = (how: RuledEnd | "stuck"): string =>
  ({ goal: "Got there first.", checks: "That was the last check needed.", "no-pieces": "Everything is taken.", "lost-all": "All pieces are gone, and here that wins.", stuck: "No moves left." })[how];

/** Why rules sent by someone else can't be used, or null. */
export function rulesProblem(d: Partial<Design>): string | null {
  const r = d.rules as GameRules | undefined | null;
  if (r === undefined || r === null) return null;
  const known = ["royals", "open", "lose", "goal", "checks", "stuck", "turns", "mustTake", "keep", "blast"];
  const fine = typeof r === "object" && !Array.isArray(r) && Object.keys(r).every((k) => known.includes(k)) &&
    (r.royals === undefined || (Array.isArray(r.royals) && r.royals.length <= 20 && r.royals.every((x) => typeof x === "string" && x.length <= 80))) &&
    (["open", "lose", "mustTake", "keep", "blast"] as const).every((k) => r[k] === undefined || r[k] === true) &&
    (r.goal === undefined || (!!r.goal && typeof r.goal.who === "string" && r.goal.who.length <= 80 && ["far", "middle", "marked"].includes(r.goal.where))) &&
    (r.checks === undefined || whole(r.checks, 1, MAX_CHECKS)) &&
    (r.stuck === undefined || r.stuck === "loses" || r.stuck === "wins") &&
    (r.turns === undefined || (!!r.turns && whole(r.turns.w, 1, MAX_TURNS) && whole(r.turns.b, 1, MAX_TURNS) && (r.turns.first === undefined || whole(r.turns.first, 1, MAX_TURNS))));
  return fine ? null : "This game's rules can't be read.";
}
