/** The computer plays a game against itself a few times, to know what it's like before anybody says
 *  something about it. */
import { PIECE_LIBRARY } from "../pieces";
import { gameStatus } from "../rules";
import { getPiecePoints, ROYAL_OR_FIXTURE_IDS } from "../pieceValue";
import type { Color, Design, GameState, Piece, PieceId } from "../types";
import { highlights } from "./highlights";
import { canPractice, Practice, randomFrom } from "./practice";

/** A piece by name and side, and how often it did something. */
export interface Did { name: string; side: Color; n: number }
export interface Played {
  games: number;
  white: number;
  black: number;
  draws: number;
  /** Turns of each side, on average. */
  turns: number;
  /** Who took the most, whose side it was on, and how many in all of them together. */
  taker?: Did;
  /** Who gave the checkmate most often. */
  mater?: Did;
  /** The shortest game, and who won it. */
  quick?: { turns: number; winner: Color };
  /** The biggest catch: the least that took the most. */
  catch?: { by: string; what: string };
  /** Pieces that never took anything and never got taken. */
  idle: string[];
  /** What really happened, one sentence each: see highlights.ts. */
  happened?: string[];
}

/** Null for a game the computer can't play. Stops after `ms`, but plays one to the end. */
export function playItself(design: Design, { games = 6, ms = 3000, seed = 7, now = () => Date.now() }: { games?: number; ms?: number; seed?: number; now?: () => number } = {}): Played | null {
  if (!canPractice(design)) return null;
  const until = now() + ms, player = new Practice(design, randomFrom(seed));
  const name = (id: PieceId) => design.customPieces.find((p) => p.id === id)?.name ?? PIECE_LIBRARY[id]?.name ?? id;
  const took = new Map<string, number>(), mated = new Map<string, number>(), busy = new Set<PieceId>();
  const more = (to: Map<string, number>, p: Piece) => to.set(`${p.color}${p.id}`, (to.get(`${p.color}${p.id}`) ?? 0) + 1);
  const most = (of: Map<string, number>): Did | undefined => { const [k, n] = [...of].sort((a, b) => b[1] - a[1])[0] ?? []; return k ? { name: name(k.slice(1)), side: k[0] as Color, n: n! } : undefined; };
  const worth = (s: GameState, id: PieceId) => (ROYAL_OR_FIXTURE_IDS.has(id) ? 0 : getPiecePoints(id, s.registry[id]));
  const out = { games: 0, white: 0, black: 0, draws: 0 }, plies: number[] = [], ends: GameState[] = [];
  let quick: Played["quick"], big: { gap: number; by: PieceId; what: PieceId } | undefined;
  while (out.games < games && (!out.games || now() < until)) {
    let end: GameState | null = null;
    const g = player.game(null, (m, after) => {
      end = after;
      if (m.captured) {
        more(took, m.piece);
        busy.add(m.piece.id).add(m.captured.id);
        // The King takes for free, so that's no catch.
        const gap = ROYAL_OR_FIXTURE_IDS.has(m.piece.id) ? 0 : worth(after, m.captured.id) - worth(after, m.piece.id);
        if (gap > (big?.gap ?? 4)) big = { gap, by: m.piece.id, what: m.captured.id };
      }
      if (gameStatus(after).kind === "checkmate") more(mated, m.piece);
    });
    if (end) ends.push(end);
    out.games++;
    out[g.r === 1 ? "white" : g.r === 0 ? "black" : "draws"]++;
    plies.push(g.plies);
    if (g.r !== 0.5 && g.plies < (quick?.turns ?? Infinity)) quick = { turns: g.plies, winner: g.r ? "w" : "b" };
  }
  const taker = most(took), mater = most(mated);
  const onBoard = [...new Set(design.placements.map((p) => p.pieceId))];
  return {
    ...out,
    turns: Math.round(plies.reduce((a, b) => a + b, 0) / plies.length / 2),
    ...(taker ? { taker } : {}), ...(mater ? { mater } : {}),
    ...(quick ? { quick: { ...quick, turns: Math.ceil(quick.turns / 2) } } : {}),
    ...(big ? { catch: { by: name(big.by), what: name(big.what) } } : {}),
    idle: onBoard.filter((id) => !busy.has(id) && !ROYAL_OR_FIXTURE_IDS.has(id)).map(name),
    happened: highlights(ends, design.placements, name),
  };
}

const SIDE: Record<Color, string> = { w: "White", b: "Black" };
const times = (n: number) => (n === 1 ? "once" : `${n} times`);
export function playedInWords(p: Played): string {
  return [
    `Played ${times(p.games)}. White won ${p.white}, Black won ${p.black}, draws ${p.draws}.`,
    `A game took about ${p.turns} turns for each side.${p.quick ? ` The fastest win took ${p.quick.turns}, for ${SIDE[p.quick.winner]}.` : ""}`,
    ...(p.taker ? [`${SIDE[p.taker.side]}'s ${p.taker.name} took the most: ${p.taker.n} pieces in all.`] : []),
    ...(p.mater ? [`${SIDE[p.mater.side]}'s ${p.mater.name} gave the checkmate ${times(p.mater.n)}.`] : []),
    ...(p.catch ? [`The biggest surprise: a ${p.catch.by} took a ${p.catch.what}.`] : []),
    ...(p.idle.length ? [`Never took anything and was never taken: ${p.idle.join(", ")}.`] : []),
  ].join(" ");
}
