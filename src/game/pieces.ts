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

export const PIECE_LIBRARY: Record<PieceId, PieceDef> = {
  K: {
    id: "K",
    name: "King",
    glyph: "♚",
    royal: true,
    movement: { leaps: KING_OFFSETS },
    description: "Moves one square in any direction. Lose it and the game ends.",
  },
  Q: {
    id: "Q",
    name: "Queen",
    glyph: "♛",
    movement: { slides: QUEEN_DIRS },
    canBePromoted: true,
    description: "Slides any number of squares in any straight line.",
  },
  R: {
    id: "R",
    name: "Rook",
    glyph: "♜",
    movement: { slides: ROOK_DIRS },
    canBePromoted: true,
    description: "Slides along ranks and files.",
  },
  B: {
    id: "B",
    name: "Bishop",
    glyph: "♝",
    movement: { slides: BISHOP_DIRS },
    canBePromoted: true,
    description: "Slides diagonally.",
  },
  N: {
    id: "N",
    name: "Knight",
    glyph: "♞",
    movement: { leaps: KNIGHT_OFFSETS },
    canBePromoted: true,
    description: "Leaps in an L-shape; jumps other pieces.",
  },
  P: {
    id: "P",
    name: "Pawn",
    glyph: "♟",
    special: "pawn",
    description: "Forward one (or two from its start row). Captures diagonally. Promotes on the far rank.",
  },
  H: {
    id: "H",
    name: "King's Hand",
    glyph: "✋",
    emoji: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: "Takes up to two steps each turn, one square at a time in any direction. It can take a piece on either step. After the first step you can tap it again to stay there. It isn't a king, so it may step onto attacked squares, and losing it doesn't end the game.",
  },
  G: {
    id: "G",
    name: "Regent",
    glyph: "👑",
    emoji: true,
    royal: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: "A king that takes up to two steps each turn, one square at a time in any direction. It can take a piece on either step. After the first step you can tap it again to stay there. Neither step may put it in check. Trap it and the game ends.",
  },
  L: {
    id: "L",
    name: "Lich King",
    glyph: "☠️",
    emoji: true,
    royal: true,
    movement: { leaps: KING_OFFSETS },
    builtinCustom: true,
    description: "A king that takes up to two steps each turn, just like the Regent. It can take a piece on either step. After the first step you can tap it again to stay there. Neither step may put it in check. Trap it and the game ends.",
  },

  A: {
    id: "A",
    name: "Archer",
    glyph: "🏹",
    emoji: true,
    special: "archer",
    builtinCustom: true,
    description: "Moves or takes one square in any direction. It can also jump two squares forward, back or sideways to an empty square. Instead of moving, it can shoot an enemy two or three squares away diagonally. The arrow flies over other pieces, and the Archer stays where it is. It can't break a Barricade.",
  },
  D: {
    id: "D",
    name: "Dragon",
    glyph: "🐉",
    emoji: true,
    special: "dragon",
    builtinCustom: true,
    description: "Flies to any empty square on the board. It takes an enemy right next to it by moving there. Instead of moving, it can breathe fire on an enemy exactly two squares away, in a straight line or diagonally, as long as nothing stands between them. Then it stays where it is.",
  },
  X: {
    id: "X",
    name: "Barricade",
    glyph: "🧱",
    emoji: true,
    immobile: true,
    defaultReserve: 2,
    builtinCustom: true,
    description: "A wall that waits beside the board. On your turn, you can put it on an empty square right in front of one of your own pieces. It never moves and it blocks the way. It can't be taken from the front, only from the side or from behind, and never by a Pawn or an Archer. A Portal can't move it.",
  },
  T: {
    id: "T",
    name: "Portal",
    glyph: "🌀",
    emoji: true,
    special: "portal",
    builtinCustom: true,
    description: "Doesn't move or take pieces, but it can be taken. On your turn, it can trade places with any one of your own pieces, anywhere on the board. That can be your king, as long as he doesn't land in check. Juggernauts and Barricades are too heavy for it.",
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
    description: "Moves or takes one square diagonally. It can also bring back a piece that was taken right next to it: tap the ghost on that square. The Necromancer stays where it is. Your own pieces come back as they were, and enemy pieces come back on your side with a green glow. Only the last piece taken on a square can come back, and only once. Juggernauts, Barricades and Portals can't.",
  },
  S: {
    id: "S",
    name: "Shapeshifter Pawn",
    glyph: "🦎",
    emoji: true,
    special: "shapeshifter",
    builtinCustom: true,
    description: "Moves and takes like a Pawn. Each time it takes a piece, it turns into that piece for good. If it reaches the far end without taking, it promotes like a Pawn.",
  },
  J: {
    id: "J",
    name: "Juggernaut",
    glyph: "🛡️",
    emoji: true,
    special: "juggernaut",
    builtinCustom: true,
    description: "Fills two squares side by side. Each turn it can slide one square sideways, or charge one to five squares straight ahead and take every enemy in its way. One of your own pieces stops it. At the far end of the board it can only slide sideways. It can't be taken from the front, except by a Trebuchet. Take either half from the side or from behind and the whole piece is gone.",
  },
  Z: {
    id: "Z",
    name: "Assassin",
    glyph: "🗡️",
    emoji: true,
    special: "assassin",
    builtinCustom: true,
    description: "Sneaks three steps in one turn, each to a square next to the last. The first two squares must be empty, and it can take a piece only on the third. It can't walk in one straight line, turn back sharply or use a square twice. It always ends at least two squares from where it started, so it can't reach the squares right next to it.",
  },
  W: {
    id: "W",
    name: "Wizard",
    glyph: "🧙",
    emoji: true,
    special: "wizard",
    builtinCustom: true,
    description: "Slides any distance diagonally, like a Bishop. It also moves any distance in a straight line, but only onto squares of its own color, jumping over the squares between. So it never leaves the color it started on.",
  },
  Y: {
    id: "Y",
    name: "Prism",
    glyph: "🔺",
    emoji: true,
    immobile: true,
    special: "prism",
    builtinCustom: true,
    description: "Part of the board. It can't move or be taken, and it blocks the way. A piece that passes through one of the 8 squares around it changes sides. So does every piece still standing there at the end of each turn, so walk a piece you won away on your next turn. You can't make a move that would leave your king in check once pieces have changed sides. Kings, Juggernauts, Portals, Wizards and Necromancers don't change.",
  },
  E: {
    id: "E",
    name: "Shadow Knight",
    glyph: "🐴",
    emoji: true,
    special: "shadowKnight",
    builtinCustom: true,
    description: "Moves and takes like a Knight, together with its twin. When one jumps, the other makes the same jump as if in a mirror, left to right. Either or both can take a piece. If one of them can't make its jump, neither can. If one is taken, both are gone.",
  },
  V: {
    id: "V",
    name: "Twin Tower",
    glyph: "🏰",
    emoji: true,
    special: "twinTower",
    builtinCustom: true,
    description: "Moves and takes like a Rook, together with its twin. When one slides, the other slides as if in a mirror, left to right. Both ways must be clear, and either or both can take a piece. If one is taken, both are gone.",
  },
};

export const STANDARD_PIECE_IDS: PieceId[] = ["K", "Q", "R", "B", "N", "P"];
export const BUILTIN_CUSTOM_IDS: PieceId[] = ["H", "G", "L", "A", "D", "X", "T", "M", "S", "J", "Z", "W", "Y", "E", "V"];
export const ALL_BUILTIN_IDS: PieceId[] = [...STANDARD_PIECE_IDS, ...BUILTIN_CUSTOM_IDS];

/** Build a registry from the built-ins + user-defined pieces. */
export function buildRegistry(custom: PieceDef[] = []): Record<PieceId, PieceDef> {
  const reg: Record<PieceId, PieceDef> = {};
  for (const id of ALL_BUILTIN_IDS) reg[id] = PIECE_LIBRARY[id];
  for (const p of custom) reg[p.id] = p;
  return reg;
}
