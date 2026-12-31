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
import { refit } from "./placing";
import { gameStatus, initialStateFromDesign, applyMove, startProblem } from "./rules";
import { BRINGABLE, build, FAR_END, isWay, linesOf, MAX_WAYS, plainLine, START_WAYS, type Line } from "./sentences";
import { stepsSaid } from "./spell-extras";
import { MAX_CHECKS, MAX_TURNS, withRules } from "./game-rules";
import { goneSquares, MAX_SIDE, MIN_SIDE, withSquares } from "./squares";
import { MAX_NEW } from "./limits";
import type { Design, Color, GameRules, GameState, PieceDef, PieceId, Placement, SquareRule } from "./types";
import { checkSpell, FX_WORDS, partsWords, undone, vocabulary } from "./wish";

export interface GameSpell {
  name: string;
  about?: string;
  design: Design;
  /** The part of the wish the game can't do yet, in the player's words. */
  missing?: string;
  /** What the names he gave to new pieces stand for. */
  ids: Map<string, PieceId>;
  /** How many pieces he made up for it. Each takes shards. */
  fresh: number;
}

const MAX_BESIDE = 16;
/** Whether his sentences can say all of a piece. Something older, or a path only the form knows, he can use but not change. */
const sayable = (d: PieceDef) => {
  const { lines } = linesOf(d);
  return lines.length > 0 && lines.filter(isWay).length <= MAX_WAYS && !lines.some((l) => l.k === "kept" || (l.k === "path" && !stepsSaid(l.steps ?? [])));
};
const KINGS: PieceId[] = ["K", "G", "L"];
/** The game's own pieces that he can put on a board. A Juggernaut needs a twin beside it, so that one is placed by hand. */
export const STOCK: PieceId[] = [...KINGS, ...BRINGABLE];

const about = (id: PieceId) => `${id} ${PIECE_LIBRARY[id].name}: ${PIECE_LIBRARY[id].description}`;
/** The pieces and what they do, and every sentence for a new one. */
export const gameVocabulary = () => `The game's own pieces, by id:
${STOCK.map(about).join("\n")}

The sentences for new pieces, and what each word can be:
${vocabulary()}

How a new piece's attacks look and sound, "fx":
${FX_WORDS}`;

/** Pieces that are on this board already and that he isn't told about otherwise. */
export const alsoOn = (d: Design) => [...new Set(d.placements.map((p) => p.pieceId))].filter((id) => PIECE_LIBRARY[id] && !STOCK.includes(id)).map(about).join("\n");

/** The format, in words. */
export const GAME_FORMAT = `{"name": a short name for the game, "about": one or two short, plain sentences on how it's different from chess, "size": [rows, columns],
"rows": White's pieces as a list of rows, the row nearest White first. Each row is a list with one id per column, "" for an empty square. Normal chess is [["R","N","B","Q","K","B","N","R"],["P","P","P","P","P","P","P","P"]], and a King in the middle of an empty row of 5 is ["","","K","",""]. Leave out the empty rows after them,
"black": Black's rows the same way, the row nearest Black first, columns in the same order as White's. null when Black mirrors White. The ids are the same for both sides, and Black's pieces never go in "rows",
"side": "same" when both armies start at White's end, side by side: "black" counts from there too, and nobody stands on the same square. Otherwise leave it out,
"beside": {id: how many White can put down during the game} or null, "besideBlack": Black's the same way, or null when Black has the same, "gone": [[row, column]] squares cut out of the board, counted from 1, row 1 nearest White, or null,
"rules": null when it's won and played like normal chess, or only what's different:
  {"win": "mate" trap the king, "take" nobody has to answer a check and taking the king wins, "all" there are no kings and taking everything wins, "lose" there are no kings, a K is a piece like any other, and whoever loses everything first wins,
  "kings": "many" when a side has more than one king (then every K, G, L and new piece with "king": true counts. With "win" "take" all of them have to be taken, with "mate" trapping one is enough), "white" or "black" when only that side has a king and the other plays until all of its pieces are gone,
  "goal": {"who": "king", "any" or an id, "where": "far" the last row ahead, "middle" the middle squares, or [[row, column]] squares, or {"white": [[row, column]], "black": [[row, column]]}} getting there wins as well,
  "checks": giving check this many times wins as well,
  "stuck": "loses" or "wins" for whoever has no move left. Normally that's a draw,
  "turns": [White's moves in a turn, Black's] 1 to ${MAX_TURNS}, "first": White's moves in the very first turn when that's fewer,
  "mustTake": true when whoever can take has to, "keep": true when what you take is yours to put down later, "blast": true when whatever is taken blows up with everything around it but pawns}. "lose" needs "mustTake" to be any fun,
"pieces": [{"id": "n1", "name": one to three words, "structure": true or false, "look": the picture from the list that fits it best, "fx": {part: value} or null, "king": true only if it takes the king's place, "lines": [{"k": kind, "v": {word: value}}]}]. A sentence can name another new piece by its id. A piece that others only put down or turn into has to be here too, and nowhere on the board. One of the game's own pieces can wear another picture: {"id": "R", "look": the picture}. It keeps its own name, also in "about",
"parts": [...]}
${partsWords('"board", "pieces", "beside", "rules", "look", "name"')}`;

