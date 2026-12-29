/** Starting points for a player's own game, and changing it one kind of piece at a time. */
import type { MoveOption, MoveStep, StepDirAbs } from "./customMovement";
import { cellsOf, partsOf, sizeOf } from "./big";
import { canCastle } from "./castling";
import { buildUserPresetPlacements, loadCustomPieces, type UserPreset } from "./design";
import { BUILTIN_GAMES } from "./library";
import { buildRegistry, PIECE_LIBRARY } from "./pieces";
import { refit } from "./placing";
import { waysToWin } from "./explain";
import { rulesFor, withRules } from "./game-rules";
import { STANDARD_ID } from "./standard";
import type { Design, PieceDef, PieceId } from "./types";

export interface Template {
  id: string;
  name: string;
  line: string;
  rows: number;
  cols: number;
  build: () => Design;
}

const LINES: Record<string, string> = {
  [STANDARD_ID]: "The normal board, ready for your own pieces.",
  "mini-6": "A quick game on a small board.",
  "knights-5": "Nothing but knights around the king.",
  "menagerie-8": "Dragons, wizards and archers.",
  "grand-menagerie-12": "A huge board with every special piece.",
  "house-of-mirrors-8": "Rooks and knights that move in pairs.",
  "lone-king-8": "Just a king and pawns. Fill in the rest.",
};

/** Standard chess leads. The rest follow the order of the built-in games. */
export const TEMPLATES: Template[] = BUILTIN_GAMES.map((g) => ({
  id: g.id,
  name: g.id === STANDARD_ID ? "Standard chess" : g.name,
  line: LINES[g.id] ?? g.description,
  rows: g.rows,
  cols: g.cols,
  build: () => ({ ...g.build(), customPieces: [] }),
}));

/** A layout the player saved in the full editor. */
export function layoutTemplate(p: UserPreset): Template {
  const size = Math.max(8, p.backRank.length);
  return {
    id: `layout:${p.id}`,
    name: p.name,
    line: "A layout you saved.",
    rows: size,
    cols: size,
    build: () => {
      const own = loadCustomPieces();
      const known = buildRegistry(own);
      const placements = buildUserPresetPlacements(p, size, size).filter((x) => known[x.pieceId]);
      const used = new Set(placements.map((x) => x.pieceId));
      return { rows: size, cols: size, placements, reserves: { w: {}, b: {} }, customPieces: own.filter((d) => used.has(d.id)) };
    },
  };
}

/** A game the Wizard made starts from itself: its page needs what he first answered, for as long as the game is on this device. */
export interface OwnBase { name: string; about?: string; design: Design }
const BASE = "make-base:", OWN = "wizard:", KEEP = 40;
export const isOwn = (id: string) => id.startsWith(OWN);

/** The new template's id, or null when the device has no room left. */
export function keepOwn(base: OwnBase, now = Date.now()): string | null {
  const id = OWN + now.toString(36).padStart(9, "0");
  try {
    localStorage.setItem(BASE + id, JSON.stringify(base));
    // The oldest go, unless one is still being worked on.
    const all = Object.keys(localStorage).filter((k) => k.startsWith(BASE)).sort().reverse();
    for (const k of all.slice(KEEP)) if (!localStorage.getItem("make:" + k.slice(BASE.length))) localStorage.removeItem(k);
    return id;
  } catch {
    try { localStorage.removeItem(BASE + id); } catch { /* private mode */ }
    return null;
  }
}
export function ownBase(id: string): OwnBase | null {
  try {
    const b = JSON.parse(localStorage.getItem(BASE + id) ?? "null") as OwnBase | null;
    return b && Array.isArray(b.design?.placements) ? b : null;
  } catch {
    return null;
  }
}
export function dropOwn(id: string) {
  try { localStorage.removeItem(BASE + id); } catch { /* private mode */ }
}
function ownTemplate(id: string): Template | null {
  const b = ownBase(id);
  return b && { id, name: b.name, line: b.about ?? "The Wizard made it.", rows: b.design.rows, cols: b.design.cols, build: () => structuredClone(b.design) };
}

