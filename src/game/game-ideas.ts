/**
 * Ideas for a whole game, in a player's own kind of words, with what the Wizard makes of each when the
 * words weren't changed. A test plays the first move of every one.
 */
import type { PieceLook } from "@/looks/types";

export interface GameIdea {
  text: string;
  answer: { name: string; [k: string]: unknown };
  /** What a new piece in it looks like, by its name. */
  looks?: Record<string, PieceLook>;
}

const pawns = (n: number) => Array<string>(n).fill("P");
const lib = (id: string): PieceLook => ({ from: "library", id });

export const GAME_IDEAS: GameIdea[] = [
  {
    text: "Chess with dragons instead of rooks",
    answer: { name: "Dragon Chess", about: "Chess with a Dragon in each corner. There's no castling.", size: [8, 8], rows: [["D", "N", "B", "Q", "K", "B", "N", "D"], pawns(8)] },
  },
  {
    text: "A quick game on a small board, with spiders that freeze",
    answer: {
      name: "Spider Nest", about: "A small board and two Spiders a side. They freeze what comes close.", size: [7, 6], rows: [["R", "n1", "Q", "K", "n1", "R"], pawns(6)],
      pieces: [{ id: "n1", name: "Spider", structure: false, lines: [{ k: "own", v: {} }, { k: "magic", v: { does: "freeze", far: "near", often: "5" } }] }],
    },
    looks: { Spider: lib("animals/spider") },
  },
  {
    text: "Only horses, and a king to protect",
    answer: { name: "Stampede", about: "Seven Knights, a King and pawns on each side.", size: [8, 8], rows: [["N", "N", "N", "N", "K", "N", "N", "N"], pawns(8)] },
  },
  {
    text: "A big board with two queens, archers and wizards",
    answer: { name: "Great Hall", about: "A 10 by 10 board, with two Queens, Archers and Wizards on each side.", size: [10, 10], rows: [["R", "N", "W", "A", "Q", "K", "Q", "A", "N", "R"], pawns(10)] },
  },
  {
    text: "Chess with a lake in the middle that nobody can cross",
    answer: { name: "The Lake", about: "Chess with four squares cut out of the middle. Go around it.", size: [8, 8], rows: [["R", "N", "B", "Q", "K", "B", "N", "R"], pawns(8)], gone: [[4, 4], [4, 5], [5, 4], [5, 5]] },
  },
  {
    text: "Pawns that turn into whatever they take",
    answer: { name: "Shapeshifters", about: "Every pawn becomes the piece it takes.", size: [8, 8], rows: [["R", "N", "B", "Q", "K", "B", "N", "R"], Array<string>(8).fill("S")] },
  },
  {
    text: "Snowmen beside the king that freeze anyone who comes close",
    answer: {
      name: "Snow Guard", about: "Two Snowmen stand by the King in place of the Bishop and the Queen. They freeze an enemy beside them.", size: [8, 8], rows: [["R", "N", "B", "n1", "K", "n1", "N", "R"], pawns(8)],
      pieces: [{ id: "n1", name: "Snowman", structure: false, lines: [{ k: "own", v: {} }, { k: "magic", v: { does: "freeze", far: "next", often: "3" } }] }],
    },
    looks: { Snowman: lib("christmas/snowman") },
  },
  {
    text: "Catapults that throw pawns over the enemy",
    answer: {
      name: "Siege", about: "Catapults stand in the corners and throw their own pawns ahead. There's no castling.", size: [8, 8], rows: [["n1", "N", "B", "Q", "K", "B", "N", "n1"], pawns(8)],
      pieces: [{ id: "n1", name: "Catapult", structure: false, lines: [{ k: "own", v: {} }, { k: "team", v: { then: "throw", who: "P", far: "3", often: "3" } }] }],
    },
    looks: { Catapult: { from: "set", piece: "TR" } },
  },
];

/** The answer that was made beforehand, when the words are still the idea's own. */
export const gameIdeaFor = (text: string) => GAME_IDEAS.find((i) => i.text === text.trim());
export function someGameIdeas(n: number, last: string[] = [], roll: () => number = Math.random): GameIdea[] {
  const fresh = GAME_IDEAS.filter((i) => !last.includes(i.text)), from = fresh.length >= n ? fresh : GAME_IDEAS;
  return from.map((i) => ({ i, at: roll() })).sort((a, b) => a.at - b.at).slice(0, n).map((x) => x.i);
}
