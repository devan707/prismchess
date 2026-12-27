/** Lessons that are learned by doing: a small board, one piece in hand and one thing to do with it.
 *  A piece's lesson is set by hand once, and any game with that piece can use it. */
import { legalMovesFrom } from "./moves";
import { applyMove, initialStateFromDesign } from "./rules";
import type { Color, GameState, Move, PieceDef, PieceId, Square } from "./types";

interface SmallBoard {
  rows: number;
  cols: number;
  pieces: [Color, PieceId, number, number][];
  /** Taken before the lesson starts, so their ghosts are there for a Necromancer. */
  fallen?: [Color, PieceId, number, number][];
  /** The piece in hand. */
  from: Square;
}

export interface LessonBoard extends SmallBoard {
  /** Where it has to go or shoot. */
  to: Square;
  /** Its second step, for a piece that takes two. */
  then?: Square;
}

/** The same piece without a hand to hold: take every enemy, in any way and any number of turns.
 *  The enemies stand still. */
export interface MiniRound {
  title: string;
  line: string;
  board: SmallBoard;
  doneTitle: string;
  doneLine: string;
  /** Said when it can't be done any more. */
  lostTitle?: string;
  lostLine?: string;
}

export interface PieceLesson {
  title: string;
  line: string;
  /** Said between the two steps. */
  thenLine?: string;
  /** Under the board. */
  note?: string;
  board: LessonBoard;
  /** Said once it's done. */
  doneTitle: string;
  doneLine: string;
  round?: MiniRound;
}

/** By piece, or by what a pair does. */
export const PIECE_LESSONS: Record<string, PieceLesson> = {
  A: {
    title: "The Archer can shoot without moving.",
    line: "Tap the glowing piece to shoot it.",
    note: "The arrow flies over your own piece.",
    board: { rows: 5, cols: 5, pieces: [["w", "A", 1, 1], ["w", "S", 2, 2], ["b", "S", 3, 3]], from: { r: 1, c: 1 }, to: { r: 3, c: 3 } },
    doneTitle: "A hit, and it stayed where it was.",
    doneLine: "It shoots 2 or 3 squares away, diagonally.",
  },
  Z: {
    title: "The Assassin takes on its third step.",
    line: "Tap the glowing Archer to take it.",
    note: "The Assassin goes round the pawn to get there.",
    board: { rows: 5, cols: 5, pieces: [["w", "Z", 0, 2], ["b", "S", 2, 2], ["b", "A", 3, 2]], from: { r: 0, c: 2 }, to: { r: 3, c: 2 } },
    doneTitle: "It went round the pawn.",
    doneLine: "It always takes 3 steps, never in one straight line. The first two squares must be empty.",
  },
  S: {
    title: "This pawn is a Shapeshifter.",
    line: "Tap the glowing Dragon to take it.",
    note: "Until it takes something, it moves like a normal Pawn.",
    board: { rows: 5, cols: 5, pieces: [["w", "S", 1, 2], ["b", "D", 2, 3]], from: { r: 1, c: 2 }, to: { r: 2, c: 3 } },
    doneTitle: "It took a Dragon, so now it is one.",
    doneLine: "A Shapeshifter Pawn turns into whatever it takes.",
  },
  E: {
    title: "Shadow Knights jump in pairs.",
    line: "Tap the glowing pawn. Each Knight takes one.",
    note: "The other Knight makes the same jump, as in a mirror.",
    board: { rows: 5, cols: 6, pieces: [["w", "E", 0, 1], ["w", "E", 0, 4], ["b", "P", 2, 0], ["b", "P", 2, 5]], from: { r: 0, c: 1 }, to: { r: 2, c: 0 } },
    doneTitle: "One turn, two pawns.",
    doneLine: "If one of them can't make its jump, neither can.",
  },
  V: {
    title: "Twin Towers slide in pairs.",
    line: "Tap the glowing square.",
    note: "The other Tower slides too, and takes the Queen.",
    board: { rows: 5, cols: 6, pieces: [["w", "V", 0, 1], ["w", "V", 0, 4], ["b", "Q", 3, 4]], from: { r: 0, c: 1 }, to: { r: 3, c: 1 } },
    doneTitle: "The other Tower took the Queen.",
    doneLine: "They always stay across from each other, as in a mirror.",
  },
  pair: {
    title: "Take one of a pair and you get both.",
    line: "Tap the glowing Tower to take it.",
    board: { rows: 5, cols: 6, pieces: [["w", "B", 0, 1], ["b", "V", 3, 1], ["b", "V", 3, 4]], from: { r: 0, c: 1 }, to: { r: 3, c: 4 } },
    doneTitle: "Both Towers are gone.",
    doneLine: "Lose one of yours and you lose both.",
  },
  J: {
    title: "The Juggernaut charges.",
    line: "Tap the glowing Dragon.",
    note: "It takes everything on the way there.",
    board: { rows: 5, cols: 5, pieces: [["w", "J", 0, 1], ["w", "J", 0, 2], ["b", "S", 1, 1], ["b", "A", 2, 2], ["b", "D", 3, 1]], from: { r: 0, c: 1 }, to: { r: 3, c: 1 } },
    doneTitle: "Three at once.",
    doneLine: "It charges up to 5 squares forward, but it can't go back.",
    round: {
      title: "Now you try: take all three.",
      line: "It goes forward, or one square sideways.",
      board: { rows: 5, cols: 5, pieces: [["w", "J", 0, 0], ["w", "J", 0, 1], ["b", "S", 1, 0], ["b", "S", 2, 1], ["b", "A", 3, 3]], from: { r: 0, c: 0 } },
      doneTitle: "You took all three.",
      doneLine: "Almost nothing can take it from the front. Watch its sides.",
      lostTitle: "It went past one.",
      lostLine: "It can't go back. Start over, and stop sooner.",
    },
  },
  H: {
    title: "The King's Hand takes two steps.",
    line: "Tap the glowing pawn.",
    thenLine: "Now tap the next one.",
    note: "It can take a piece on each step.",
    board: { rows: 5, cols: 5, pieces: [["w", "H", 0, 1], ["b", "S", 1, 2], ["b", "S", 2, 3]], from: { r: 0, c: 1 }, to: { r: 1, c: 2 }, then: { r: 2, c: 3 } },
    doneTitle: "Two in one turn.",
    doneLine: "It isn't a king. Losing it doesn't end the game.",
    round: {
      title: "Now you try: take all four.",
      line: "To stop after one step, tap the King's Hand again.",
      board: { rows: 5, cols: 5, pieces: [["w", "H", 0, 2], ["b", "S", 1, 1], ["b", "S", 2, 0], ["b", "A", 3, 2], ["b", "S", 3, 4]], from: { r: 0, c: 2 } },
      doneTitle: "You took all four.",
      doneLine: "It can even step onto a square that's under attack.",
    },
  },
  M: {
    title: "The Necromancer brings pieces back.",
    line: "Tap the glowing ghost.",
    note: "You took this Dragon earlier.",
    board: { rows: 5, cols: 5, pieces: [["w", "M", 1, 1]], fallen: [["b", "D", 2, 2]], from: { r: 1, c: 1 }, to: { r: 2, c: 2 } },
    doneTitle: "Now the Dragon is yours.",
    doneLine: "It can bring your own pieces back too.",
    round: {
      title: "Now you try: take both pawns.",
      line: "Walk up to the Queen's ghost and bring it back.",
      board: { rows: 5, cols: 5, pieces: [["w", "M", 0, 1], ["b", "S", 3, 1], ["b", "S", 3, 3]], fallen: [["w", "Q", 2, 3]], from: { r: 0, c: 1 } },
      doneTitle: "You took both pawns.",
      doneLine: "A piece can come back only once.",
    },
  },
  Y: {
    title: "Next to a Prism, pieces change sides.",
    line: "Tap the glowing square and see.",
    board: { rows: 5, cols: 5, pieces: [["w", "Y", 2, 3], ["w", "Q", 0, 2]], from: { r: 0, c: 2 }, to: { r: 2, c: 2 } },
    doneTitle: "Your Queen is black now.",
    doneLine: "It works on enemy pieces too, so they can become yours.",
    round: {
      title: "Now you try: take both pawns.",
      line: "Keep off the shimmering squares. Even passing over them counts.",
      board: { rows: 5, cols: 5, pieces: [["w", "Y", 2, 2], ["w", "Q", 0, 1], ["b", "S", 4, 1], ["b", "S", 4, 4]], from: { r: 0, c: 1 } },
      doneTitle: "You took both, and kept your Queen.",
      doneLine: "Nothing can take the Prism, and it never moves.",
      lostTitle: "Your Queen changed sides.",
      lostLine: "Start over, and go around the Prism.",
    },
  },
};

