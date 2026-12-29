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
import { BRINGABLE, build, isWay, linesOf, MAX_WAYS, plainLine, type Line } from "./sentences";
import { stepsSaid } from "./spell-extras";
import { MAX_SIDE, MIN_SIDE, withSquares } from "./squares";
import type { Design, Color, GameState, PieceDef, PieceId, Placement, SquareRule } from "./types";
import { checkSpell, FX_WORDS, partsWords, undone, vocabulary } from "./wish";

export interface GameSpell {
  name: string;
  about?: string;
  design: Design;
  /** The part of the wish the game can't do yet, in the player's words. */
  missing?: string;
  /** What the names he gave to new pieces stand for. */
  ids: Map<string, PieceId>;
}

const MAX_BESIDE = 16;
/** Whether his sentences can say all of a piece. Something older, or a path only the form knows, he can use but not change. */
const sayable = (d: PieceDef) => {
  const { lines } = linesOf(d);
  return lines.length > 0 && lines.filter(isWay).length <= MAX_WAYS && !lines.some((l) => l.k === "kept" || (l.k === "path" && !stepsSaid(l.steps ?? [])));
};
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
${vocabulary()}

How a new piece's attacks look and sound, "fx":
${FX_WORDS}`;

/** Pieces that are on this board already and that he isn't told about otherwise. */
export const alsoOn = (d: Design) => [...new Set(d.placements.map((p) => p.pieceId))].filter((id) => PIECE_LIBRARY[id] && !STOCK.includes(id)).map(about).join("\n");

/** The format, in words. */
export const GAME_FORMAT = `{"name": a short name for the game, "about": one or two short, plain sentences on how it's different from chess, "size": [rows, columns],
"rows": White's pieces as a list of rows, the row nearest White first. Each row is a list with one id per column, "" for an empty square. Normal chess is [["R","N","B","Q","K","B","N","R"],["P","P","P","P","P","P","P","P"]], and a King in the middle of an empty row of 5 is ["","","K","",""]. Leave out the empty rows after them,
"black": Black's rows the same way, the row nearest Black first, columns in the same order as White's. null when Black mirrors White,
"beside": {id: how many White can put down during the game} or null, "besideBlack": Black's the same way, or null when Black has the same, "gone": [[row, column]] squares cut out of the board, counted from 1, row 1 nearest White, or null,
"pieces": [{"id": "n1", "name": one to three words, "structure": true or false, "look": the picture from the list that fits it best, "fx": {part: value} or null, "king": true only if it takes the king's place, "lines": [{"k": kind, "v": {word: value}}]}]. A sentence can name another new piece by its id. A piece that others only put down or turn into has to be here too, and nowhere on the board. One of the game's own pieces can wear another picture: {"id": "R", "look": the picture}. It keeps its own name, also in "about",
"parts": [...]}
${partsWords('"board", "pieces", "beside", "look", "name"')}`;

/** The pictures he picked: for new pieces by the piece's name, for the game's own by their id. */
export function looksPicked(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const x of list((raw as { pieces?: unknown } | null)?.pieces)) {
    const p = x as { id?: unknown; name?: unknown; look?: unknown } | null, id = words(p?.id, 40), name = id && PIECE_LIBRARY[id] ? id : words(p?.name, 40), look = words(p?.look, 40);
    if (name && look) out[name] = look;
  }
  return out;
}

type Raw = { name?: unknown; about?: unknown; size?: unknown; rows?: unknown; black?: unknown; beside?: unknown; besideBlack?: unknown; gone?: unknown; pieces?: unknown; missing?: unknown; parts?: unknown };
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
  // Every new piece has its id first, so that they can name each other.
  const also = new Map<string, string>([...had.keys()].map((id) => [id, id]));
  for (const [i, x] of list(r.pieces).entries()) {
    const p = x as { id?: unknown; name?: unknown } | null, key = words(p?.id, 40);
    if (!key || PIECE_LIBRARY[key] || ids.has(key)) continue;
    const id = ownId(words(p!.name, 40) ?? "New piece", i, taken);
    taken.add(id); ids.set(key, id); also.set(key, id);
  }
  let fresh = 0, missing = undone(r.parts) ?? words(r.missing, 300);
  for (const x of list(r.pieces)) {
    const p = x as { id?: unknown; name?: unknown; structure?: unknown; king?: unknown; lines?: unknown; fx?: unknown } | null;
    const key = words(p?.id, 40);
    if (!key || PIECE_LIBRARY[key]) continue;
    const old = had.get(key), name = words(p!.name, 40) ?? old?.name ?? "New piece";
    // Sent back without its sentences: it stays as it is.
    if (old && !Array.isArray(p!.lines)) { made.set(key, { ...old, name }); continue; }
    // He was only told what it does, in words. What he makes of that would lose something.
    if (old && !sayable(old)) { made.set(key, { ...old, name }); missing ??= `Change ${old.name}`; continue; }
    const spell = checkSpell({ structure: p!.structure === true, lines: list(p!.lines), fx: p!.fx }, old ? linesOf(old).lines : [], also);
    if (!spell) return `The new piece ${name} has no sentences that work.`;
    if (!old && ++fresh > MAX_NEW) return `A game can have ${MAX_NEW} new pieces at most.`;
    const id = ids.get(key)!;
    const { royal: _r, options: _o, rangedCapture: _c, abilities: _a, power: _p, promotes: _t, immobile: _i, special: _s, falls: _f, turnsOnly: _u, defaultReserve: _d, __rangedSource: _q, ...keep } = (old ?? {}) as Partial<PieceDef> & { __rangedSource?: unknown };
    made.set(id, {
      glyph: "♟", emoji: true, facesForward: true, description: "", builtinCustom: false, ...keep, id, name,
      ...build(spell.lines, spell.structure),
      ...(p!.king === true && !spell.structure ? { royal: true } : {}),
      ...(spell.fx ? { fx: { ...old?.fx, ...spell.fx } } : {}),
    } as PieceDef);
  }

  // ── Who stands where ──
  const placements: Placement[] = [], on = new Set<string>();
  const put = (side: unknown, color: Color): string | null => {
    const all = rowsOf(side, cols), full = all.some((x) => list(x).length * 2 >= cols);
    for (const [i, row] of all.entries()) {
      let its = list(row).map((x) => (typeof x === "string" ? x.trim() : ""));
      // A row that came out too short on a new board stands in the middle.
      if (!was && full && its.length < cols) { const left = Math.floor((cols - its.length) / 2); its = Array.from({ length: cols }, (_, c) => its[c - left] ?? ""); }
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
  const wrong = put(r.rows, "w") ?? put(rowsOf(r.black, cols).length ? r.black : r.rows, "b");
  if (wrong) return wrong;
  // One king on each side: the one nearest the middle of its first row, a normal one before any other.
  const royal = (id: PieceId) => KINGS.includes(id) || !!made.get(id)?.royal;
  const mid = Math.floor(cols / 2), crowned = new Map<PieceId, PieceId>();
  for (const color of ["w", "b"] as const) {
    const home = color === "w" ? 0 : rows - 1, its = placements.filter((p) => p.color === color), kings = its.filter((p) => royal(p.pieceId));
    if (!its.length) continue;
    if (!kings.length) {
      const there = its.find((p) => p.r === home && p.c === mid);
      if (there) there.pieceId = "K"; else { placements.push({ r: home, c: mid, pieceId: "K", color }); on.add(`${home},${mid}`); }
    }
    if (kings.length < 2) continue;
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
  for (const id of new Set([...crowned.keys(), ...placements.filter((p) => KINGS.includes(p.pieceId)).flatMap((k) => placements.filter((p) => p.color === k.color && made.get(p.pieceId)?.royal).map((p) => p.pieceId))]))
    made.set(id, { ...made.get(id)!, royal: false });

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
  const design = withSquares<Design>({
    rows, cols, placements, reserves: { w, b },
    customPieces: [...made.values()].filter((d) => stays(d.id)),
    ...(Object.keys(art).length ? { art } : {}),
  }, gone);
  const problem = gameProblem(design);
  if (problem) return problem;
  // He may not have noticed that a side has only one.
  const more = list(r.parts).map((x) => String(list(x)[0] ?? "")).find((x) => /\b(two|three|four|[2-9]|second|more|extra) (extra )?kings?\b/i.test(x));
  if (more) missing ??= more.slice(0, 100);
  return { name: words(r.name, 60) ?? "New game", about: honest(words(r.about, 300), missing), design, missing, ids: also };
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
    if ((!kingOn(after, "b") || inCheck(after, "b")) && ["checkmate", "royal-loss"].includes(gameStatus(after).kind)) return "The game can be over with the very first move.";
  }
  return null;
}
const LOOK_MS = 400;
const kingOn = (s: GameState, color: Color) => s.board.some((row) => row.some((p) => p?.color === color && s.registry[p.id]?.royal));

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
    gone: d.squares?.length ? d.squares.map((s) => [s.r + 1, s.c + 1]) : null,
    pieces: d.customPieces.map((p) => {
      const { lines, structure } = linesOf(p);
      return { id: p.id, name: p.name, structure, ...(p.royal ? { king: true } : {}), ...(p.fx ? { fx: p.fx } : {}), ...(sayable(p) ? { lines: lines.map(({ k, v, steps }) => (k === "path" ? { k, v, steps: stepsSaid(steps!) } : { k, v })) } : { does: lines.map((l: Line) => plainLine(l, { name: p.name })).join(" ") }) };
    }),
  };
}
