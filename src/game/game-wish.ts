/**
 * What the Wizard makes of a wish for a whole game: a board, who stands where, and new pieces in the
 * same sentences that the piece maker uses.
 *
 * He answers with rows of pieces. `checkGame` turns that into a game the rules know, or says what's
 * wrong with it, so that he can put it right. Nothing he says is used without it.
 */
import { validateDesign } from "./design";
import { allLegalMoves, inCheck } from "./moves";
import { buildRegistry, PIECE_LIBRARY } from "./pieces";
import { gameStatus, initialStateFromDesign, applyMove, startProblem } from "./rules";
import { BRINGABLE, build, linesOf, plainLine, type Line } from "./sentences";
import { MAX_SIDE, MIN_SIDE, withSquares } from "./squares";
import type { Design, Color, PieceDef, PieceId, Placement, SquareRule } from "./types";
import { checkSpell, vocabulary } from "./wish";

export interface GameSpell {
  name: string;
  about?: string;
  design: Design;
  /** The part of the wish the game can't do yet, in the player's words. */
  missing?: string;
}

/** New pieces in one game. */
export const MAX_NEW = 6;
const KINGS: PieceId[] = ["K", "G", "L"];
/** The game's own pieces that he can put on a board. A Juggernaut needs a twin beside it, so that one is placed by hand. */
export const STOCK: PieceId[] = [...KINGS, ...BRINGABLE];

const about = (id: PieceId) => `${id} ${PIECE_LIBRARY[id].name}: ${PIECE_LIBRARY[id].description}`;
/** The pieces and what they do, and every sentence for a new one. */
export const gameVocabulary = () => `The game's own pieces, by id:
${STOCK.map(about).join("\n")}

The sentences for new pieces, and what each word can be:
${vocabulary()}`;

/** Pieces that are on this board already and that he isn't told about otherwise. */
export const alsoOn = (d: Design) => [...new Set(d.placements.map((p) => p.pieceId))].filter((id) => PIECE_LIBRARY[id] && !STOCK.includes(id)).map(about).join("\n");

/** The format, in words. */
export const GAME_FORMAT = `{"name": a short name for the game, "about": one or two short, plain sentences on how it's different from chess, "size": [rows, columns],
"rows": White's pieces, the row nearest White first. Each row has one id per column, "" for an empty square. Leave out the empty rows after them,
"black": Black's rows the same way, the row nearest Black first, columns in the same order as White's. null when Black mirrors White,
"beside": {id: how many each side can put down during the game} or null, "gone": [[row, column]] squares cut out of the board, counted from 1, row 1 nearest White, or null,
"pieces": [{"id": "n1", "name": one to three words, "structure": true or false, "look": the picture from the list that fits it best, "king": true only if it takes the king's place, "lines": [{"k": kind, "v": {word: value}}]}],
"missing": the part of the wish the game can't do, in the player's own words, or null}`;

/** The pictures he picked for new pieces, by the piece's name. */
export function looksPicked(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of list((raw as { pieces?: unknown } | null)?.pieces)) {
    const p = x as { name?: unknown; look?: unknown } | null, name = words(p?.name, 40), look = words(p?.look, 40);
    if (name && look) out[name] = look;
  }
  return out;
}