export function findTemplate(id: string | undefined, layouts: UserPreset[] = []): Template | null {
  if (!id) return null;
  if (isOwn(id)) return ownTemplate(id);
  return TEMPLATES.find((t) => t.id === id) ?? layouts.map(layoutTemplate).find((t) => t.id === id) ?? null;
}

// ─── One kind of piece at a time ────────────────────────────────────────────

const at = (r: number, c: number) => `${r},${c}`;
const squares = (d: Design) => new Map(d.placements.map((p) => [at(p.r, p.c), p.pieceId]));
const defIn = (d: Design, id: PieceId): PieceDef | undefined => d.customPieces.find((p) => p.id === id) ?? PIECE_LIBRARY[id];

export interface Slot {
  id: PieceId;
  def: PieceDef;
  /** How many each side has. The larger number if they differ. */
  each: number;
  /** What stood on these squares in the template, if that was something else. */
  was: PieceDef[];
}

const ORDER = ["K", "Q", "R", "B", "N", "P"];

/** Every kind of piece in the game, the usual six first. */
export function slotsOf(design: Design, base: Design): Slot[] {
  const before = squares(base), parts = partsOf(design, buildRegistry(design.customPieces));
  const found = new Map<PieceId, { w: number; b: number; was: Set<PieceId> }>();
  for (const p of design.placements) {
    const s = found.get(p.pieceId) ?? { w: 0, b: 0, was: new Set<PieceId>() };
    // One on several squares is one.
    if (!((parts.get(at(p.r, p.c)) ?? 0) & 3)) s[p.color]++;
    const old = before.get(at(p.r, p.c));
    if (old && old !== p.pieceId) s.was.add(old);
    found.set(p.pieceId, s);
  }
  // A piece keeps the place of the one it stands in for.
  const place = (id: PieceId, was: Set<PieceId>) => Math.min(...[id, ...was].map((x) => ORDER.indexOf(x)).filter((n) => n >= 0), ORDER.length);
  return [...found]
    .flatMap(([id, s]) => {
      const its = defIn(design, id), def = its && design.rules?.royals ? { ...its, royal: design.rules.royals.includes(id) } : its;
      return def ? [{ id, def, each: Math.max(s.w, s.b), was: [...s.was].flatMap((x) => defIn(base, x) ?? []), place: place(id, s.was) }] : [];
    })
    .sort((a, b) => a.place - b.place)
    .map(({ place: _place, ...s }) => s);
}

/** Every `from` on the board, both sides, becomes `to`. With `base`, what a big piece stood on in the
 *  template comes back once something smaller stands there. */
export function swapPiece(design: Design, from: PieceId, to: PieceDef, base?: Design): Design {
  const custom = !PIECE_LIBRARY[to.id], parts = partsOf(design, buildRegistry(design.customPieces)), before = base ? squares(base) : new Map<string, PieceId>();
  // Each big piece leaves one square to the new one: where the same piece of the template stood, for all of them.
  const its = design.placements.filter((p) => p.pieceId === from).sort((a, b) => a.r - b.r || a.c - b.c), first = its.find((p) => parts.has(at(p.r, p.c)));
  const home = first && before.get(at(first.r, first.c)), stays = new Set<string>();
  for (const p of its) {
    const part = parts.get(at(p.r, p.c));
    if (!part || part & 3) continue;
    const all = cellsOf(p, part >> 2), q = all.find((x) => before.get(at(x.r, x.c)) === home) ?? p;
    for (const x of all) if (x !== q) stays.add(at(x.r, x.c));
  }
  const back = new Set<PieceId>();
  const placements = design.placements.flatMap((p) => {
    if (p.pieceId !== from) return [p];
    const old = before.get(at(p.r, p.c));
    if (!stays.has(at(p.r, p.c))) return [{ ...p, pieceId: sizeOf(to) ? NEW : to.id }];
    if (old) back.add(old);
    return old ? [{ ...p, pieceId: old }] : [];
  });
  const next: Design = {
    ...withRules(design, rulesFor(design.rules, from, [to.id])),
    placements,
    customPieces: [
      ...design.customPieces.filter((p) => p.id !== from && p.id !== to.id),
      ...(base?.customPieces ?? []).filter((p) => back.has(p.id) && !design.customPieces.some((x) => x.id === p.id)),
      ...(custom ? [to] : []),
    ],
  };
  if (!sizeOf(to)) return next;
  // The new ones grow, and those that were there already stay as they are.
  const grown = refit({ ...next, customPieces: [...next.customPieces, { ...to, id: NEW }] }, [...next.customPieces, { ...to, id: NEW, size: undefined }]);
  return { ...grown, placements: grown.placements.map((p) => (p.pieceId === NEW ? { ...p, pieceId: to.id } : p)), customPieces: next.customPieces };
}
const NEW = "u:new";

