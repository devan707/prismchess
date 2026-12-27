/** Lessons that are learned by doing: a small board, one piece in hand and one thing to do with it.
 *  A piece's lesson is set by hand once, and any game with that piece can use it. */
import { legalMovesFrom } from "./moves";
import { initialStateFromDesign } from "./rules";
import type { Color, GameState, Move, PieceDef, PieceId, Square } from "./types";

export interface LessonBoard {
  rows: number;
  cols: number;
  pieces: [Color, PieceId, number, number][];
  /** The piece in hand, and where it has to go or shoot. */
  from: Square;
  to: Square;
}

export interface PieceLesson {
  title: string;
  line: string;
  /** Under the board. */
  note?: string;
  board: LessonBoard;
  /** Said once it's done. */
  doneTitle: string;
  doneLine: string;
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
    line: "Tap the glowing square. The other Tower takes the Queen.",
    note: "They stay across from each other, as in a mirror.",
    board: { rows: 5, cols: 6, pieces: [["w", "V", 0, 1], ["w", "V", 0, 4], ["b", "Q", 3, 4]], from: { r: 0, c: 1 }, to: { r: 3, c: 1 } },
    doneTitle: "The other Tower took the Queen.",
    doneLine: "You move one, and the other can do the taking.",
  },
  pair: {
    title: "Take one of a pair and you get both.",
    line: "Tap the glowing Tower to take it.",
    board: { rows: 5, cols: 6, pieces: [["w", "B", 0, 1], ["b", "V", 3, 1], ["b", "V", 3, 4]], from: { r: 0, c: 1 }, to: { r: 3, c: 4 } },
    doneTitle: "Both Towers are gone.",
    doneLine: "Yours go the same way, so guard them both.",
  },
};

/** The pieces people get wrong most, for each of our games that has a lesson. */
const GAME_LESSONS: Record<string, string[]> = {
  "builtin:menagerie-8": ["A", "Z", "S"],
  "builtin:house-of-mirrors-8": ["E", "V", "pair"],
};

export const lessonFor = (gameId: string): PieceLesson[] | null => GAME_LESSONS[gameId]?.map((id) => PIECE_LESSONS[id]) ?? null;

/** The board as it stands. It has no kings, so nobody can win or lose on it. */
export function lessonState(b: LessonBoard, own: PieceDef[] = []): GameState {
  return initialStateFromDesign({
    rows: b.rows,
    cols: b.cols,
    placements: b.pieces.map(([color, pieceId, r, c]) => ({ color, pieceId, r, c })),
    reserves: { w: {}, b: {} },
    customPieces: own,
  });
}

/** The move a lesson waits for, or null while the piece can't make it. */
export const lessonMove = (s: GameState, b: LessonBoard): Move | null =>
  legalMovesFrom(s, b.from).find((m) => m.to.r === b.to.r && m.to.c === b.to.c) ?? null;