/** The game's own pieces do only what they do. When he gives one of them an ability it hasn't got, it's a
 *  new piece under its old letter, wherever that letter stands. Otherwise he'd promise what nobody gets. */
function lettersOfHis(raw: unknown): unknown {
  const r = raw as Raw | null, own = (k: unknown) => typeof k === "string" && !isWay({ k } as Line);
  const more = list(r?.pieces).filter((x) => {
    const p = x as { id?: unknown; lines?: unknown } | null, id = typeof p?.id === "string" ? p.id : "", its = list(p?.lines);
    // The normal six have no ability at all, and an Archer and a Dragon shoot. The others' own powers have no sentence, so those stay.
    const plain = !!START_WAYS[id], shoots = /^[AD]$/.test(id) && its.some((l) => isWay(l as Line));
    return (plain || shoots) && its.some((l) => { const s = l as { k?: unknown; v?: { when?: unknown } } | null; return own(s?.k) && !(shoots && s!.k === "attack") && !(id === "P" && s!.k === "change" && s!.v?.when === "end"); });
  }).map((x) => (x as { id: string }).id);
  if (!more.length || list(r!.pieces).filter((x) => !PIECE_LIBRARY[(x as { id?: string } | null)?.id ?? ""]).length + more.length > MAX_NEW) return raw;
  const to = (id: string) => (more.includes(id.trim()) ? `own${id.trim()}` : id);
  const rows = (x: unknown): unknown => (Array.isArray(x) ? x.map(rows) : typeof x === "string" ? x.split(",").map(to).join(",") : x);
  const beside = (x: unknown) => (x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([id, n]) => [to(id), n])) : x);
  const goal = (r!.rules as RawRules | null)?.goal as { who?: unknown } | undefined;
  return {
    ...r, rows: rows(r!.rows), black: rows(r!.black), beside: beside(r!.beside), besideBlack: beside(r!.besideBlack),
    ...(typeof goal?.who === "string" ? { rules: { ...(r!.rules as object), goal: { ...goal, who: to(goal.who) } } } : {}),
    pieces: list(r!.pieces).map((x) => {
      const p = x as { id: string; name?: unknown; lines?: unknown } | null;
      if (!p || !more.includes(p.id)) return x;
      // He says what's new about it. How it goes, and its name, are what they were.
      const def = PIECE_LIBRARY[p.id], its = list(p.lines), goes = its.some((l) => isWay(l as Line)) ? [] : START_WAYS[p.id];
      const ends = p.id === "P" && !its.some((l) => (l as Line | null)?.v?.when === "end") ? [FAR_END()] : [];
      return { ...p, id: to(p.id), name: words(p.name, 40) ?? def.name, lines: [...goes, ...its, ...ends], ...(KINGS.includes(p.id) ? { king: true } : {}) };
    }),
  };
}

