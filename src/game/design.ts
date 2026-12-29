import { counts, crowned } from "./game-rules";
import type { ChessSetup } from "@/lib/chess-setup";
import type { Design, PieceDef, PieceId, Placement, Reserves } from "./types";
import { PIECE_LIBRARY } from "./pieces";
import { onFarSide } from "./board";
import { bareBoard, isShaped, goalSquares } from "./squares";

const STORAGE_KEY = "designer:current";
const CUSTOM_PIECES_KEY = "designer:customPieces";

export interface Preset {
  id: string;
  name: string;
  description: string;
  build: (rows: number, cols: number) => Placement[];
}

function mirror(placements: Placement[], rows: number, cols: number): Placement[] {
  if (cols > rows) {
    return placements.flatMap((p) => [
      p,
      { ...p, color: "b", c: cols - 1 - p.c },
    ] as Placement[]);
  }
  return placements.flatMap((p) => [
    p,
    { ...p, color: "b", r: rows - 1 - p.r },
  ] as Placement[]);
}

function fillRow(row: number, ids: PieceId[], cols: number): Placement[] {
  const out: Placement[] = [];
  // Center the back rank if shorter than cols; pad with empties.
  const start = Math.floor((cols - ids.length) / 2);
  ids.forEach((id, i) => {
    if (!id) return; // empty slot — leave the square blank
    const c = start + i;
    if (c >= 0 && c < cols) out.push({ color: "w", pieceId: id, r: row, c });
  });
  return out;
}

function fillCol(col: number, ids: PieceId[], rows: number): Placement[] {
  const out: Placement[] = [];
  const start = Math.floor((rows - ids.length) / 2);
  ids.forEach((id, i) => {
    if (!id) return;
    const r = start + i;
    if (r >= 0 && r < rows) out.push({ color: "w" as const, pieceId: id, r, c: col });
  });
  return out;
}

/** Take a fixed-width back-rank template and stretch it to `cols` columns by
 *  keeping the outermost pieces hugging the edges (e.g. rooks in corners)
 *  and centering the inner block, padding the gap symmetrically with blanks.
 *  Returns a length-`cols` array where empty slots are the empty string. */
function centerBackRank(template: PieceId[], cols: number): PieceId[] {
  if (template.length === 0) return [];
  if (cols <= template.length) return template;
  if (template.length === 1) {
    const out: PieceId[] = new Array(cols).fill("") as PieceId[];
    out[Math.floor(cols / 2)] = template[0];
    return out;
  }
  const out: PieceId[] = new Array(cols).fill("") as PieceId[];
  out[0] = template[0];
  out[cols - 1] = template[template.length - 1];
  const inner = template.slice(1, template.length - 1);
  const innerCols = cols - 2;
  const start = 1 + Math.floor((innerCols - inner.length) / 2);
  inner.forEach((id, i) => { out[start + i] = id; });
  return out;
}

function classicBackRank(cols: number): PieceId[] {
  if (cols >= 8) {
    return centerBackRank(["R", "N", "B", "Q", "K", "B", "N", "R"], cols);
  }
  // < 8 cols: hand-tuned trims so the king + rooks always survive.
  const trims: Record<number, PieceId[]> = {
    3: ["R", "K", "R"],
    4: ["R", "K", "Q", "R"],
    5: ["R", "B", "K", "N", "R"],
    6: ["R", "B", "K", "Q", "B", "R"],
    7: ["R", "N", "B", "K", "B", "N", "R"],
  };
  return trims[cols] ?? trims[5];
}


/** The same layout for a board that's wider than tall, where White starts at the left edge. */
const sideways = (list: Placement[]) => list.map((p) => ({ ...p, r: p.c, c: p.r }));

