/** The computer plays a game against itself a few times, to know what it's like before anybody says
 *  something about it. */
import { PIECE_LIBRARY } from "../pieces";
import { gameStatus } from "../rules";
import type { Design, PieceId } from "../types";
import { canPractice, Practice, randomFrom } from "./practice";

export interface Played {
  games: number;
  white: number;
  black: number;
  draws: number;
  /** Turns of each side, on average, and in the shortest one. */
  turns: number;
  shortest: number;
  /** Games that a Pawn ended with checkmate. */
  pawnMates: number;
  /** Who took the most, by name, and how many in all of them together. */
  taker?: { name: string; took: number };
  /** Pieces that never took anything and never got taken. */
  idle: string[];
}

/** Null for a game the computer can't play. Stops after `ms`, but plays one to the end. */
export function playItself(design: Design, { games = 6, ms = 3000, seed = 7, now = () => Date.now() }: { games?: number; ms?: number; seed?: number; now?: () => number } = {}): Played | null {
  if (!canPractice(design)) return null;
  const until = now() + ms, player = new Practice(design, randomFrom(seed));
  const name = (id: PieceId) => design.customPieces.find((p) => p.id === id)?.name ?? PIECE_LIBRARY[id]?.name ?? id;
  const took = new Map<PieceId, number>(), busy = new Set<PieceId>(), royal = new Set(["K"]);
  const out = { games: 0, white: 0, black: 0, draws: 0, pawnMates: 0 }, plies: number[] = [];
  while (out.games < games && (!out.games || now() < until)) {
    let pawnMate = false;
    const g = player.game(null, (m, after) => {
      if (m.captured) {
        took.set(m.piece.id, (took.get(m.piece.id) ?? 0) + 1);
        busy.add(m.piece.id).add(m.captured.id);
      }
      pawnMate = m.piece.id === "P" && gameStatus(after).kind === "checkmate";
    });
    out.games++;
    out[g.r === 1 ? "white" : g.r === 0 ? "black" : "draws"]++;
    if (pawnMate) out.pawnMates++;
    plies.push(g.plies);
  }
  const best = [...took].sort((a, b) => b[1] - a[1])[0];
  const onBoard = [...new Set(design.placements.map((p) => p.pieceId))];
  return {
    ...out,
    turns: Math.round(plies.reduce((a, b) => a + b, 0) / plies.length / 2),
    shortest: Math.ceil(Math.min(...plies) / 2),
    ...(best ? { taker: { name: name(best[0]), took: best[1] } } : {}),
    idle: onBoard.filter((id) => !busy.has(id) && !royal.has(id)).map(name),
  };
}

const times = (n: number) => (n === 1 ? "once" : `${n} times`);
export function playedInWords(p: Played): string {
  return [
    `Played ${times(p.games)}. White won ${p.white}, Black won ${p.black}, draws ${p.draws}.`,
    `A game took about ${p.turns} turns for each side, the shortest ${p.shortest}.`,
    ...(p.taker ? [`The ${p.taker.name} took the most: ${p.taker.took} pieces in all.`] : []),
    ...(p.pawnMates ? [`A Pawn gave the checkmate ${times(p.pawnMates)}.`] : []),
    ...(p.idle.length ? [`Never took anything and was never taken: ${p.idle.join(", ")}.`] : []),
  ].join(" ");
}