/** The template's own pieces, back on the squares where `id` stands in for them. */
export function putBack(design: Design, id: PieceId, base: Design): Design {
  const before = squares(base);
  const placements = design.placements.map((p) => {
    const old = before.get(at(p.r, p.c));
    return p.pieceId === id && old ? { ...p, pieceId: old } : p;
  });
  const used = new Set(placements.map((p) => p.pieceId));
  const { [id]: _gone, ...looks } = design.art?.looks ?? {};
  const back = [...new Set(design.placements.flatMap((p, i) => (p.pieceId === id && placements[i].pieceId !== id ? [placements[i].pieceId] : [])))];
  return {
    ...withRules(design, used.has(id) ? design.rules : rulesFor(design.rules, id, back)),
    placements,
    customPieces: [
      ...design.customPieces.filter((p) => p.id !== id || used.has(id)),
      ...base.customPieces.filter((p) => used.has(p.id) && !design.customPieces.some((x) => x.id === p.id)),
    ],
    ...(design.art ? { art: { ...design.art, looks } } : {}),
  };
}

const PAWNS = ["P", "S"];
const ROYALS = ["K", "G", "L"];
// The Juggernaut takes two squares and the Barricade and Prism are part of the
// board, so they are placed by hand in the full editor.
const FREE = ["Q", "R", "B", "N", "H", "A", "D", "W", "Z", "M", "T"];
const PAIRS = ["E", "V"];

/** The game's own pieces that can stand in for this one. */
export function standIns(design: Design, slot: Slot): PieceDef[] {
  const taken = new Set(design.placements.map((p) => p.pieceId));
  const pawn = [slot.id, ...slot.was.map((d) => d.id)].some((id) => PAWNS.includes(id));
  const ids = slot.def.royal
    ? ROYALS
    : [...(pawn ? PAWNS : []), ...FREE, ...(slot.each === 2 ? PAIRS.filter((id) => !taken.has(id)) : [])];
  return ids.filter((id) => id !== slot.id).map((id) => PIECE_LIBRARY[id]);
}

const newId = () => `u:${Math.random().toString(36).slice(2, 8)}`;

/** A copy that is this side's king: lose it and the game is over. It needs an id of
 *  its own, because the same piece may stand elsewhere as a normal one. */
export function crowned(def: PieceDef): PieceDef {
  return { ...def, id: newId(), royal: true };
}

/** The normal pieces' moves, written the way the piece builder writes them. */
const step = (dir: StepDirAbs, distance: MoveStep["distance"]): MoveStep => ({ direction: { kind: "absolute", dir }, distance, jumps: false, captures: true });
const way = (dir: StepDirAbs, distance: MoveStep["distance"], over: Partial<MoveOption> = {}): MoveOption => ({ steps: [step(dir, distance)], kind: "move-or-capture", condition: "none", ...over });
export const NORMAL_MOVES: Record<string, MoveOption[]> = {
  K: [way("any-8", 1)],
  Q: [way("any-8", "unlimited")],
  R: [way("any-orth", "unlimited")],
  B: [way("any-diag", "unlimited")],
  N: [{
    kind: "move-or-capture",
    condition: "none",
    steps: [
      { ...step("any-orth", 2), jumps: true },
      { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true, captures: true },
    ],
  }],
  P: [
    way("N", 1, { kind: "move-only" }),
    way("N", 2, { kind: "move-only", condition: "from-starting-square" }),
    way("NE", 1, { kind: "capture-only" }),
    way("NW", 1, { kind: "capture-only" }),
  ],
};

