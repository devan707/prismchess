/** What really happened while the computer played a game against itself, one plain sentence each. Every
 *  sentence stands alone and comes from the moves, so whoever tells of it has nothing to guess. */
import { isFirst } from "../big";
import { findRoyals } from "../board";
import { attackersOf } from "./evaluate";
import { getPiecePoints, ROYAL_OR_FIXTURE_IDS } from "../pieceValue";
import { gameStatus } from "../rules";
import type { Color, GameState, Move, Piece, PieceId } from "../types";

const SIDE: Record<Color, string> = { w: "White", b: "Black" };
const other = (c: Color): Color => (c === "w" ? "b" : "w");
export const many = (name: string) => (/man$/i.test(name) ? name.replace(/an$/, "en") : /(s|x|ch|sh)$/i.test(name) ? `${name}es` : /[^aeiou]y$/i.test(name) ? name.replace(/y$/, "ies") : `${name}s`);
const times = (n: number) => (n === 1 ? "once" : `${n} times`);
/** All that one move took. */
const gone = (m: Move): Piece[] => [...(m.captured ? [m.captured] : []), ...(m.took ?? []).map((t) => t.piece), ...(m.juggTrampled ?? []), ...(m.partnerCaptured ? [m.partnerCaptured] : [])].filter((p) => p.color !== m.piece.color);