export const PRESETS: Preset[] = [
  {
    id: "classic",
    name: "Classic-ish",
    description: "Standard back rank scaled to your board, with pawns on rank 2.",
    build: (rows, cols) => {
      if (rows < 3 && cols < 3) return [];
      if (cols > rows) {
        return mirror([
          ...fillCol(0, classicBackRank(rows), rows),
          ...Array.from({ length: rows }, (_, r) => ({ color: "w" as const, pieceId: "P" as PieceId, r, c: 1 })),
        ], rows, cols);
      }
      return mirror([
        ...fillRow(0, classicBackRank(cols), cols),
        ...Array.from({ length: cols }, (_, c) => ({ color: "w" as const, pieceId: "P" as PieceId, r: 1, c })),
      ], rows, cols);
    },
  },
  {
    id: "lone-king",
    name: "Just pawns + King",
    description: "Solo king behind a wall of pawns. Great starting canvas.",
    build: (rows, cols) => {
      if (rows < 3 && cols < 3) return [];
      if (cols > rows) {
        const kingRow = Math.floor(rows / 2);
        return mirror([
          { color: "w", pieceId: "K", r: kingRow, c: 0 },
          ...Array.from({ length: rows }, (_, r) => ({ color: "w" as const, pieceId: "P" as PieceId, r, c: 1 })),
        ], rows, cols);
      }
      const kingCol = Math.floor(cols / 2);
      return mirror([
        { color: "w", pieceId: "K", r: 0, c: kingCol },
        ...Array.from({ length: cols }, (_, c) => ({ color: "w" as const, pieceId: "P" as PieceId, r: 1, c })),
      ], rows, cols);
    },
  },
  {
    id: "knights",
    name: "Battle of the Knights",
    description: "Knights filling the back rank, King centered. No rooks.",
    build: (rows, cols) => {
      if (rows < 3 && cols < 3) return [];
      if (cols > rows) {
        const back: PieceId[] = Array.from({ length: rows }, () => "N");
        back[Math.floor(rows / 2)] = "K";
        return mirror([
          ...fillCol(0, back, rows),
          ...Array.from({ length: rows }, (_, r) => ({ color: "w" as const, pieceId: "P" as PieceId, r, c: 1 })),
        ], rows, cols);
      }
      const back: PieceId[] = Array.from({ length: cols }, () => "N");
      back[Math.floor(cols / 2)] = "K";
      return mirror([
        ...fillRow(0, back, cols),
        ...Array.from({ length: cols }, (_, c) => ({ color: "w" as const, pieceId: "P" as PieceId, r: 1, c })),
      ], rows, cols);
    },
  },
  {
    id: "menagerie",
    name: "Menagerie",
    description: "The Kings are gone and the Queens have vanished. The White Kingdom is ruled by a Regent until the Queen's return; the Dark Kingdom has abandoned hope and follows the Lich King. Archers, Dragons, Wizards, and Assassins clash while the fate of the Queens remains unknown. Shapeshifter pawns lead the charge.",
    build: (rows, cols) => {
      // Designed for an 8×8 board. Fall back to classic-ish on smaller boards.
      if (rows < 8 || cols < 8) return PRESETS[0].build(rows, cols);
      if (cols > rows) return sideways(PRESETS.find((p) => p.id === "menagerie")!.build(cols, rows));
      // Back rank (8-wide template): A D W Z _K W D A. _K is the side's royal:
      // Regent (G) for White, Lich King (L) for Black.
      const whiteTpl: PieceId[] = ["A", "D", "W", "Z", "G", "W", "D", "A"];
      const blackTpl: PieceId[] = ["A", "D", "W", "Z", "L", "W", "D", "A"];
      const whiteBack = centerBackRank(whiteTpl, cols);
      const blackBack = centerBackRank(blackTpl, cols);
      const placements: Placement[] = [];
      whiteBack.forEach((id, c) => { if (id) placements.push({ color: "w", pieceId: id, r: 0, c }); });
      blackBack.forEach((id, c) => { if (id) placements.push({ color: "b", pieceId: id, r: rows - 1, c }); });
      // Shapeshifter pawns across rank 2 / second-to-last rank.
      for (let c = 0; c < cols; c++) {
        placements.push({ color: "w", pieceId: "S", r: 1, c });
        placements.push({ color: "b", pieceId: "S", r: rows - 2, c });
      }
      return placements;
    },
  },

  {
    id: "grand-menagerie",
    name: "Grand Menagerie (12×12)",
    description: "12×12 showcase featuring every custom piece. Best on a 12×12 board.",
    build: (rows, cols) => {
      if (rows < 12 || cols < 12) {
        // Fall back to classic if the board is too small to host the layout.
        return PRESETS[0].build(rows, cols);
      }
      if (cols > rows) return sideways(PRESETS.find((p) => p.id === "grand-menagerie")!.build(cols, rows));
      // White rows 0..1 + one portal at center of own half; mirrored for black.
      // Row 0 — back rank:  J J A W D Q K H M Z J J
      //   Juggernauts on each flank, Archer on the queen wing.
      //   Queen side: Wizard, then Dragon. King side: King's Hand, then Necromancer, then Assassin.
      //   The queen-side Wizard sits on a light square for White / dark square for Black,
      //   so each side's Wizard is correctly bound to its own color.
      // Row 1 — shapeshifter pawns all the way across.
      // Portal (T) is placed centrally on each side, not on the back rank.
      const row0: PieceId[] = ["J", "J", "A", "W", "D", "Q", "K", "H", "M", "Z", "J", "J"];
      // On a board wider than 12 it stands in the middle, behind a full row of pawns.
      const left = (cols - 12) >> 1, middle = (rows >> 1) - 1;
      const white: Placement[] = [];
      row0.forEach((id, c) => white.push({ color: "w", pieceId: id, r: 0, c: left + c }));
      for (let c = 0; c < cols; c++) white.push({ color: "w", pieceId: "S", r: 1, c });
      // Central portal on White's side; mirror() reflects it to Black's side.
      white.push({ color: "w", pieceId: "T", r: middle, c: left + 6 });
      const placements = mirror(white, rows, cols);
      // Two Prisms on the centermost column on each side, opposite the portals,
      // so their auras blanket the central portal squares.
      placements.push({ color: "w", pieceId: "Y", r: middle, c: left + 5 });
      placements.push({ color: "b", pieceId: "Y", r: rows - 1 - middle, c: left + 5 });
      return placements;
    },
  },
  {
    id: "house-of-mirrors",
    name: "House of Mirrors",
    description: "Classical chess with magical symmetry. Each side's Rooks become Twin Towers and Knights become Shadow Knights, and every linked pair moves together as one. Familiar opening theory, completely different coordination.",
    build: (rows, cols) => {
      // Pairs mirror left and right, so on a board played sideways they'd stand on the other side.
      if (rows < 8 || cols < 8 || cols > rows) return PRESETS[0].build(rows, cols);
      // Back rank template (8-wide): V E B Q K B E V — Twin Towers on the corners,
      // Shadow Knights inside. Stretched symmetrically on wider boards.
      const back = centerBackRank(["V", "E", "B", "Q", "K", "B", "E", "V"], cols);
      const placements: Placement[] = [];
      back.forEach((id, c) => {
        if (!id) return;
        placements.push({ color: "w", pieceId: id, r: 0, c });
        placements.push({ color: "b", pieceId: id, r: rows - 1, c });
      });
      // Standard pawn ranks.
      for (let c = 0; c < cols; c++) {
        placements.push({ color: "w", pieceId: "P", r: 1, c });
        placements.push({ color: "b", pieceId: "P", r: rows - 2, c });
      }
      return placements;
    },
  },
  {
    id: "empty",
    name: "Empty",
    description: "Start from scratch. Drag pieces onto the board.",
    build: () => [],
  },
];