/** The piece builder's starting point for giving this piece moves of its own. */
export function ownMovesFrom(slot: Slot): PieceDef {
  const { def } = slot;
  const like = slot.was[0] ?? def;
  return {
    id: def.id,
    name: PIECE_LIBRARY[def.id] ? `My ${def.name}` : def.name,
    glyph: def.glyph,
    emoji: true,
    description: PIECE_LIBRARY[def.id] ? `A ${def.name} that moves its own way.` : def.description,
    look: def.look ?? (def.imageUrl ? undefined : { from: "set", piece: PIECE_LIBRARY[def.id] ? def.id : like.id }),
    imageUrl: def.imageUrl,
    fx: def.fx,
    options: def.options ?? NORMAL_MOVES[def.id] ?? NORMAL_MOVES[like.id],
    rangedCapture: def.rangedCapture,
    ...(def.power ? { power: def.power } : {}),
    ...(def.abilities?.length ? { abilities: def.abilities } : {}),
    ...(def.falls ? { falls: def.falls } : {}),
    ...(def.turnsOnly ? { turnsOnly: def.turnsOnly } : {}),
    ...(def.inFront ? { inFront: true as const } : {}),
    ...(def.faces ? { faces: def.faces } : {}),
    ...(def.size ? { size: def.size } : {}),
    // A Pawn still turns into something at the far end.
    ...(def.promotes || def.id === "P" ? { promotes: def.promotes ?? ["Q", "R", "B", "N"] } : {}),
    pointsOverride: def.pointsOverride,
    ...("__rangedSource" in def ? { __rangedSource: def.__rangedSource } : {}),
  } as PieceDef;
}

// ─── What to tell the player ────────────────────────────────────────────────

/** True when the template had castling and this game has lost it. */
export const lostCastling = (design: Design, base: Design) => canCastle(base) && !canCastle(design);

/** Pawns that no longer turn into another piece at the far end. */
export const lostPromotion = (slot: Slot) =>
  slot.was.some((d) => PAWNS.includes(d.id)) && !PAWNS.includes(slot.id) && !slot.def.promotes?.length;

const several = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** "the Dragon", and "The Boss" as its maker wrote it. */
const the = (name: string) => (/^the /i.test(name) ? name : `the ${name}`);

/** How the game works, for players who open it. The maker can change it. */
export function describeGame(template: Pick<Template, "name">, design: Design, base: Design): string {
  const changed = slotsOf(design, base).filter((s) => s.was.length > 0);
  const same = design.placements.length === base.placements.length;
  // What this game does differently comes first: it's what a new player has to know.
  const played = design.rules ? waysToWin(design).join(" ") : "";
  if (!changed.length) return played ? `${template.name} with its own rules. ${played}` : same ? `${template.name} with its own look. The rules are the same.` : `Made from ${template.name}.`;
  const parts = changed.map((s) => `${the(s.def.name)} in place of ${several(s.was.map((d) => the(d.name)))}`);
  return [
    `${template.name}, with ${several(parts)}.`,
    lostCastling(design, base) ? "There is no castling." : "",
    changed.some(lostPromotion) ? "What stands in for the pawns doesn't promote." : "",
    played,
  ].filter(Boolean).join(" ");
}

/** Drops looks for pieces that aren't in the game any more. */
export function onlyUsedLooks(design: Design): Design {
  const looks = design.art?.looks;
  if (!looks) return design;
  const used = new Set([...design.placements.map((p) => p.pieceId), ...Object.keys({ ...design.reserves.w, ...design.reserves.b })]);
  const kept = Object.fromEntries(Object.entries(looks).filter(([id]) => used.has(id)));
  const { looks: _all, ...rest } = design.art!;
  const art = Object.keys(kept).length ? { ...rest, looks: kept } : rest;
  if (Object.keys(art).length) return { ...design, art };
  const { art: _art, ...plain } = design;
  return plain;
}
