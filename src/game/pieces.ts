import { knownPower } from "./powers";
import type { Offset, PieceDef, PieceId, SlideDir } from "./types";

const ROOK_DIRS: SlideDir[] = [
  { dr: 1, dc: 0 }, { dr: -1, dc: 0 }, { dr: 0, dc: 1 }, { dr: 0, dc: -1 },
];
const BISHOP_DIRS: SlideDir[] = [
  { dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 },
];
const QUEEN_DIRS: SlideDir[] = [...ROOK_DIRS, ...BISHOP_DIRS];
const KING_OFFSETS: Offset[] = QUEEN_DIRS.map((d) => ({ dr: d.dr, dc: d.dc }));
const KNIGHT_OFFSETS: Offset[] = [
  { dr: 2, dc: 1 }, { dr: 2, dc: -1 }, { dr: -2, dc: 1 }, { dr: -2, dc: -1 },
  { dr: 1, dc: 2 }, { dr: 1, dc: -2 }, { dr: -1, dc: 2 }, { dr: -1, dc: -2 },
];
// Archer: handled by `special: "archer"` in moves.ts. Movement = 1 king-step
// (no capture). Melee = 1 king-step capture. Ranged = diagonal-only shot at
// range 2 or 3 (jumps over intervening pieces, archer stays in place).

/** A king that takes two steps: the Regent and the Lich King. */
const ROYAL_STEPS = [
  "It's the king of its side. If it's trapped, the game is over.",
  "It takes up to 2 steps each turn, 1 square at a time in any direction.",
  "It can capture on either step.",
  "After the first step, you can tap it again to stay there.",
  "Neither step may put it in check.",
];

/** What each of our own pieces does, one idea on a line, in the words that players' pieces get
 *  (see explain.ts). */
export const PIECE_LINES: Record<PieceId, string[]> = {
  K: [
    "It goes 1 square in any direction.",
    "It can't step onto an attacked square.",
    "If it's trapped, the game is over.",
  ],
  Q: [
    "It goes any distance in any direction.",
    "Other pieces block its way.",
  ],
  R: [
    "It goes any distance in a straight line.",
    "Other pieces block its way.",
  ],
  B: [
    "It goes any distance diagonally.",
    "Other pieces block its way.",
  ],
  N: [
    "It jumps in an L: 2 squares straight, then 1 to the side.",
    "It jumps over anything in between.",
  ],
  P: [
    "It goes 1 square straight forward, or up to 2 from the square it starts on.",
    "It captures 1 square diagonally forward.",
    "At the far end it turns into another piece.",
  ],
  H: [
    "It takes up to 2 steps each turn, 1 square at a time in any direction.",
    "It can capture on either step.",
    "After the first step, you can tap it again to stay there.",
    "It isn't a king. It can step onto attacked squares, and losing it doesn't end the game.",
  ],
  A: [
    "It goes 1 square in any direction.",
    "It can also jump 2 squares forward, back or sideways, but it can't capture that way.",
    "Instead of moving, it can shoot an enemy 2 or 3 squares away diagonally. It stays where it is, and the arrow flies over other pieces.",
    "It can't capture a Barricade.",
  ],
  D: [
    "It flies to any empty square on the board, but it can't capture that way.",
    "It can capture an enemy 1 square away in any direction.",
    "Instead of moving, it can breathe fire on an enemy exactly 2 squares away in any direction. It stays where it is.",
    "A piece in between blocks the fire.",
  ],
  X: [
    "It waits beside the board. Putting it down is your turn.",
    "It goes on an empty square right in front of one of your own pieces.",
    "It never moves, and it blocks the way.",
    "It can be captured only from the side or from behind. A Knight or a Trebuchet can also do it from the front.",
    "Pawns, Archers and Necromancers can't capture it.",
    "A Portal can't move it.",
  ],
  T: [
    "It doesn't move or capture, but it can be captured.",
    "On your turn, it can trade places with one of your own pieces, anywhere on the board.",
    "That can be your king, as long as he doesn't land in check.",
    "It can't move a Juggernaut or a Barricade.",
  ],
  M: [
    "It goes 1 square diagonally.",
    "Instead of moving, it can bring back a piece that was captured right next to it. Tap the ghost on that square.",
    "Your own pieces come back as they were. Enemy pieces come back on your side, with a green glow.",
    "Only the last piece captured on a square can come back, and only once.",
    "Juggernauts, Barricades and Portals can't come back.",
  ],
  S: [
    "It moves and captures like a Pawn.",
    "Each time it captures a piece, it turns into that piece for good.",
    "If it reaches the far end without capturing, it turns into another piece, like a Pawn.",
  ],
  J: [
    "It fills 2 squares side by side.",
    "It goes 1 square sideways, or charges up to 5 squares straight forward.",
    "It captures every enemy in its way.",
    "Your own pieces stop it. So do enemy Juggernauts, Barricades and the Prism.",
    "It can't be captured from the front, except by a Knight or a Trebuchet.",
    "Capture either half from the side or from behind, and the whole piece is gone.",
  ],
  Z: [
    "It takes 3 steps each turn, each to a square next to the last.",
    "The first 2 squares must be empty. It can capture only on the third.",
    "It can't go in one straight line, turn back sharply or use a square twice.",
    "It always ends at least 2 squares from where it started.",
  ],
  W: [
    "It goes any distance diagonally.",
    "It also goes any distance in a straight line, but it lands only on squares of its own color.",
    "It jumps over the other color. Pieces on its own color block its way.",
    "It never leaves the color it started on.",
  ],
  Y: [
    "It's part of the board. It never moves, can't be captured and blocks the way.",
    "A piece that passes through one of the 8 squares around it changes sides.",
    "So does every piece still on them at the end of each turn. Move a piece you won away on your next turn.",
    "You can't make a move that leaves your king in check once pieces have changed sides.",
    "Kings, Juggernauts, Portals, Wizards and Necromancers don't change.",
  ],
  E: [
    "It jumps in an L like a Knight, together with its twin.",
    "The twin makes the same jump as in a mirror, left to right.",
    "Either or both can capture.",
    "If one of them can't make its jump, neither can.",
    "If one is captured, both are gone.",
  ],
  V: [
    "It goes any distance in a straight line, together with its twin.",
    "The twin makes the same move as in a mirror, left to right.",
    "Other pieces block the way of both.",
    "Either or both can capture.",
    "If one is captured, both are gone.",
  ],
  G: ROYAL_STEPS,
  L: ROYAL_STEPS,
};