export function defaultReserves(
  custom: PieceDef[] = [],
  opts: { includeBarricade?: boolean } = {},
): { w: Reserves; b: Reserves } {
  const w: Reserves = {};
  const b: Reserves = {};
  const includeBarricade = opts.includeBarricade ?? false;
  for (const id of Object.keys(PIECE_LIBRARY)) {
    if (id === "X" && !includeBarricade) continue;
    const d = PIECE_LIBRARY[id];
    if (d.defaultReserve) { w[id] = d.defaultReserve; b[id] = d.defaultReserve; }
  }
  for (const d of custom) {
    if (d.id === "X" && !includeBarricade) continue;
    if (d.defaultReserve) { w[d.id] = d.defaultReserve; b[d.id] = d.defaultReserve; }
  }
  return { w, b };
}

export function buildDefaultDesign(rows = 8, cols = 8, presetId = "classic"): Design {
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  return {
    rows,
    cols,
    placements: preset.build(rows, cols),
    reserves: defaultReserves(),
    customPieces: loadCustomPieces(),
  };
}

export function saveDesign(d: Design) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(d)); } catch {}
}
export function loadDesign(): Design | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Design;
  } catch { return null; }
}

/** Two 32-bit halves of a small, stable text hash. Not for secrets. */
function hashText(text: string): string {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** JSON with keys in order, so the same thing always gives the same text. */
function steady(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(steady).join()}]`;
  if (x && typeof x === "object")
    return `{${Object.entries(x)
      .filter(([, v]) => v !== undefined)
      .sort(([p], [q]) => (p < q ? -1 : 1))
      .map(([k, v]) => `${k}:${steady(v)}`)
      .join()}}`;
  return JSON.stringify(x) ?? "";
}

/**
 * The name a board that hasn't been saved is remembered by, for what the
 * computer learns. It covers the board size, which pieces each side has and how
 * they move, so two different games never share lessons. Where the pieces
 * stand, and how they look, are left out: moving a pawn in the builder
 * shouldn't make the computer forget.
 */
export function draftId(design: Design): string {
  const counts: Record<string, number> = {};
  for (const p of design.placements) {
    const k = `${p.color}${p.pieceId}`;
    counts[k] = (counts[k] ?? 0) + 1;
  }
  const waiting = (color: "w" | "b") =>
    Object.fromEntries(Object.entries(design.reserves?.[color] ?? {}).filter(([, n]) => n));
  const w = waiting("w"),
    b = waiting("b");
  const used = new Set([...design.placements.map((p) => p.pieceId), ...Object.keys(w), ...Object.keys(b)]);
  const rules = (design.customPieces ?? [])
    .filter((d) => used.has(d.id))
    .sort((x, y) => (x.id < y.id ? -1 : 1))
    .map((d) => [d.id, d.options, d.movement, d.capture, d.rangedCapture, d.special, d.royal, d.immobile, d.facesForward, d.canBePromoted, ...(d.power || d.promotes ? [d.power, d.promotes] : []), ...(d.abilities?.length || d.falls || d.turnsOnly ? [d.abilities, d.falls, d.turnsOnly] : [])]);
  return `${oldDraftId(design)}:${hashText(steady([counts, w, b, rules, ...(design.squares?.length ? [design.squares] : []), ...(design.rules ? [design.rules] : [])]))}`;
}

/** What unsaved boards were remembered by before: many different games shared one. */
export const oldDraftId = (design: Design) =>
  `draft:${design.rows}x${design.cols}:${design.placements.length}`;

const META_KEY = "designer:currentMeta";
export interface CurrentGameMeta {
  id: string;
  name: string;
  description?: string;
  /** Serialized GameTutorial — kept loose here to avoid a circular import. */
  tutorial?: { slides: Array<{ title: string; body?: string; bullets?: string[]; pieceId?: string }> };
  /** What the player chose before the game. */
  setup?: ChessSetup;
  /** Set for a game begun from "Try 3D": it has its own board, kept under this name. */
  board3d?: string;
  /** For a game they made: its copy on this device, and the game it came from. */
  savedId?: string;
  remixedFromId?: string | null;
}
export function saveCurrentMeta(meta: CurrentGameMeta) {
  try { sessionStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
}
export function loadCurrentMeta(): CurrentGameMeta | null {
  try {
    const raw = sessionStorage.getItem(META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CurrentGameMeta;
  } catch { return null; }
}

export function loadCustomPieces(): PieceDef[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PIECES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PieceDef[];
  } catch { return []; }
}

export function saveCustomPieces(pieces: PieceDef[]) {
  try { localStorage.setItem(CUSTOM_PIECES_KEY, JSON.stringify(pieces)); } catch {}
}

/** Compute the partner-cell offset(s) to try when placing a Juggernaut.
 *  Returns the perpendicular-axis offsets (preferred direction first). */
export function juggPartnerCandidates(rows: number, cols: number): { dr: number; dc: number }[] {
  // Same convention as the engine: wide boards face along columns → partner differs by row.
  const wide = cols > rows;
  return wide ? [{ dr: 1, dc: 0 }, { dr: -1, dc: 0 }] : [{ dr: 0, dc: 1 }, { dr: 0, dc: -1 }];
}

/** Place a Juggernaut as an adjacent pair. Returns true if a partner cell was placed. */
export function placeJuggernautPair(
  placements: Placement[],
  rows: number, cols: number,
  r: number, c: number, color: "w" | "b",
): { placements: Placement[]; partner: { r: number; c: number } | null } {
  let next = placements.filter((p) => !(p.r === r && p.c === c));
  next.push({ r, c, pieceId: "J", color });
  for (const o of juggPartnerCandidates(rows, cols)) {
    const pr = r + o.dr, pc = c + o.dc;
    if (pr < 0 || pr >= rows || pc < 0 || pc >= cols) continue;
    if (next.some((p) => p.r === pr && p.c === pc)) continue;
    next.push({ r: pr, c: pc, pieceId: "J", color });
    return { placements: next, partner: { r: pr, c: pc } };
  }
  return { placements: next, partner: null };
}

/** Validate a design before play. Returns error string or null. */
export function validateDesign(d: Design, registry: Record<PieceId, PieceDef>): string | null {
  const pieces = crowned(registry, d.rules), rules = d.rules ?? {};
  for (const [color, who] of [["w", "White"], ["b", "Black"]] as const) {
    const its = d.placements.filter((p) => p.color === color);
    if (its.some((p) => pieces[p.pieceId]?.royal)) continue;
    if (!rules.royals) return `${who} has no king. Add one, or pick another way to win.`;
    if (!its.some((p) => counts(pieces[p.pieceId])) && !Object.entries(d.reserves?.[color] ?? {}).some(([id, n]) => n > 0 && counts(pieces[id]))) return `${who} has no pieces to play with.`;
  }
  if (rules.goal) {
    if (rules.goal.where === "marked" && !(["w", "b"] as const).some((c) => goalSquares(d).some((s) => !s.for || s.for === c))) return "Mark the squares to get to on the board first.";
    const { who } = rules.goal;
    if (who !== "king" && who !== "any" && !d.placements.some((p) => p.pieceId === who) && !(["w", "b"] as const).some((c) => (d.reserves?.[c]?.[who] ?? 0) > 0)) return `There's no ${registry[who]?.name ?? "piece like that"} on the board to get there.`;
  }
  const bare = bareBoard(d);
  for (const p of d.placements) {
    const def = registry[p.pieceId];
    if (def?.special === "pawn" || def?.special === "shapeshifter") {
      if (onFarSide(bare, p, p.color)) return isShaped(d) ? "A pawn can't start on the last square ahead of it." : "A pawn cannot start on its promotion line.";
    }
  }
  const offsets = juggPartnerCandidates(d.rows, d.cols);
  for (const p of d.placements) {
    if (p.pieceId !== "J") continue;
    const hasPartner = offsets.some((o) => {
      const r = p.r + o.dr, c = p.c + o.dc;
      return d.placements.some((q) => q.pieceId === "J" && q.color === p.color && q.r === r && q.c === c);
    });
    if (!hasPartner) return "A Juggernaut needs an adjacent twin (its partner square) to function.";
  }
  return null;
}