/** `ends` is how each finished game stood at the end, with all its moves. `start` is who began on the board. */
export function highlights(ends: GameState[], start: { pieceId: PieceId; color: Color; r?: number; c?: number }[], name: (id: PieceId) => string): string[] {
  if (!ends.length) return [];
  const all = ends.length === 1 ? "in the one game" : `over all ${ends.length} games`, one = ends.length === 1 ? "" : " in one game";
  const worth = (s: GameState, p: Piece) => (ROYAL_OR_FIXTURE_IDS.has(p.id) ? 0 : getPiecePoints(p.id, s.registry[p.id]));
  const took = new Map<string, number>(), mates = new Map<string, number>(), busy = new Set<PieceId>();
  const add = (to: Map<string, number>, p: Piece) => to.set(`${p.color}${p.id}`, (to.get(`${p.color}${p.id}`) ?? 0) + 1);
  const best = (of: Map<string, number>) => [...of].sort((a, b) => b[1] - a[1])[0];
  const who = (k: string) => `${SIDE[k[0] as Color]}'s ${name(k.slice(1))}`;
  let quick: { turns: number; say: string } | undefined, big: { gap: number; say: string } | undefined, king: { n: number; say: string } | undefined;
  let few: { gap: number; say: string } | undefined, lost: { turn: number; say: string } | undefined, haul: { n: number; say: string } | undefined, small: { worth: number; key: string } | undefined;
  let long: { turns: number; say: string } | undefined, turned: string | undefined, bare = 0, grown: { n: number; say: string } | undefined;
  // For what never moved and what took nothing. Whatever isn't certain counts as if it did.
  const moved = new Set<PieceId>(), hunted = new Set<PieceId>(), wins = { w: 0, b: 0 };
  const from = (q?: { r: number; c: number } | null) => { for (const p of start) if (q && p.r === q.r && p.c === q.c) moved.add(p.pieceId); };
  let turnsAll = 0, fell = 0, openMate = false;
  /** The one piece that gives check, when only one does. */
  const checker = (s: GameState, by: Color): Piece | null => {
    const kings = findRoyals(s, other(by));
    if (kings.length !== 1) return null;
    const hit = attackersOf(s, kings[0]!, by);
    return hit.length === 1 ? s.board[hit[0]!.from.r]?.[hit[0]!.from.c] ?? null : null;
  };
  for (const s of ends) {
    const st = gameStatus(s), moves = s.history, winner = "winner" in st ? st.winner : null, kings = { w: 0, b: 0 }, ups = new Map<string, number>();
    let turn = 0;
    if (winner) wins[winner]++;
    moves.forEach((m, i) => {
      if (m.piece.color === "w" && moves[i - 1]?.piece.color !== "w") turn++;
      const at = Math.max(turn, 1), them = gone(m), by = `${SIDE[m.piece.color]}'s ${name(m.piece.id)}`;
      fell += them.length + (m.blown?.length ?? 0);
      for (const p of [m.piece, m.partnerPiece, m.swappedWith, m.target]) if (p) moved.add(p.id);
      for (const q of [m.rookFrom, m.partnerFrom, m.mate?.from, ...(m.mates ?? []).map((x) => x.from), ...(m.juggFrom ?? [])]) from(q);
      if (them.length || m.blown?.length || m.turned?.length) for (const p of [m.piece, m.partnerPiece]) if (p) hunted.add(p.id);
      for (const b of m.blown ?? []) busy.add(b.piece.id);
      for (const p of them) {
        add(took, m.piece);
        busy.add(m.piece.id).add(p.id);
        const royal = ROYAL_OR_FIXTURE_IDS.has(m.piece.id), gap = royal ? 0 : worth(s, p) - worth(s, m.piece);
        if (gap > (big?.gap ?? 4)) big = { gap, say: `${by} took ${SIDE[p.color]}'s ${name(p.id)}${one}.` };
        if (m.piece.id === "K") kings[m.piece.color]++;
        // The one who lost it still won. A trade doesn't count.
        const traded = [moves[i - 1], moves[i + 1]].some((x) => x && x.piece.color === p.color && gone(x).some((q) => worth(s, q) >= worth(s, p) - 2));
        if (winner === p.color && !traded && worth(s, p) >= 7 && at < (lost?.turn ?? 16)) lost = { turn: at, say: `${SIDE[p.color]} lost a ${name(p.id)} on turn ${at}${one}, and won that game anyway.` };
      }
      if (them.length > (haul?.n ?? 1)) haul = { n: them.length, say: `${by} took ${them.length} pieces in a single move${one}.` };
      if (m.turned?.length && !turned) turned = `${SIDE[other(m.turned[0]!.piece.color)]}'s ${name(m.turned[0]!.piece.id)} was turned to ${SIDE[m.turned[0]!.piece.color]}'s side${one}.`;
      if (m.promotion) { const k = `${m.piece.color}${m.piece.id}>${m.promotion}`; ups.set(k, (ups.get(k) ?? 0) + 1); }
    });
    const turns = turn, last = moves[moves.length - 1];
    turnsAll += turns;
    for (const c of ["w", "b"] as const) if (kings[c] > (king?.n ?? 3)) king = { n: kings[c], say: `${SIDE[c]}'s King took ${kings[c]} pieces himself${one}.` };
    for (const [k, n] of ups) if (n > (grown?.n ?? 1)) { const [from, to] = k.slice(1).split(">"); grown = { n, say: `${n} of ${SIDE[k[0] as Color]}'s ${many(name(from!))} turned into ${many(name(to!))}${one}.` }; }
    const mate = st.kind === "checkmate" && last ? checker(s, last.piece.color) : null;
    if (st.kind === "checkmate" && !mate) openMate = true;
    if (mate) {
      add(mates, mate);
      const w = worth(s, mate);
      if (w > 0 && w < (small?.worth ?? 4)) small = { worth: w, key: `${mate.color}${mate.id}` };
    }
    if (winner && turns < (quick?.turns ?? Infinity)) quick = { turns, say: `The quickest ending: ${SIDE[winner]} won on turn ${turns}${st.kind === "checkmate" ? mate ? `, and the ${name(mate.id)} gave checkmate` : ", and it ended in checkmate" : ""}.` };
    const left = { w: 0, b: 0 };
    for (const row of s.board) for (const p of row) if (p && p.id !== "Y" && isFirst(p)) left[p.color]++;
    if (winner) { const gap = left[other(winner)] - left[winner]; if (gap > (few?.gap ?? 1)) few = { gap, say: `${SIDE[winner]} won${one} with ${left[winner]} ${left[winner] === 1 ? "piece" : "pieces"} left against ${left[other(winner)]}.` }; }
    else {
      if (left.w === 1 && left.b === 1) bare++;
      if (turns >= 80 && turns > (long?.turns ?? 0)) long = { turns, say: st.kind === "playing" ? `One game was stopped after ${turns} turns, because nobody had won it.` : `The longest game went on for ${turns} turns, and nobody won it.` };
    }
  }
  const most = best(took), mate = best(mates), stood = (k: string) => start.filter((p) => p.pieceId === k.slice(1) && p.color === k[0]).length;
  const kinds = [...new Set(start.map((p) => p.pieceId))].filter((id) => !ROYAL_OR_FIXTURE_IDS.has(id));
  // What can't move by its own rules isn't worth a word.
  const still = kinds.filter((id) => !moved.has(id) && !ends[0]!.registry[id]?.immobile), idle = kinds.filter((id) => !busy.has(id) && !still.includes(id));
  const tame = kinds.filter((id) => moved.has(id) && !hunted.has(id) && !idle.includes(id));
  const n = ends.length, turns = Math.round(turnsAll / n), open = n - wins.w - wins.b;
  const side = n < 4 ? null : (["w", "b"] as const).find((c) => wins[c] >= n * 0.8 || (wins[c] >= 3 && !wins[other(c)]));
  const both = (of: Map<string, number>, id: PieceId) => (of.get(`w${id}`) ?? 0) + (of.get(`b${id}`) ?? 0);
  // Pieces that aren't the game's own. How they do is what a maker wants to hear.
  const fresh = kinds.filter((id) => id.startsWith("u:") && both(took, id)).slice(0, 4);
  // How the game itself holds up, for praise and for what would help.
  const shape = [
    ...(side ? [`${SIDE[side]} won ${wins[side] === n ? `all ${n}` : `${wins[side]} of the ${n}`} games${wins[other(side)] ? "" : `, and ${SIDE[other(side)]} won none`}.`] : []),
    ...(!side && n - open >= 4 && Math.abs(wins.w - wins.b) <= 1 ? [`It was close: White won ${wins.w} of the ${n} games and Black won ${wins.b}.`] : []),
    ...(n >= 2 && open >= n / 2 ? [`${open === n ? `None of the ${n} games` : `Only ${n - open} of the ${n} games`} had a winner.`] : []),
    ...(turns <= 15 ? [`The games end quickly, after about ${turns} turns for each side.`] : turns >= 65 ? [`The games go on for long, about ${turns} turns for each side.`] : []),
    ...(!fell ? [`Nothing was taken, ${all}.`] : fell / n < 3 ? [`Hardly anything was taken: ${fell} ${fell === 1 ? "piece" : "pieces"}, ${all}.`] : []),
    ...fresh.map((id) => `The new piece ${name(id)}: ${both(took, id)} ${both(took, id) === 1 ? "piece" : "pieces"} taken${both(mates, id) ? ` and checkmate given ${times(both(mates, id))}` : openMate ? "" : ", and no checkmate given"}, by both sides together, ${all}.`),
    ...(still.length ? [`Never moved, ${all}: ${still.map(name).join(", ")}.`] : []),
    ...(tame.length ? [`Moved but never took anything, ${all}: ${tame.map(name).join(", ")}.`] : []),
  ];
  return [
    ...(most ? [stood(most[0]) > 1 ? `${SIDE[most[0][0] as Color]}'s ${stood(most[0])} ${many(name(most[0].slice(1)))} took ${most[1]} pieces between them, ${all}. No other kind of piece took more.` : `${who(most[0])} took ${most[1]} pieces, ${all}. No other kind of piece took more.`] : []),
    ...(mate ? [`${who(mate[0])} gave checkmate ${times(mate[1])}, ${all}.`] : []),
    ...(small && small.key !== mate?.[0] ? [`${who(small.key)} gave checkmate${one}.`] : []),
    ...[quick, big, lost, few, king, haul, grown, long].flatMap((x) => (x ? [x.say] : [])),
    ...(turned ? [turned] : []),
    ...(bare ? [`${bare === 1 ? "One game" : `${bare} games`} ended with one piece left on each side.`] : []),
    ...(idle.length ? [`Never took anything and was never taken, ${all}: ${idle.map(name).join(", ")}.`] : []),
    ...shape,
  ];
}
