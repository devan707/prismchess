/**
 * Server-side referee for online games. Replays the saved moves with the same
 * engine the players use, so a player can't send a move the rules don't allow
 * or claim a win that isn't on the board.
 *
 * Pure functions, no server imports, so it can be tested on its own.
 */
import { applyMove, gameStatus, initialStateFromDesign, replayMoves, type GameStatus } from "@/game/rules";
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import { canStillMate } from "@/game/chess/material";
import { isStandardChess } from "@/game/standard";
import { rulesProblem } from "@/game/game-rules";
import { MAX_SIDE, MIN_SIDE, squaresProblem } from "@/game/squares";
import { parseTimeControl } from "@/lib/chess-setup";
import type { Color, Design, GameState, Move } from "@/game/types";

/** The parts of a move the player chooses. Everything else follows from the rules. */
function choiceKey(m: Move): string {
  const sq = (s?: { r: number; c: number } | null) => (s ? `${s.r},${s.c}` : "-");
  return [
    m.moveId ?? "",
    m.pathKey ?? "",
    sq(m.from),
    sq(m.to),
    m.kind ?? "normal",
    m.promotion ?? "",
    m.dropPieceId ?? "",
    m.resurrectPieceId ?? "",
    m.resurrectOriginalOwner ?? "",
    m.shapeshiftTo ?? "",
    sq(m.partnerFrom),
    sq(m.partnerTo),
    sq(m.rookFrom),
    (m.juggTo ?? []).map(sq).join(";"),
    m.ability ?? "",
    m.kind === "rotate" ? m.face : "",
    // Two in a line can end with the same end on a square and the other one behind or beside it.
    (m.cells ?? []).map(sq).join(";"),
  ].join("|");
}

export function currentState(design: Design, moves: Move[]): GameState {
  return replayMoves(moves, initialStateFromDesign(design));
}

export type RefereeResult =
  | { ok: true; move: Move; nextTurn: Color; status: GameStatus }
  | { ok: false; error: string };

/** Check one move. Returns the engine's own copy of it, never the sender's. */
export function refereeMove(design: Design, moves: Move[], sent: Move, mover: Color): RefereeResult {
  let state: GameState;
  try {
    state = currentState(design, moves);
  } catch {
    return { ok: false, error: "This game can't be read any more." };
  }
  if (state.turn !== mover) return { ok: false, error: "Not your turn." };

  let legal: Move[] = [];
  try {
    if (!sent.from || state.pendingHand) {
      // Drops, and the second step of a two-step king.
      legal = allLegalMoves(state);
    } else {
      const { r, c } = sent.from;
      const onBoard =
        Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < state.rows && c >= 0 && c < state.cols;
      if (onBoard) legal = legalMovesFrom(state, { r, c });
    }
  } catch {
    legal = [];
  }
  const wanted = choiceKey(sent);
  const match = legal.find((m) => choiceKey(m) === wanted);
  if (!match) return { ok: false, error: "That move isn't allowed." };

  const next = applyMove(state, match);
  return { ok: true, move: match, nextTurn: next.turn, status: gameStatus(next) };
}

export { outcomeOf } from "@/game/rules";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a time control gives each player. null when it isn't one. */
export function timeBudget(tc: string): { startMs: number; bonusMs: number; perMove: boolean } | null {
  const t = parseTimeControl(tc);
  if (!t) return null;
  if (t.minutes === null) return { startMs: 3 * DAY_MS, bonusMs: 0, perMove: true };
  return { startMs: t.minutes * 60_000, bonusMs: t.increment * 1000, perMove: false };
}

/** How a game ends when `flagged` runs out of time. Only normal chess can still be a draw. */
export function timeoutOutcome(
  design: Design,
  moves: Move[],
  flagged: Color,
): { result: Color | "draw"; reason: "timeout" | "timeout_draw" } {
  const winner: Color = flagged === "w" ? "b" : "w";
  if (isStandardChess(design)) {
    try {
      if (!canStillMate(currentState(design, moves).board, winner)) return { result: "draw", reason: "timeout_draw" };
    } catch {
      // A game that can't be replayed still ends on time.
    }
  }
  return { result: winner, reason: "timeout" };
}

/** Basic shape check for a design sent with an invite. */
export function designProblem(d: unknown): string | null {
  const design = d as Partial<Design> | null;
  if (!design || typeof design !== "object") return "This variant can't be read.";
  const { rows, cols, placements, customPieces, reserves } = design;
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) return "This variant has no board size.";
  if (rows! < MIN_SIDE || cols! < MIN_SIDE || rows! > MAX_SIDE || cols! > MAX_SIDE) return "This board size isn't supported.";
  const shape = squaresProblem(design);
  if (shape) return shape;
  const odd = rulesProblem(design);
  if (odd) return odd;
  if (!Array.isArray(placements) || placements.length > rows! * cols!) return "This variant has too many pieces.";
  if (!Array.isArray(customPieces) || customPieces.length > 60) return "This variant has too many custom pieces.";
  if (!reserves || typeof reserves !== "object" || !reserves.w || !reserves.b) return "This variant can't be read.";
  if (JSON.stringify(design).length > 400_000) return "This variant is too large to send.";
  try {
    const status = gameStatus(initialStateFromDesign(design as Design));
    if (status.kind !== "playing") return "This variant is already over before the first move.";
  } catch {
    return "This variant can't be read.";
  }
  return null;
}