/** The pictures he picked: for new pieces by the piece's name, for the game's own by their id. */
export function looksPicked(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of list((lettersOfHis(raw) as { pieces?: unknown } | null)?.pieces)) {
    const p = x as { id?: unknown; name?: unknown; look?: unknown } | null, id = words(p?.id, 40), name = id && PIECE_LIBRARY[id] ? id : words(p?.name, 40), look = words(p?.look, 40);
    if (name && look) out[name] = look;
  }
  return out;
}

type Raw = { name?: unknown; about?: unknown; size?: unknown; rows?: unknown; black?: unknown; side?: unknown; beside?: unknown; besideBlack?: unknown; gone?: unknown; pieces?: unknown; missing?: unknown; parts?: unknown; rules?: unknown };
const words = (x: unknown, n: number) => (typeof x === "string" && x.trim() ? x.trim().replace(/\s+/g, " ").slice(0, n) : undefined);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
/** The rows of one side. He may also send them as one long list, or each row as a line of text. */
function rowsOf(raw: unknown, cols: number): unknown[] {
  const all = typeof raw === "string" ? raw.split(/[\n;/]/) : list(raw);
  if (!all.length || !all.every((x) => x === null || typeof x === "string")) return all;
  if (all.some((x) => typeof x === "string" && x.includes(","))) return all.map((x) => String(x ?? "").split(","));
  return Array.from({ length: Math.ceil(all.length / cols) }, (_, i) => all.slice(i * cols, (i + 1) * cols));
}
/** The same new piece gets the same id wherever the answer is read. */
const ownId = (name: string, i: number, taken: Set<string>) => {
  let h = 7;
  for (const ch of `${name}:${i}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let id = "";
  do id = "u:" + (h++ >>> 0).toString(36).padStart(6, "0").slice(-6); while (taken.has(id));
  return id;
};

type RawRules = { win?: unknown; kings?: unknown; goal?: unknown; checks?: unknown; stuck?: unknown; turns?: unknown; first?: unknown; mustTake?: unknown; keep?: unknown; blast?: unknown };
/** The rules in his answer that make sense, and the squares they need on the board. */
function rulesFrom(raw: unknown, ids: Map<string, PieceId>): { rules: GameRules; goals: SquareRule[]; many: boolean; only?: Color } {
  const r = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as RawRules;
  const rules: GameRules = {}, goals: SquareRule[] = [], between = (x: unknown, a: number, b: number) => { const n = Math.floor(Number(x)); return x !== null && x !== true && n >= a ? Math.min(n, b) : undefined; };
  const cells = (x: unknown, side?: Color) => { for (const y of list(x)) { const [a, b] = list(y).map(Number); if (Number.isInteger(a) && Number.isInteger(b)) goals.push({ r: a - 1, c: b - 1, is: "goal", ...(side ? { for: side } : {}) }); } };
  if (r.win === "take") rules.open = true;
  if (r.win === "all" || r.win === "lose") rules.royals = [];
  if (r.win === "lose") rules.lose = true;
  const g = (r.goal && typeof r.goal === "object" ? r.goal : null) as { who?: unknown; where?: unknown } | null;
  if (g) {
    const said = words(g.who, 40), who = said === "any" || said === "king" || !said ? said : ids.get(said);
    const at = g.where as { white?: unknown; black?: unknown } | string | unknown[] | undefined;
    if (Array.isArray(at)) cells(at); else if (at && typeof at === "object") { cells(at.white, "w"); cells(at.black, "b"); }
    const where = at === "far" || at === "middle" ? at : goals.length ? "marked" : undefined;
    if (where) rules.goal = { who: (rules.royals && (!who || who === "king")) || (said && !who) ? "any" : who ?? "king", where };
  }
  if (!rules.open && !rules.royals) rules.checks = between(r.checks, 1, MAX_CHECKS);
  if (r.stuck === "loses" || r.stuck === "wins") rules.stuck = r.stuck;
  const [w, b] = list(r.turns).map((x) => between(x, 1, MAX_TURNS) ?? 1);
  if (w || b) rules.turns = { w: w ?? 1, b: b ?? w ?? 1, first: between(r.first, 1, MAX_TURNS) };
  for (const k of ["mustTake", "keep", "blast"] as const) if (r[k] === true) rules[k] = true;
  return { rules, goals: rules.goal?.where === "marked" ? goals : [], many: r.kings === "many", only: rules.royals ? undefined : r.kings === "white" ? "w" : r.kings === "black" ? "b" : undefined };
}

/** One of the game's own pieces under a small letter, with nothing new about it. */
const stockInSmall = (x: unknown) => { const p = x as { id?: unknown; lines?: unknown } | null; return typeof p?.id === "string" && p.id.length === 1 && !PIECE_LIBRARY[p.id] && !!PIECE_LIBRARY[p.id.toUpperCase()] && !list(p.lines).length; };

/** A game from an answer that may hold anything, or in words why it can't be played. `was` is the game it changes. */
export function checkGame(raw: unknown, was?: Design): GameSpell | string {
  const r = lettersOfHis(raw) as Raw | null;
  if (!r || typeof r !== "object") return "The answer isn't a game.";
  const [rows, cols] = list(r.size).map(Number);
  if (![rows, cols].every((n) => Number.isInteger(n) && n >= MIN_SIDE && n <= MAX_SIDE)) return `The board has to be ${MIN_SIDE} to ${MAX_SIDE} squares each way.`;

  // ── The pieces ──
  const had = new Map((was?.customPieces ?? []).map((d) => [d.id, d]));
  const ids = new Map<string, PieceId>(Object.keys(PIECE_LIBRARY).map((id) => [id, id]));
  for (const id of had.keys()) ids.set(id, id);
  const made = new Map<PieceId, PieceDef>(had), taken = new Set<string>(had.keys());
  // Every new piece has its id first, so that they can name each other.
  const also = new Map<string, string>([...had.keys()].map((id) => [id, id]));
  for (const [i, x] of list(r.pieces).entries()) {
    const p = x as { id?: unknown; name?: unknown } | null, key = words(p?.id, 40);
    if (!key || PIECE_LIBRARY[key] || ids.has(key)) continue;
    // "r" is how many people write Black's Rook.
    if (stockInSmall(x)) { ids.set(key, key.toUpperCase()); continue; }
    const id = ownId(words(p!.name, 40) ?? "New piece", i, taken);
    taken.add(id); ids.set(key, id); also.set(key, id);
  }
  const names = new Set([...had.values()].map((d) => d.name.toLowerCase())), added: PieceId[] = [];
  let fresh = 0, missing = undone(r.parts) ?? words(r.missing, 300);
  for (const x of list(r.pieces)) {
    const p = x as { id?: unknown; name?: unknown; structure?: unknown; king?: unknown; lines?: unknown; fx?: unknown } | null;
    const key = words(p?.id, 40);
    if (!key || PIECE_LIBRARY[key] || stockInSmall(x)) continue;
    const old = had.get(key), name = words(p!.name, 40) ?? old?.name ?? "New piece";
    // Sent back without its sentences: it stays as it is.
    if (old && !Array.isArray(p!.lines)) { made.set(key, { ...old, name }); continue; }
    // He was only told what it does, in words. What he makes of that would lose something.
    if (old && !sayable(old)) { made.set(key, { ...old, name }); missing ??= `Change ${old.name}`; continue; }
    const spell = checkSpell({ structure: p!.structure === true, lines: list(p!.lines), fx: p!.fx }, old ? linesOf(old).lines : [], also);
    if (!spell) return `The new piece ${name} has no sentences that work.`;
    if (!old && ++fresh > MAX_NEW) return `A game can have ${MAX_NEW} new pieces at most.`;
    const id = ids.get(key)!;
    // One that was there already and only came back under a new id isn't new.
    if (!old && !names.has(name.toLowerCase())) added.push(id);
    const { royal: _r, options: _o, rangedCapture: _c, abilities: _a, power: _p, promotes: _t, immobile: _i, special: _s, falls: _f, turnsOnly: _u, faces: _w, size: _z, defaultReserve: _d, inFront: _n, __rangedSource: _q, ...keep } = (old ?? {}) as Partial<PieceDef> & { __rangedSource?: unknown };
    made.set(id, {
      glyph: "♟", emoji: true, facesForward: true, description: "", builtinCustom: false, ...keep, id, name,
      ...build(spell.lines, spell.structure),
      ...(p!.king === true && !spell.structure ? { royal: true } : {}),
      ...(spell.fx ? { fx: { ...old?.fx, ...spell.fx } } : {}),
    } as PieceDef);
  }

  // ── Who stands where ──
  const placements: Placement[] = [], on = new Set<string>();
  // Both at White's end. When they'd stand on each other, Black starts in the rows behind.
  const same = r.side === "same" && rowsOf(r.black, cols).length > 0, held = (row: unknown, c: number) => { const x = list(row)[c]; return typeof x === "string" && !!x.trim(); };
  const above = same && rowsOf(r.black, cols).some((row, i) => list(row).some((_, c) => held(row, c) && held(rowsOf(r.rows, cols)[i], c))) ? rowsOf(r.rows, cols).length : 0;
  const put = (side: unknown, color: Color): string | null => {
    const all = rowsOf(side, cols), full = all.some((x) => list(x).length * 2 >= cols);
    for (const [i, row] of all.entries()) {
      let its = list(row).map((x) => (typeof x === "string" ? x.trim() : ""));
      // A row that came out too short on a new board stands in the middle.
      if (!was && full && its.length < cols) { const left = Math.floor((cols - its.length) / 2); its = Array.from({ length: cols }, (_, c) => its[c - left] ?? ""); }
      if (!its.some(Boolean)) continue;
      const who = color === "w" ? "White's" : "Black's";
      if (its.length !== cols) return `${who} row ${i + 1} has ${its.length} squares, and the board is ${cols} wide.`;
      const at = color === "w" ? i : same ? (above ? above + all.length - 1 - i : i) : rows - 1 - i;
      if (i + (color === "b" ? above : 0) >= rows) return `${who} pieces don't fit on ${rows} rows.`;
      for (const [c, x] of its.entries()) {
        if (!x) continue;
        const id = ids.get(x) ?? (PIECE_LIBRARY[x.toUpperCase()] ? x.toUpperCase() : undefined);
        if (!id) return `There's no piece "${x.slice(0, 20)}".`;
        if (on.has(`${at},${c}`)) return "White and Black stand on the same squares. Use fewer rows, or a taller board.";
        on.add(`${at},${c}`);
        placements.push({ r: at, c, pieceId: id, color });
      }
    }
    return null;
  };
  // Now and then he writes down the whole board in "rows", Black's side too.
  const all = rowsOf(r.rows, cols), some = (row: unknown) => list(row).some((x) => typeof x === "string" && x.trim());
  const gap = all.length === rows ? all.findIndex((row, i) => i > 0 && !some(row) && some(all[i - 1])) : -1, both = gap > 0 && all.slice(gap).some(some);
  const theirs = rowsOf(r.black, cols).length ? r.black : both ? all.slice(gap).reverse() : r.rows;
  const wrong = put(both ? all.slice(0, gap) : r.rows, "w") ?? put(theirs, "b");
  if (wrong) return wrong;
  const { rules, goals, many, only } = rulesFrom(r.rules, ids);
  // Then the last row ahead is the same one for both.
  if (same && rules.goal?.where === "far") { rules.goal = { ...rules.goal, where: "marked" }; for (let c = 0; c < cols; c++) goals.push({ r: rows - 1, c, is: "goal" }); }
  // One king on each side: the one nearest the middle of its first row, a normal one before any other.
  const royal = (id: PieceId) => KINGS.includes(id) || !!made.get(id)?.royal;
  const mid = Math.floor(cols / 2), crowned = new Map<PieceId, PieceId>();
  for (const color of rules.royals ? [] : (["w", "b"] as const)) {
    if (only && only !== color) continue;
    const home = color === "w" ? 0 : same ? (above ? above + rowsOf(r.black, cols).length - 1 : 0) : rows - 1, its = placements.filter((p) => p.color === color), kings = its.filter((p) => royal(p.pieceId));
    if (!its.length) continue;
    if (!kings.length) {
      const there = its.find((p) => p.r === home && p.c === mid);
      if (there) there.pieceId = "K"; else { placements.push({ r: home, c: mid, pieceId: "K", color }); on.add(`${home},${mid}`); }
    }
    if (kings.length < 2 || many) continue;
    const far = (p: Placement) => (p.pieceId === "K" ? 0 : KINGS.includes(p.pieceId) ? 100 : 200) + Math.abs(p.r - home) * 5 + Math.abs(p.c - mid);
    const [king, ...rest] = [...kings].sort((a, b) => far(a) - far(b));
    // The others are the same piece without a crown. A normal king's double is the King's Hand.
    for (const p of rest) if (KINGS.includes(p.pieceId)) p.pieceId = "H";
    const own = made.get(king.pieceId);
    if (own && rest.some((p) => p.pieceId === own.id)) {
      if (!crowned.has(own.id)) {
        const id = ownId("King", crowned.size, taken);
        taken.add(id); crowned.set(own.id, id); made.set(id, { ...own, id, name: "King" });
      }
      king.pieceId = crowned.get(own.id)!;
    }
  }
  if (!many) for (const id of new Set([...crowned.keys(), ...placements.filter((p) => KINGS.includes(p.pieceId)).flatMap((k) => placements.filter((p) => p.color === k.color && made.get(p.pieceId)?.royal).map((p) => p.pieceId))]))
    made.set(id, { ...made.get(id)!, royal: false });
  // A side that is to play without one: its kings are the only pieces that count as such, by name.
  if (only) rules.royals = [...new Set(placements.filter((p) => p.color === only && royal(p.pieceId)).map((p) => p.pieceId))];

  const waiting = (from: unknown) => {
    const out: Record<PieceId, number> = {};
    for (const [x, n] of Object.entries((from && typeof from === "object" ? from : {}) as Record<string, unknown>)) {
      const id = ids.get(x), many = Math.min(MAX_BESIDE, Math.floor(Number(n)));
      if (id && many > 0 && !KINGS.includes(id) && !made.get(id)?.royal) out[id] = many;
    }
    return out;
  };
  const w = waiting(r.beside), b = r.besideBlack && typeof r.besideBlack === "object" ? waiting(r.besideBlack) : { ...w };
  const used = new Set<PieceId>([...placements.map((p) => p.pieceId), ...Object.keys(w), ...Object.keys(b)]);
  // Pieces that other pieces put down or turn into are in the game too.
  const naming = (d: PieceDef) => { const its = JSON.stringify({ ...d, id: "", needs: undefined }); return [...made.keys()].filter((id) => its.includes(`"${id}"`)); };
  const named = new Set<PieceId>();
  const follow = (id: PieceId) => { for (const x of made.has(id) ? naming(made.get(id)!) : []) if (!used.has(x) && !named.has(x)) { named.add(x); follow(x); } };
  [...used].forEach(follow);
  // A new structure that's nowhere yet waits beside the board, the way its sentence says.
  for (const d of made.values()) if (d.defaultReserve && !used.has(d.id) && !named.has(d.id) && !had.has(d.id)) { w[d.id] = b[d.id] = d.defaultReserve; used.add(d.id); }
  // The player's own pieces that waited off the board still do.
  const stood = new Set(was?.placements.map((p) => p.pieceId));
  const stays = (id: PieceId) => used.has(id) || named.has(id) || (had.has(id) && !stood.has(id));

  const gone = list(r.gone).flatMap((x): SquareRule[] => {
    const [a, b] = list(x).map(Number);
    return Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= rows && b >= 1 && b <= cols && !on.has(`${a - 1},${b - 1}`) ? [{ r: a - 1, c: b - 1, is: "gone" }] : [];
  });
  if (gone.length > (rows * cols) / 2) return "Too many squares are cut out of the board.";

  const looks = Object.fromEntries(Object.entries(was?.art?.looks ?? {}).filter(([id]) => used.has(id)));
  const { looks: _l, ...rest } = was?.art ?? {};
  const art = { ...rest, ...(Object.keys(looks).length ? { looks } : {}) };
  const stars = goals.filter((s) => s.r >= 0 && s.r < rows && s.c >= 0 && s.c < cols && !gone.some((x) => x.r === s.r && x.c === s.c));
  const design = withRules(refit(withSquares<Design>({
    rows, cols, placements, reserves: { w, b },
    customPieces: [...made.values()].filter((d) => stays(d.id)),
    ...(Object.keys(art).length ? { art } : {}),
  }, [...gone, ...stars])), rules);
  const problem = gameProblem(design);
  if (problem) return problem;
  // He may not have noticed that a side has only one.
  const crowns = (["w", "b"] as const).map((c) => placements.filter((p) => p.color === c && royal(p.pieceId)).length);
  const more = (many && Math.max(...crowns) > 1) || rules.royals ? undefined : list(r.parts).map((x) => String(list(x)[0] ?? "")).find((x) => /\b(two|three|four|[2-9]|second|more|extra) (extra )?kings?\b/i.test(x));
  if (more) missing ??= more.slice(0, 100);
  return { name: words(r.name, 60) ?? "New game", about: honest(words(r.about, 300), missing), design, missing, ids: also, fresh: added.filter(stays).length };
}