export const PIECE_LIBRARY: Record<PieceId, PieceDef> = {
  K: {
    id: "K",
    name: "King",
    glyph: "♚",
    royal: true,
    movement: { leaps: KING_OFFSETS },
    description: PIECE_LINES.K.join(" "),
  },
  Q: {
    id: "Q",
    name: "Queen",
    glyph: "♛",
    movement: { slides: QUEEN_DIRS },
    canBePromoted: true,
    description: PIECE_LINES.Q.join(" "),
  },
  R: {
    id: "R",
    name: "Rook",
    glyph: "♜",
    movement: { slides: ROOK_DIRS },
    canBePromoted: true,
    description: PIECE_LINES.R.join(" "),
  },
  B: {
    id: "B",
    name: "Bishop",
    glyph: "♝",
    movement: { slides: BISHOP_DIRS },
    canBePromoted: true,
    description: PIECE_LINES.B.join(" "),
  },
  N: {
    id: "N",
    name: "Knight",
    glyph: "♞",
    movement: { leaps: KNIGHT_OFFSETS },
    canBePromoted: true,
    description: PIECE_LINES.N.join(" "),
  },
  P: {
    id: "P",
    name: "Pawn",
    glyph: "♟",
    special: "pawn",
    description: PIECE_LINES.P.join(" "),
  },
  H: {
    id: "H",
    name: "King's Hand",
    glyph: "✋",
    emoji: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: PIECE_LINES.H.join(" "),
  },
  G: {
    id: "G",
    name: "Regent",
    glyph: "👑",
    emoji: true,
    royal: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: PIECE_LINES.G.join(" "),
  },
  L: {
    id: "L",
    name: "Lich King",
    glyph: "☠️",
    emoji: true,
    royal: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: PIECE_LINES.L.join(" "),
  },

  A: {
    id: "A",
    name: "Archer",
    glyph: "🏹",
    emoji: true,
    special: "archer",
    builtinCustom: true,
    description: PIECE_LINES.A.join(" "),
  },
  D: {
    id: "D",
    name: "Dragon",
    glyph: "🐉",
    emoji: true,
    special: "dragon",
    builtinCustom: true,
    description: PIECE_LINES.D.join(" "),
  },
  X: {
    id: "X",
    name: "Barricade",
    glyph: "🧱",
    emoji: true,
    immobile: true,
    defaultReserve: 2,
    builtinCustom: true,
    description: PIECE_LINES.X.join(" "),
  },
  T: {
    id: "T",
    name: "Portal",
    glyph: "🌀",
    emoji: true,
    special: "portal",
    builtinCustom: true,
    description: PIECE_LINES.T.join(" "),
  },
  M: {
    id: "M",
    name: "Necromancer",
    glyph: "💀",
    emoji: true,
    movement: { leaps: [
      { dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 },
    ] },
    special: "necromancer",
    builtinCustom: true,
    description: PIECE_LINES.M.join(" "),
  },
  S: {
    id: "S",
    name: "Shapeshifter Pawn",
    glyph: "🦎",
    emoji: true,
    special: "shapeshifter",
    builtinCustom: true,
    description: PIECE_LINES.S.join(" "),
  },
  J: {
    id: "J",
    name: "Juggernaut",
    glyph: "🛡️",
    emoji: true,
    special: "juggernaut",
    builtinCustom: true,
    description: PIECE_LINES.J.join(" "),
  },
  Z: {
    id: "Z",
    name: "Assassin",
    glyph: "🗡️",
    emoji: true,
    special: "assassin",
    builtinCustom: true,
    description: PIECE_LINES.Z.join(" "),
  },
  W: {
    id: "W",
    name: "Wizard",
    glyph: "🧙",
    emoji: true,
    special: "wizard",
    builtinCustom: true,
    description: PIECE_LINES.W.join(" "),
  },
  Y: {
    id: "Y",
    name: "Prism",
    glyph: "🔺",
    emoji: true,
    immobile: true,
    special: "prism",
    builtinCustom: true,
    description: PIECE_LINES.Y.join(" "),
  },
  E: {
    id: "E",
    name: "Shadow Knight",
    glyph: "🐴",
    emoji: true,
    special: "shadowKnight",
    builtinCustom: true,
    description: PIECE_LINES.E.join(" "),
  },
  V: {
    id: "V",
    name: "Twin Tower",
    glyph: "🏰",
    emoji: true,
    special: "twinTower",
    builtinCustom: true,
    description: PIECE_LINES.V.join(" "),
  },
};