// ────────────────────────────────────────────────────────────────────────────
// User-defined starting layouts (per-user, local-only)
// ────────────────────────────────────────────────────────────────────────────

const USER_PRESETS_KEY = "designer:userPresets";

export interface UserPreset {
  id: string;
  name: string;
  /** Back-rank template: piece ids with `""` for blanks. Centered on apply. */
  backRank: PieceId[];
  /** Piece id to fill the second rank with (usually "P" or "S"). null = none. */
  pawnId: PieceId | null;
}

export function loadUserPresets(): UserPreset[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as UserPreset[];
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export function saveUserPresets(list: UserPreset[]) {
  try { localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(list)); } catch {}
}

export function upsertUserPreset(preset: UserPreset): UserPreset[] {
  const list = loadUserPresets();
  const idx = list.findIndex((p) => p.id === preset.id);
  if (idx >= 0) list[idx] = preset; else list.push(preset);
  saveUserPresets(list);
  return list;
}

export function deleteUserPreset(id: string): UserPreset[] {
  const list = loadUserPresets().filter((p) => p.id !== id);
  saveUserPresets(list);
  return list;
}

/** Apply a user preset on any board size. Pieces hug the outer files;
 *  extra space is added symmetrically between them and the centered cluster. */
export function buildUserPresetPlacements(preset: UserPreset, rows: number, cols: number): Placement[] {
  if (rows < 2 || cols < 2) return [];
  const wide = cols > rows;
  if (wide) {
    const back = centerBackRank(preset.backRank, rows);
    const out: Placement[] = [];
    back.forEach((i, r) => { if (i) out.push({ color: "w", pieceId: i, r, c: 0 }); });
    if (preset.pawnId) {
      for (let r = 0; r < rows; r++) out.push({ color: "w", pieceId: preset.pawnId, r, c: 1 });
    }
    return mirror(out, rows, cols);
  }
  const back = centerBackRank(preset.backRank, cols);
  const out: Placement[] = [];
  back.forEach((id, c) => { if (id) out.push({ color: "w", pieceId: id, r: 0, c }); });
  if (preset.pawnId) {
    for (let c = 0; c < cols; c++) out.push({ color: "w", pieceId: preset.pawnId, r: 1, c });
  }
  return mirror(out, rows, cols);
}