/** The pieces people get wrong most, for each of our games that has a lesson. */
const GAME_LESSONS: Record<string, string[]> = {
  "builtin:menagerie-8": ["A", "Z", "S"],
  "builtin:house-of-mirrors-8": ["E", "V", "pair"],
  "builtin:grand-menagerie-12": ["J", "H", "M", "Y"],
};

export const lessonFor = (gameId: string): PieceLesson[] | null => GAME_LESSONS[gameId]?.map((id) => PIECE_LESSONS[id]) ?? null;

/** The board as it stands. It has no kings, so nobody can win or lose on it. */
export function lessonState(b: SmallBoard, own: PieceDef[] = []): GameState {
  const s = initialStateFromDesign({
    rows: b.rows,
    cols: b.cols,
    placements: b.pieces.map(([color, pieceId, r, c]) => ({ color, pieceId, r, c })),
    reserves: { w: {}, b: {} },
    customPieces: own,
  });
  for (const [color, id, r, c] of b.fallen ?? []) {
    s.corpses.push({ square: { r, c }, pieceId: id, originalOwner: color });
    s.captured[color === "w" ? "b" : "w"].push({ id, color });
  }
  return s;
}

const moveTo = (s: GameState, from: Square, to: Square): Move | null =>
  legalMovesFrom(s, from).find((m) => m.to.r === to.r && m.to.c === to.c) ?? null;

/** The move a lesson waits for, or null while the piece can't make it. */
export const lessonMove = (s: GameState, b: LessonBoard): Move | null =>
  s.pendingHand && b.then ? moveTo(s, b.to, b.then) : moveTo(s, b.from, b.to);

/** A move in a mini round, or null if the piece can't make it. The next turn is theirs again. */
export function roundMove(s: GameState, from: Square, to: Square): GameState | null {
  const m = moveTo(s, from, to);
  if (!m) return null;
  const next = applyMove(s, m);
  return next.pendingHand ? next : { ...next, turn: "w", enPassant: null };
}

/** How many enemies are left, and whether they can all still be taken. */
export function roundAt(s: GameState): { left: number; lost: boolean } {
  const rows = { w: [] as { id: PieceId; r: number }[], b: [] as { id: PieceId; r: number }[] };
  s.board.forEach((row, r) => row.forEach((p) => { if (p && p.id !== "Y") rows[p.color].push({ id: p.id, r }); }));
  const left = rows.b.length;
  // A Juggernaut never goes back, so what it has passed is out of reach.
  const passed = rows.w.every((p) => p.id === "J") && rows.b.some((e) => rows.w.every((p) => p.r > e.r));
  return { left, lost: left > 0 && passed };
}