/** What he says about a game, without the sentences on what it can't do: they'd be read as its rules. */
export function honest(said: string | undefined, missing: string | undefined): string | undefined {
  if (!said || !missing) return said;
  const plain = (t: string) => new Set((t.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.replace(/(.{3})(ing|ed|es|s)$/, "$1")).filter((w) => !COMMON.has(w)));
  const not = plain(missing);
  return (said.match(/[^.!?]+[.!?]*/g) ?? []).map((line) => line.trim()).filter((line) => ![...plain(line)].some((w) => not.has(w))).join(" ") || undefined;
}
const COMMON = new Set("game,piece,chess,board,with,that,this,each,side,where,when,then,them,they,white,black,player,make,play,normal,every,only,like,from,have,other,more,must".split(","));

/** Why a game can't be played, or is over before it starts. */
export function gameProblem(design: Design): string | null {
  const wrong = validateDesign(design, buildRegistry(design.customPieces)) ?? startProblem(design);
  if (wrong) return wrong;
  const start = initialStateFromDesign(design);
  for (const [c, who] of [["w", "White"], ["b", "Black"]] as const) if (inCheck(start, c)) return `${who}'s king is under attack before the first move.`;
  // On a big board full of strong pieces every first move would take minutes to try. It's looked at for a moment, and then it's fine.
  const until = Date.now() + LOOK_MS;
  for (const m of allLegalMoves(start)) {
    if (Date.now() > until) break;
    const after = applyMove(start, m);
    if ((design.rules || !kingOn(after, "b") || inCheck(after, "b")) && ["checkmate", "royal-loss", "won"].includes(gameStatus(after).kind)) return "The game can be over with the very first move.";
  }
  return null;
}
const LOOK_MS = 400;
const kingOn = (s: GameState, color: Color) => s.board.some((row) => row.some((p) => p?.color === color && s.registry[p.id]?.royal));