/** Inspect the current design and pull out a back rank + pawn row that can be
 *  saved as a user preset. Reads White's row 0 (or col 0 on wide boards) and
 *  picks the most common piece on rank 2 as the pawn. */
export function extractPresetFromDesign(design: Design, name: string): UserPreset {
  const wide = design.cols > design.rows;
  const len = wide ? design.rows : design.cols;
  const backRank: PieceId[] = new Array(len).fill("") as PieceId[];
  for (const p of design.placements) {
    if (p.color !== "w") continue;
    if (wide && p.c === 0) backRank[p.r] = p.pieceId;
    else if (!wide && p.r === 0) backRank[p.c] = p.pieceId;
  }
  // Trim leading/trailing blanks so the template can re-center on bigger boards.
  let start = 0; while (start < backRank.length && !backRank[start]) start++;
  let end = backRank.length; while (end > start && !backRank[end - 1]) end--;
  const trimmed = backRank.slice(start, end);
  const counts: Record<string, number> = {};
  for (const p of design.placements) {
    if (p.color !== "w") continue;
    const onPawnRank = wide ? p.c === 1 : p.r === 1;
    if (onPawnRank) counts[p.pieceId] = (counts[p.pieceId] ?? 0) + 1;
  }
  let pawnId: PieceId | null = null;
  let max = 0;
  for (const [id, n] of Object.entries(counts)) {
    if (n > max) { max = n; pawnId = id as PieceId; }
  }
  const id = (typeof crypto !== "undefined" && "randomUUID" in crypto)
    ? crypto.randomUUID()
    : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, name, backRank: trimmed, pawnId };
}

