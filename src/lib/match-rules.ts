/**
 * Server-side referee for online games. Replays the saved moves with the same
 * engine the players use, so a player can't send a move the rules don't allow
 * or claim a win that isn't on the board.
 *
 * Pure functions, no server imports, so it can be tested on its own.
 */
import { applyMove, gameStatus, initialStateFromDesign, replayMoves, type GameStatus } from "@/game/rules";
import { allLegalMoves, legalMovesFrom } from "@/game/moves";
import type { Color, Design, GameState, Move } from "@/game/types";

/** The parts of a move the player chooses. Everything else follows from the rules. */
function choiceKey(m: Move): string {
  const sq = (s?: { r: number; c: number } | null) => (s ? `${s.r},${s.c}` : "-");
  return [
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

/** What a finished position means for the match row, or null while it's still going. */
export function outcomeOf(
  status: GameStatus,
): { result: Color | "draw"; reason: "checkmate" | "stalemate" | "royal_loss" } | null {
  switch (status.kind) {
    case "checkmate": return { result: status.winner, reason: "checkmate" };
    case "royal-loss": return { result: status.winner, reason: "royal_loss" };
    case "stalemate": return { result: "draw", reason: "stalemate" };
    default: return null;
  }
}

const MAX_SIDE = 16;

/** Basic shape check for a design sent with an invite. */
export function designProblem(d: unknown): string | null {
  const design = d as Partial<Design> | null;
  if (!design || typeof design !== "object") return "This variant can't be read.";
  const { rows, cols, placements, customPieces, reserves } = design;
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) return "This variant has no board size.";
  if (rows! < 3 || cols! < 3 || rows! > MAX_SIDE || cols! > MAX_SIDE) return "This board size isn't supported.";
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