/** The rules of a game, the way he writes them. */
function rulesAsAnswer(d: Design) {
  const r = d.rules, all = buildRegistry(d.customPieces);
  const kings = (c: Color) => d.placements.filter((p) => p.color === c && (r?.royals ? r.royals.includes(p.pieceId) : all[p.pieceId]?.royal)).length;
  const [w, b] = [kings("w"), kings("b")], none = !w && !b;
  const at = (c?: Color) => (d.squares ?? []).filter((s) => s.is === "goal" && s.for === c).map((s) => [s.r + 1, s.c + 1]);
  const [both, white, black] = [at(), at("w"), at("b")];
  const out = {
    ...(r?.lose ? { win: "lose" } : none ? { win: "all" } : r?.open ? { win: "take" } : {}),
    ...(none ? {} : w && !b ? { kings: "white" } : b && !w ? { kings: "black" } : w > 1 || b > 1 ? { kings: "many" } : {}),
    ...(r?.goal ? { goal: { who: r.goal.who, where: r.goal.where !== "marked" ? r.goal.where : white.length || black.length ? { white: [...both, ...white], black: [...both, ...black] } : both } } : {}),
    ...(r?.checks ? { checks: r.checks } : {}), ...(r?.stuck ? { stuck: r.stuck } : {}),
    ...(r?.turns ? { turns: [r.turns.w, r.turns.b], ...(r.turns.first ? { first: r.turns.first } : {}) } : {}),
    ...(r?.mustTake ? { mustTake: true } : {}), ...(r?.keep ? { keep: true } : {}), ...(r?.blast ? { blast: true } : {}),
  };
  return Object.keys(out).length ? out : null;
}