export const STANDARD_PIECE_IDS: PieceId[] = ["K", "Q", "R", "B", "N", "P"];
export const BUILTIN_CUSTOM_IDS: PieceId[] = ["H", "G", "L", "A", "D", "X", "T", "M", "S", "J", "Z", "W", "Y", "E", "V"];
export const ALL_BUILTIN_IDS: PieceId[] = [...STANDARD_PIECE_IDS, ...BUILTIN_CUSTOM_IDS];

/** What players call their pieces, for a sentence about a piece that names another one. */
const called = new Map<PieceId, string>();
export const nameOfPiece = (id: PieceId) => PIECE_LIBRARY[id]?.name ?? called.get(id) ?? "piece";
export function rememberNames(pieces: Pick<PieceDef, "id" | "name">[]): void {
  if (called.size > 5000) called.clear();
  for (const p of pieces) if (p.name) called.set(p.id, p.name);
}

/** How many of other pieces one can bring along. */
export const MAX_NEEDS = 12;

/** Build a registry from the built-ins + user-defined pieces. */
export function buildRegistry(custom: PieceDef[] = []): Record<PieceId, PieceDef> {
  const reg: Record<PieceId, PieceDef> = {};
  for (const id of ALL_BUILTIN_IDS) reg[id] = PIECE_LIBRARY[id];
  const known = (p: PieceDef) => (p.power && !knownPower(p.power) ? { ...p, power: undefined } : p);
  // A piece in the game itself goes before the copy that another one brought along.
  for (const p of custom) for (const need of Array.isArray(p.needs) ? p.needs.slice(0, MAX_NEEDS) : []) if (need?.id?.startsWith("u:")) reg[need.id] = known(need);
  for (const p of custom) reg[p.id] = known(p);
  rememberNames(Object.values(reg).filter((p) => !PIECE_LIBRARY[p.id]));
  return reg;
}
