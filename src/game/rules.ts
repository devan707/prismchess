import type { Color, Design, GameState, Move, Piece, Square, Taken } from "./types";
import { joinBodies } from "./big";
import { SIDEWAYS, findRoyals, inBoardBounds } from "./board";
import { allLegalMoves, applyMoveToState, hasGone, inCheck, pseudoMovesFrom, turnedBy, untouched } from "./moves";
import { buildRegistry } from "./pieces";
import { abilitiesOf, freshPiece, hasRaising, lostPieces } from "./powers";
import { crowned, ruledWinner, rulesAtStart, type RuledEnd } from "./game-rules";
import { bareBoard } from "./squares";
import { isStandardChess } from "./standard";
import { nobodyCanMate } from "./chess/material";

export type DrawReason = "repetition" | "bare-kings" | "insufficient-material" | "fifty-moves";

export type GameStatus =
  | { kind: "playing"; check: boolean }
  | { kind: "checkmate"; winner: "w" | "b" }
  | { kind: "stalemate" }
  | { kind: "draw"; reason: DrawReason }
  | { kind: "royal-loss"; winner: "w" | "b" }
  /** Won by a rule of this game. "stuck": somebody has no move left, and here that decides it. */
  | { kind: "won"; winner: "w" | "b"; how: RuledEnd | "stuck" };

export function initialStateFromDesign(design: Design): GameState {
  const registry = crowned(buildRegistry(design.customPieces), design.rules);
  const board = bareBoard(design);
  const startingSet = new Set<string>();
  for (const pl of design.placements) {
    if (!inBoardBounds(board, pl)) continue;
    if (!registry[pl.pieceId]) continue;
    board[pl.r][pl.c] = freshPiece({ id: pl.pieceId, color: pl.color }, registry[pl.pieceId]);
    startingSet.add(pl.pieceId);
  }
  joinBodies(board, registry);
  for (const color of ["w", "b"] as const) {
    for (const [id, count] of Object.entries(design.reserves[color] ?? {})) {
      if (count && registry[id]) startingSet.add(id);
    }
  }
  const state: GameState = {
    board,
    turn: "w",
    history: [],
    captured: { w: [], b: [] },
    corpses: [],
    reserves: { w: { ...design.reserves.w }, b: { ...design.reserves.b } },
    enPassant: null,
    registry,
    rows: design.rows,
    cols: design.cols,
    pendingHand: null,
    startingPieceIds: Array.from(startingSet),
  };
  Object.assign(state, rulesAtStart(design, board, registry, state.reserves));
  if (isStandardChess(design)) {
    state.standard = true;
    state.quietPlies = 0;
  }
  return { ...state, seen: { [positionKey(state)]: 1 }, repeats: 1 };
}

/** Every piece that this move took, whichever way: a charge, a pair, a shot, in passing. */
function takenBy(state: GameState, move: Move, after: GameState["board"]): Taken[] {
  if (move.blown && !move.captured) return move.blown;
  if (!move.captured && !move.partnerCaptured && !move.juggTrampled?.length) return [];
  const out: Taken[] = [];
  state.board.forEach((row, r) =>
    row.forEach((piece, c) => {
      if (!piece) return;
      const now = after[r][c];
      const landed = (s: Square | undefined, took: Piece | null | undefined) =>
        s?.r === r && s.c === c && took?.id === piece.id && took.color === piece.color;
      // Gone, or another piece stands there. A Prism can turn a piece round, which takes nothing.
      const gone = piece.color !== move.piece.color && (now?.id !== piece.id || !!move.cells?.some((q) => q.r === r && q.c === c));
      if (gone || move.blown?.some((b) => b.square.r === r && b.square.c === c) || (landed(move.to, move.captured) && !move.epCapture) || landed(move.partnerTo, move.partnerCaptured))
        out.push({ square: { r, c }, piece });
    }),
  );
  return out;
}

export function applyMove(state: GameState, played: Move): GameState {
  const swapped = played.kind === "portalSwap" ? state.board[played.to.r]?.[played.to.c] : null;
  const move = swapped ? { ...played, swappedWith: swapped } : played;
  const after = applyMoveToState(state, move);
  const turned = turnedBy(state, move, after.board);
  const next: GameState = {
    ...after,
    history: [...state.history, turned.length ? { ...move, turned } : move],
  };
  // Both steps of a two-step piece are one turn.
  next.taken = [...((state.pendingHand && state.taken) || []), ...takenBy(state, move, next.board)];
  if (state.standard) {
    next.quietPlies = move.captured || move.piece.id === "P" ? 0 : (state.quietPlies ?? 0) + 1;
  }
  // Halfway through a two-step move is not a position of its own.
  if (next.pendingHand) return { ...next, seen: state.seen, repeats: 0 };
  const key = positionKey(next);
  const repeats = (state.seen?.[key] ?? 0) + 1;
  return { ...next, seen: { ...state.seen, [key]: repeats }, repeats };
}

