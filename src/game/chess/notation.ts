/** Normal chess in the notations the rest of the world uses. */
import { squareName } from "../board";
import { allLegalMoves, inCheck } from "../moves";
import { applyMove } from "../rules";
import type { Color, GameState, Move, Piece } from "../types";

/** A move the way Stockfish writes it: e2e4, e7e8q, e1g1 for castling. */
export function toUci(m: Move): string {
  return `${m.from ? squareName(m.from) : ""}${squareName(m.to)}${m.promotion ? m.promotion.toLowerCase() : ""}`;
}

export function fromUci(state: GameState, uci: string): Move | null {
  return allLegalMoves(state).find((m) => toUci(m) === uci) ?? null;
}

/** Castling that has not been spoiled by a move or a capture. */
function castlingRights(s: GameState): string {
  let out = "";
  for (const color of ["w", "b"] as Color[]) {
    const r = color === "w" ? 0 : 7;
    const touched = (c: number) =>
      s.history.some((m) => (m.from?.r === r && m.from.c === c) || (m.to.r === r && m.to.c === c));
    if (touched(4)) continue;
    const kq = (touched(7) ? "" : "K") + (touched(0) ? "" : "Q");
    out += color === "w" ? kq : kq.toLowerCase();
  }
  return out || "-";
}

/** The position in FEN, for a game that began from the usual start. */
export function toFen(s: GameState): string {
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let line = "";
    let gap = 0;
    for (const p of s.board[r]) {
      if (!p) {
        gap++;
        continue;
      }
      if (gap) line += gap;
      gap = 0;
      line += p.color === "w" ? p.id : p.id.toLowerCase();
    }
    rows.push(line + (gap || ""));
  }
  const ep = s.enPassant ? squareName(s.enPassant) : "-";
  const turnNumber = Math.floor(s.history.length / 2) + 1;
  return `${rows.join("/")} ${s.turn} ${castlingRights(s)} ${ep} ${s.quietPlies ?? 0} ${turnNumber}`;
}

/** A move the way people write it: Nf3, exd5, O-O, e8=Q#. `state` is the position before it. */
export function toSan(state: GameState, m: Move): string {
  const after = applyMove(state, m);
  const check = inCheck(after, after.turn);
  const mark = check ? (allLegalMoves(after).length === 0 ? "#" : "+") : "";
  if (m.kind === "castle") return (m.to.c > (m.from?.c ?? 0) ? "O-O" : "O-O-O") + mark;
  const to = squareName(m.to);
  const from = m.from ? squareName(m.from) : "";
  const takes = m.captured ? "x" : "";
  if (m.piece.id === "P") {
    return `${takes ? from[0] : ""}${takes}${to}${m.promotion ? `=${m.promotion}` : ""}${mark}`;
  }
  const rivals = allLegalMoves(state).filter(
    (o) =>
      o.piece.id === m.piece.id &&
      o.to.r === m.to.r &&
      o.to.c === m.to.c &&
      o.from &&
      m.from &&
      (o.from.r !== m.from.r || o.from.c !== m.from.c),
  );
  let which = "";
  if (rivals.length > 0 && m.from) {
    if (rivals.every((o) => o.from!.c !== m.from!.c)) which = from[0];
    else if (rivals.every((o) => o.from!.r !== m.from!.r)) which = from[1];
    else which = from;
  }
  return `${m.piece.id}${which}${takes}${to}${mark}`;
}

export const PIECE_WORTH: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100 };
export const worth = (p: Piece | null | undefined) => (p ? (PIECE_WORTH[p.id] ?? 0) : 0);
