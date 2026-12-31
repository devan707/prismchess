/** What's true about a post, worked out from the game itself, so an NPC never has to guess. */
import { playedInWords, playItself } from "@/game/ai/self-play";
import { movesInWords } from "@/game/explain";
import { statesOf } from "@/game/moments";
import { allLegalMoves } from "@/game/moves";
import { getPiecePoints, ROYAL_OR_FIXTURE_IDS } from "@/game/pieceValue";
import { PIECE_LIBRARY } from "@/game/pieces";
import { POWERS, powerOfMove } from "@/game/powers";
import { gameStatus } from "@/game/rules";
import type { Color, Design, GameState, Move, Piece } from "@/game/types";
import { gameInWords } from "@/game/wish-check";
import type { BoardPost } from "@/lib/board-post";

const SIDE: Record<Color, string> = { w: "White", b: "Black" };
/** Long rules of a big game would bury the rest. */
const MOST = 4000;
const cut = (t: string) => (t.length <= MOST ? t : t.slice(0, t.lastIndexOf("\n", MOST)));

/** In points, how far ahead White is. */
function ahead(s: GameState): number {
  let sum = 0;
  for (const row of s.board) for (const p of row)
    if (p && !p.part && !ROYAL_OR_FIXTURE_IDS.has(p.id)) sum += (p.color === "w" ? 1 : -1) * getPiecePoints(p.id, s.registry[p.id]);
  return Math.round(sum);
}

/** What happened on a board that somebody posted. `own` leaves out names that nobody checked. */
export function boardFacts({ meta, design, moves }: Pick<BoardPost, "meta" | "design" | "moves">): string {
  const states = statesOf(design, moves as Move[]), last = states[states.length - 1];
  const name = (p: Piece) => (meta.own && p.id.startsWith("u:") ? "piece they made" : (last.registry[p.id]?.name ?? "piece"));
  const did = (m: Move) => {
    const gone = [...(m.captured ? [m.captured] : []), ...(m.blown ?? []).map((b) => b.piece), ...(m.juggTrampled ?? [])];
    if (gone.length) return ` takes ${gone.map(name).join(" and ")}`;
    const power = powerOfMove(m), whom = m.captured ?? m.target;
    return m.resurrectPieceId ? " puts a new piece on the board" : power && whom ? ` uses its ability to ${POWERS[power].verb} a ${name(whom)}` : power ? " uses its ability" : " moves";
  };
  const from = Math.max(meta.clip?.from ?? 0, moves.length - 5);
  // A side can move twice in a turn here, so a turn is over when the other side moves.
  const turn = (n: number) => moves.slice(0, n + 1).filter((m, i) => m.piece.color === "w" && moves[i - 1]?.piece.color !== "w").length;
  const said = moves.slice(from).map((m, i) => `Move ${turn(from + i) || 1}, ${SIDE[m.piece.color]}: ${name(m.piece)}${did(m)}${m.promotion ? " and gets promoted" : ""}.`);
  const st = gameStatus(last), lead = ahead(last);
  // What was special about the last catch: how much bigger it was, whether it came for free, and who walked into it.
  const m = moves[moves.length - 1] as Move | undefined, before = moves[moves.length - 2] as Move | undefined;
  const worth = (p: Piece) => (ROYAL_OR_FIXTURE_IDS.has(p.id) ? 0 : Math.round(getPiecePoints(p.id, last.registry[p.id])));
  const there = (a?: { r: number; c: number }, b?: { r: number; c: number }) => !!a && !!b && a.r === b.r && a.c === b.c;
  const extra = m?.captured && st.kind === "playing" ? [
    ...(worth(m.piece) && worth(m.captured) > worth(m.piece) ? [`The ${name(m.piece)} is worth ${worth(m.piece)} and the ${name(m.captured)} ${worth(m.captured)}.`] : []),
    ...(before && there(before.to, m.to) && before.piece.color === m.captured.color && !before.captured ? [`The ${name(m.captured)} had walked there the move before.`] : []),
    ...(allLegalMoves(last).some((x) => x.captured && there(x.to, m.to)) ? [] : ["Nothing could take back."]),
    ...(moves.length === 1 ? ["It was the very first move of the game."] : []),
  ] : [];
  const theirs = meta.clip?.side, result = st.kind === "checkmate" || st.kind === "royal-loss" || st.kind === "won" ? (theirs ? (st.winner === theirs ? "They won." : "They lost.") : "") : theirs && lead ? ((lead > 0) === (theirs === "w") ? (Math.abs(lead) > 9 ? "They're far ahead." : "They're ahead.") : "They're behind.") : "";
  /** Who stands on each side, so a joke can use somebody who's really there. */
  const side = (c: Color) => [...new Set(design.placements.filter((p) => p.color === c).map((p) => name({ id: p.pieceId, color: c } as Piece)))].join(", ");
  const used = [...new Set(moves.slice(from).flatMap((x) => [x.piece.id, ...(x.captured ? [x.captured.id] : [])]))].filter((id) => id.startsWith("u:"));
  return [
    `The game: ${meta.own ? "one they made themselves" : meta.name}, ${meta.rows} by ${meta.cols} squares.`,
    ...(meta.clip ? [`They played ${SIDE[meta.clip.side]}.`] : []),
    `White has: ${side("w")}. Black has: ${side("b")}.`,
    ...(meta.own ? [] : used.map((id) => `${name({ id, color: "w" } as Piece)}: ${(movesInWords(last.registry[id]) ?? []).join(" ").slice(0, 300)}`)),
    ...said,
    ...extra,
    st.kind === "checkmate" || st.kind === "royal-loss" || st.kind === "won" ? `Then ${SIDE[st.winner]} had won.`
      : st.kind === "playing" ? (lead ? `After that ${lead > 0 ? "White" : "Black"} was ${Math.abs(lead)} ${Math.abs(lead) === 1 ? "point" : "points"} ahead in pieces.` : "After that both sides were even in pieces.") : "Then it was a draw.",
    ...(result ? [result] : []),
    ...(meta.puzzle ? ["They ask others to find the winning move. Never give it away."] : []),
  ].join("\n");
}

/** The game's own pieces stand on the board as letters, and nobody has to know them by heart. */
const PLAIN = new Set(["K", "Q", "R", "B", "N", "P"]);
function letters(design: Design): string[] {
  const all = [...new Set(design.placements.map((p) => p.pieceId))].filter((id) => PIECE_LIBRARY[id] && !PLAIN.has(id));
  return all.length ? [`On that board, ${all.map((id) => `${id} is a ${PIECE_LIBRARY[id].name}`).join(", ")}.`] : [];
}

/** A shared game: what it is, and how it went when the computer played it. Null when it can't. */
export function gameFacts(name: string, about: string, design: Design, how: Parameters<typeof playItself>[1] = {}): string | null {
  const played = playItself(design, how);
  return played && [`The game: ${name}.`, ...(about ? [`Its maker says: ${JSON.stringify(about.slice(0, 400))}`] : []), cut(gameInWords(design)), ...letters(design), `How it went when you played it against yourself: ${playedInWords(played)}`].join("\n");
}