/**
 * Everything that decides what can happen next: the pieces, whose turn it is,
 * what is left to drop or raise, and the one-time rights a piece still has.
 * Two positions with the same key are the same position.
 */
export function positionKey(s: GameState): string {
  const { board, registry, history } = s;
  const rights: string[] = [];
  const corpses =
    s.corpses.length && (hasRaising(registry) || (s.startingPieceIds ?? []).some((id) => registry[id]?.special === "necromancer"))
      ? s.corpses.map((x) => `${x.square.r},${x.square.c}${x.originalOwner}${x.pieceId}`).sort()
      : [];

  const wide = SIDEWAYS;
  for (const color of ["w", "b"] as Color[]) {
    if (history.some((m) => m.piece.color === color && m.piece.id === "K" && hasGone(m))) continue;
    const juggMoved = history.some((m) => m.piece.color === color && m.piece.id === "J");
    for (const k of findRoyals(s, color)) {
      if (board[k.r][k.c]!.id !== "K") continue;
      const lane = wide ? board.map((row, r) => ({ r, c: k.c, p: row[k.c] })) : board[k.r].map((p, c) => ({ r: k.r, c, p }));
      for (const { r, c, p } of lane) {
        if (p?.color !== color) continue;
        const rook = p.id === "R" &&
          !history.some((m) => m.piece.id === "R" && m.piece.color === color && hasGone(m) && m.from?.r === r && m.from.c === c);
        if (rook || (p.id === "J" && !juggMoved)) rights.push(`${r},${c}`);
      }
    }
  }
  // An ability to castle that needs both pieces to have stayed where they began.
  const castles = board.some((row) => row.some((p) => p && abilitiesOf(registry[p.id]).some((a) => a.does === "castle" && a.first)));
  const cells = board.map((row, r) =>
    row
      .map((p, c) => {
        if (!p) return "";
        if (castles || registry[p.id]?.options?.some((o) => o.condition === "from-starting-square")) {
          if (untouched(s, { r, c })) rights.push(`${r},${c}!`);
        }
        return `${p.color}${p.id}${p.raisedOnce ? "*" : ""}${p.wait ? `~${p.wait}` : ""}${p.wait2 ? `~2:${p.wait2}` : ""}${p.wait3 ? `~3:${p.wait3}` : ""}${p.frozen ? `_${p.frozen}` : ""}${p.shield ? `^${p.shield}` : ""}${p.face !== undefined ? `>${p.face}` : ""}${p.part ? `#${p.part}` : ""}${p.cracked ? "%" : ""}`;
      })
      .join(","),
  );
  const drops = (["w", "b"] as Color[]).map((color) =>
    Object.entries(s.reserves[color] ?? {})
      .filter(([, n]) => n > 0)
      .map(([id, n]) => id + n)
      .sort()
      .join(","),
  );
  const more = `${s.left !== undefined ? `;${s.left}` : ""}${s.checks ? `;${s.checks.w}+${s.checks.b}` : ""}`;
  const key = [s.turn + more, cells.join("/"), drops.join("|"), rights.join(" "), corpses.join(" "), canTakeInPassing(s)].join(";");
  // What a power could still bring back.
  if (!board.some((row) => row.some((p) => p && abilitiesOf(registry[p.id]).some((a) => a.does === "return")))) return key;
  return `${key};${lostPieces(s, "w").map((p) => p.id).sort()}|${lostPieces(s, "b").map((p) => p.id).sort()}`;
}

/** The square, if a pawn really can capture in passing there right now. */
function canTakeInPassing(s: GameState): string {
  const ep = s.enPassant;
  if (!ep) return "";
  for (const dr of [-1, 1])
    for (const dc of [-1, 1]) {
      const p = s.board[ep.r + dr]?.[ep.c + dc];
      if (!p || p.color !== s.turn) continue;
      const special = s.registry[p.id]?.special;
      if (special !== "pawn" && special !== "shapeshifter") continue;
      if (pseudoMovesFrom(s, { r: ep.r + dr, c: ep.c + dc }).some((m) => m.kind === "ep")) return `${ep.r},${ep.c}`;
    }
  return "";
}

/** Only two plain kings left, with nothing to drop. A Prism takes no side, so it doesn't count. */
export function onlyBareKings(s: GameState): boolean {
  const kings = { w: 0, b: 0 };
  for (const row of s.board)
    for (const p of row) {
      if (!p || s.registry[p.id]?.special === "prism") continue;
      if (p.id !== "K" || !s.registry.K?.royal || ++kings[p.color] > 1) return false;
    }
  return kings.w + kings.b === 2 && [s.reserves.w, s.reserves.b].every((r) => Object.values(r ?? {}).every((n) => !n));
}