type Raw = { name?: unknown; about?: unknown; size?: unknown; rows?: unknown; black?: unknown; beside?: unknown; gone?: unknown; pieces?: unknown; missing?: unknown };
const words = (x: unknown, n: number) => (typeof x === "string" && x.trim() ? x.trim().replace(/\s+/g, " ").slice(0, n) : undefined);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
/** The same new piece gets the same id wherever the answer is read. */
const ownId = (name: string, i: number, taken: Set<string>) => {
  let h = 7;
  for (const ch of `${name}:${i}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let id = "";
  do id = "u:" + (h++ >>> 0).toString(36).padStart(6, "0").slice(-6); while (taken.has(id));
  return id;
};

/** A game from an answer that may hold anything, or in words why it can't be played. `was` is the game it changes. */
export function checkGame(raw: unknown, was?: Design): GameSpell | string {
  const r = raw as Raw | null;
  if (!r || typeof r !== "object") return "The answer isn't a game.";
  const [rows, cols] = list(r.size).map(Number);
  if (![rows, cols].every((n) => Number.isInteger(n) && n >= MIN_SIDE && n <= MAX_SIDE)) return `The board has to be ${MIN_SIDE} to ${MAX_SIDE} squares each way.`;
  if (cols > rows) return "The board can't be wider than it is tall.";

  // ── The pieces ──
  const had = new Map((was?.customPieces ?? []).map((d) => [d.id, d]));
  const ids = new Map<string, PieceId>(Object.keys(PIECE_LIBRARY).map((id) => [id, id]));
  for (const id of had.keys()) ids.set(id, id);
  const made = new Map<PieceId, PieceDef>(had), taken = new Set<string>(had.keys());
  let fresh = 0;
  for (const [i, x] of list(r.pieces).entries()) {
    const p = x as { id?: unknown; name?: unknown; structure?: unknown; king?: unknown; lines?: unknown } | null;
    const key = words(p?.id, 40);
    if (!key || PIECE_LIBRARY[key]) continue;
    const old = had.get(key), name = words(p!.name, 40) ?? old?.name ?? "New piece";
    // Sent back without its sentences: it stays as it is.
    if (old && !Array.isArray(p!.lines)) { made.set(key, { ...old, name }); continue; }
    const spell = checkSpell({ structure: p!.structure === true, lines: list(p!.lines) }, old ? linesOf(old).lines : []);
    if (!spell) return `The new piece ${name} has no sentences that work.`;
    if (!old && ++fresh > MAX_NEW) return `A game can have ${MAX_NEW} new pieces at most.`;
    const id = old ? key : ownId(name, i, taken);
    taken.add(id); ids.set(key, id);
    const { royal: _r, options: _o, rangedCapture: _c, abilities: _a, power: _p, promotes: _t, immobile: _i, special: _s, falls: _f, turnsOnly: _u, defaultReserve: _d, __rangedSource: _q, ...keep } = (old ?? {}) as Partial<PieceDef> & { __rangedSource?: unknown };
    made.set(id, {
      glyph: "♟", emoji: true, facesForward: true, description: "", builtinCustom: false, ...keep, id, name,
      ...build(spell.lines, spell.structure),
      ...(p!.king === true && !spell.structure ? { royal: true } : {}),
    } as PieceDef);
  }

  // ── Who stands where ──
  const placements: Placement[] = [], on = new Set<string>();
  const put = (side: unknown, color: Color): string | null => {
    for (const [i, row] of list(side).entries()) {
      const its = list(row).map((x) => (typeof x === "string" ? x.trim() : ""));
      if (!its.some(Boolean)) continue;
      const who = color === "w" ? "White's" : "Black's";
      if (its.length !== cols) return `${who} row ${i + 1} has ${its.length} squares, and the board is ${cols} wide.`;
      const at = color === "w" ? i : rows - 1 - i;
      if (i >= rows) return `${who} pieces don't fit on ${rows} rows.`;
      for (const [c, x] of its.entries()) {
        if (!x) continue;
        const id = ids.get(x);
        if (!id) return `There's no piece "${x.slice(0, 20)}".`;
        if (on.has(`${at},${c}`)) return "White and Black stand on the same squares. Use fewer rows, or a taller board.";
        on.add(`${at},${c}`);
        placements.push({ r: at, c, pieceId: id, color });
      }
    }
    return null;
  };
  const wrong = put(r.rows, "w") ?? put(Array.isArray(r.black) && r.black.length ? r.black : r.rows, "b");
  if (wrong) return wrong;

  const beside: Record<PieceId, number> = {};
  for (const [x, n] of Object.entries((r.beside && typeof r.beside === "object" ? r.beside : {}) as Record<string, unknown>)) {
    const id = ids.get(x), many = Math.min(10, Math.floor(Number(n)));
    if (id && many > 0 && !KINGS.includes(id) && !made.get(id)?.royal) beside[id] = many;
  }
  const used = new Set<PieceId>([...placements.map((p) => p.pieceId), ...Object.keys(beside)]);
  // A new structure that's nowhere yet waits beside the board, the way its sentence says.
  for (const d of made.values()) if (d.defaultReserve && !used.has(d.id) && !had.has(d.id)) { beside[d.id] = d.defaultReserve; used.add(d.id); }

  const gone = list(r.gone).flatMap((x): SquareRule[] => {
    const [a, b] = list(x).map(Number);
    return Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= rows && b >= 1 && b <= cols && !on.has(`${a - 1},${b - 1}`) ? [{ r: a - 1, c: b - 1, is: "gone" }] : [];
  });
  if (gone.length > (rows * cols) / 2) return "Too many squares are cut out of the board.";

  // Pieces that other pieces name stay too.
  const named = JSON.stringify([...made.values()].filter((d) => used.has(d.id)));
  const looks = Object.fromEntries(Object.entries(was?.art?.looks ?? {}).filter(([id]) => used.has(id)));
  const { looks: _l, ...rest } = was?.art ?? {};
  const art = { ...rest, ...(Object.keys(looks).length ? { looks } : {}) };
  const design = withSquares<Design>({
    rows, cols, placements, reserves: { w: { ...beside }, b: { ...beside } },
    customPieces: [...made.values()].filter((d) => used.has(d.id) || (had.has(d.id) && named.includes(`"${d.id}"`))),
    ...(Object.keys(art).length ? { art } : {}),
  }, gone);
  const problem = gameProblem(design);
  if (problem) return problem;
  return { name: words(r.name, 60) ?? "New game", about: words(r.about, 300), design, missing: words(r.missing, 300) };
}