/** A game in the same format, so he can change it. */
export function gameAsAnswer(d: Design, name: string, about?: string) {
  const side = (color: Color) => {
    const mine = d.placements.filter((p) => p.color === color), near = (r: number) => (color === "w" ? r : d.rows - 1 - r);
    const out = Array.from({ length: Math.max(0, ...mine.map((p) => near(p.r) + 1)) }, () => Array<string>(d.cols).fill(""));
    for (const p of mine) out[near(p.r)][p.c] = p.pieceId;
    return out;
  };
  const rows = side("w"), black = side("b"), waits = (color: Color) => Object.fromEntries(Object.entries(d.reserves?.[color] ?? {}).filter(([, n]) => n > 0).sort(([x], [y]) => (x < y ? -1 : 1)));
  const beside = waits("w"), besideBlack = waits("b");
  return {
    name, about: about ?? "", size: [d.rows, d.cols], rows, black: JSON.stringify(rows) === JSON.stringify(black) ? null : black,
    beside: Object.keys(beside).length ? beside : null, ...(JSON.stringify(beside) === JSON.stringify(besideBlack) ? {} : { besideBlack }),
    gone: goneSquares(d).length ? goneSquares(d).map((s) => [s.r + 1, s.c + 1]) : null, rules: rulesAsAnswer(d),
    pieces: d.customPieces.map((p) => {
      const { lines, structure } = linesOf(p);
      return { id: p.id, name: p.name, structure, ...((d.rules?.royals ? d.rules.royals.includes(p.id) : p.royal) ? { king: true } : {}), ...(p.fx ? { fx: p.fx } : {}), ...(sayable(p) ? { lines: lines.map(({ k, v, steps }) => (k === "path" ? { k, v, steps: stepsSaid(steps!) } : { k, v })) } : { does: lines.map((l: Line) => plainLine(l, { name: p.name })).join(" ") }) };
    }),
  };
}