/** Drawn by the position itself, without looking at whose move is legal. */
export function drawReason(s: GameState): DrawReason | null {
  if ((s.repeats ?? 0) >= 3) return "repetition";
  // With another way to win, two kings alone can still settle it.
  if (!s.rules?.goal && !s.rules?.lose && !s.rules?.open && onlyBareKings(s)) return "bare-kings";
  if (!s.standard) return null;
  if (nobodyCanMate(s.board)) return "insufficient-material";
  return (s.quietPlies ?? 0) >= 100 ? "fifty-moves" : null;
}

export const isOver = (status: GameStatus) => status.kind !== "playing";

export type EndReason =
  | "checkmate"
  | "royal_loss"
  | "stalemate"
  | "repetition"
  | "bare_kings"
  | "insufficient_material"
  | "fifty_moves"
  | "goal"
  | "checks"
  | "no_pieces"
  | "lost_all"
  | "stuck";

const DRAW_REASON: Record<DrawReason, EndReason> = {
  repetition: "repetition",
  "bare-kings": "bare_kings",
  "insufficient-material": "insufficient_material",
  "fifty-moves": "fifty_moves",
};

/** How a finished position goes into a saved game, or null while it's still going. */
export function outcomeOf(status: GameStatus): { result: Color | "draw"; reason: EndReason } | null {
  switch (status.kind) {
    case "checkmate": return { result: status.winner, reason: "checkmate" };
    case "royal-loss": return { result: status.winner, reason: "royal_loss" };
    case "won": return { result: status.winner, reason: status.how.replace("-", "_") as EndReason };
    case "stalemate": return { result: "draw", reason: "stalemate" };
    case "draw": return { result: "draw", reason: DRAW_REASON[status.reason] };
    case "playing": return null;
  }
}

/** Why a saved game ended, in words. */
export const END_REASON_LABEL: Record<string, string> = {
  checkmate: "by checkmate",
  resign: "by resignation",
  timeout: "on time",
  draw_agreed: "by agreement",
  royal_loss: "royal captured",
  stalemate: "stalemate",
  repetition: "same position three times",
  bare_kings: "only the kings are left",
  insufficient_material: "not enough pieces left to checkmate",
  fifty_moves: "50 moves without a capture or a pawn move",
  timeout_draw: "time ran out, but there weren't enough pieces to checkmate",
  aborted: "aborted",
  goal: "by getting there first",
  checks: "by giving enough checks",
  no_pieces: "by taking everything",
  lost_all: "by losing every piece",
  stuck: "no moves left",
};

export function replayMoves(moves: Move[], start: GameState): GameState {
  let s = start;
  for (const m of moves) s = applyMove(s, m);
  return s;
}

export function gameStatus(state: GameState): GameStatus {
  const won = ruledWinner(state);
  if (won) return { kind: "won", ...won };
  // Check royal loss FIRST (a side might have lost its King via a non-checkmating capture
  // if the position bypassed normal check rules — e.g. drops). When both are gone, whoever moved last wins.
  for (const color of [state.turn, state.turn === "w" ? "b" : "w"] as const) {
    if (state.kingless?.[color]) continue;
    const royals = findRoyals(state, color);
    if (royals.length === 0) return { kind: "royal-loss", winner: color === "w" ? "b" : "w" };
  }
  const moves = allLegalMoves(state);
  const check = inCheck(state, state.turn);
  if (moves.length === 0) {
    const other = state.turn === "w" ? "b" : "w", { stuck } = state.rules ?? {};
    if (check) return { kind: "checkmate", winner: other };
    if (stuck) return { kind: "won", winner: stuck === "loses" ? other : state.turn, how: "stuck" };
    return { kind: "stalemate" };
  }
  const draw = drawReason(state);
  if (draw) return { kind: "draw", reason: draw };
  return { kind: "playing", check };
}

/** Why a board can't be played as it stands, although every piece is allowed: somebody is stuck
 *  from the start. That happens easily on a board with squares cut out. */
export function startProblem(design: Design): string | null {
  const start = initialStateFromDesign(design);
  const won = ruledWinner(start);
  if (won) return won.how === "goal" ? `${won.winner === "w" ? "White" : "Black"} already stands where it has to get to.` : "This game is over before the first move.";
  const moves = allLegalMoves(start);
  if (!moves.length) return inCheck(start, "w") ? "White is in checkmate before the first move." : "White has no move to start with. Give its pieces some room.";
  // One first move that the other side can answer is enough.
  if (moves.some((m) => gameStatus(applyMove(start, m)).kind !== "stalemate")) return null;
  return "Black can't move after White's first move. Give its pieces some room.";
}