/** Why a game can't be played, or is over before it starts. */
export function gameProblem(design: Design): string | null {
  const wrong = validateDesign(design, buildRegistry(design.customPieces)) ?? startProblem(design);
  if (wrong) return wrong;
  const start = initialStateFromDesign(design);
  for (const [c, who] of [["w", "White"], ["b", "Black"]] as const) if (inCheck(start, c)) return `${who}'s king is under attack before the first move.`;
  for (const m of allLegalMoves(start)) {
    const after = applyMove(start, m), s = gameStatus(after);
    if (s.kind === "checkmate" || s.kind === "royal-loss") return "The game can be over with the very first move.";
  }
  return null;
}

/** A game in the same format, so he can change it. */
export function gameAsAnswer(d: Design, name: string, about?: string) {
  const side = (color: Color) => {
    const mine = d.placements.filter((p) => p.color === color), near = (r: number) => (color === "w" ? r : d.rows - 1 - r);
    const out = Array.from({ length: Math.max(0, ...mine.map((p) => near(p.r) + 1)) }, () => Array<string>(d.cols).fill(""));
    for (const p of mine) out[near(p.r)][p.c] = p.pieceId;
    return out;
  };
  const rows = side("w"), black = side("b"), beside = Object.fromEntries(Object.entries(d.reserves?.w ?? {}).filter(([, n]) => n > 0));
  return {
    name, about: about ?? "", size: [d.rows, d.cols], rows, black: JSON.stringify(rows) === JSON.stringify(black) ? null : black,
    beside: Object.keys(beside).length ? beside : null,
    gone: d.squares?.length ? d.squares.map((s) => [s.r + 1, s.c + 1]) : null,
    pieces: d.customPieces.map((p) => {
      const { lines, structure } = linesOf(p);
      // Something older or drawn step by step can't be said in his sentences. He can use it, and leaves it as it is.
      const plain = lines.length > 0 && !lines.some((l) => l.k === "path" || l.k === "kept");
      return { id: p.id, name: p.name, structure, ...(p.royal ? { king: true } : {}), ...(plain ? { lines: lines.map(({ k, v }) => ({ k, v })) } : { does: lines.map((l: Line) => plainLine(l, { name: p.name })).join(" ") }) };
    }),
  };
}
