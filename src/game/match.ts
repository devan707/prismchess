import type { Color, Design, GameState, Move } from "./types";
import { allLegalMoves, legalMovesFrom } from "./moves";
import { applyMove, gameStatus, initialStateFromDesign, replayMoves, type GameStatus } from "./rules";

/** The parts of a move a player chooses. Everything else follows from the board. */
function sameChoice(a: Move, b: Move): boolean {
  const sq = (x: Move["from"] | undefined, y: Move["from"] | undefined) =>
    (!x && !y) || (!!x && !!y && x.r === y.r && x.c === y.c);
  return (
    sq(a.from, b.from) &&
    sq(a.to, b.to) &&
    (a.kind ?? "normal") === (b.kind ?? "normal") &&
    (a.promotion ?? null) === (b.promotion ?? null) &&
    (a.dropPieceId ?? null) === (b.dropPieceId ?? null) &&
    (a.resurrectPieceId ?? null) === (b.resurrectPieceId ?? null) &&
    (a.resurrectOriginalOwner ?? null) === (b.resurrectOriginalOwner ?? null) &&
    (a.shapeshiftTo ?? null) === (b.shapeshiftTo ?? null) &&
    sq(a.partnerFrom, b.partnerFrom) &&
    sq(a.partnerTo, b.partnerTo) &&
    sq(a.rookFrom, b.rookFrom) &&
    (a.juggTo ?? []).length === (b.juggTo ?? []).length &&
    (a.juggTo ?? []).every((x, i) => sq(x, b.juggTo?.[i]))
  );
}

export function matchState(design: Design, moves: Move[]): GameState {
  return replayMoves(moves, initialStateFromDesign(design));
}

export type PlayResult =
  | { ok: true; move: Move; state: GameState; status: GameStatus }
  | { ok: false; reason: "not-your-turn" | "illegal" };

/** Play `wanted` on a match, using the rules engine's own copy of the move. */
export function playMatchMove(design: Design, moves: Move[], color: Color, wanted: Move): PlayResult {
  const before = matchState(design, moves);
  if (before.turn !== color) return { ok: false, reason: "not-your-turn" };
  const onBoard = (x: Move["from"]) => !x || !!before.board[x.r]?.hasOwnProperty(x.c);
  if (!wanted.to || !onBoard(wanted.from) || !onBoard(wanted.to)) return { ok: false, reason: "illegal" };
  const legal = wanted.from ? legalMovesFrom(before, wanted.from) : allLegalMoves(before);
  const move = legal.find((m) => sameChoice(m, wanted));
  if (!move) return { ok: false, reason: "illegal" };
  const state = applyMove(before, move);
  return { ok: true, move, state, status: gameStatus(state) };
}

/** Database values for a match whose board says it is over, or null while it is still going. */
export function finishedAs(
  status: GameStatus,
): { result: Color | "draw"; result_reason: "checkmate" | "royal_loss" | "stalemate" } | null {
  if (status.kind === "checkmate") return { result: status.winner, result_reason: "checkmate" };
  if (status.kind === "royal-loss") return { result: status.winner, result_reason: "royal_loss" };
  if (status.kind === "stalemate") return { result: "draw", result_reason: "stalemate" };
  return null;
}
