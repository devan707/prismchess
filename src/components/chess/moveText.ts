import type { GameState, Move } from "@/game/types";
import { FILES } from "@/game/board";

const fileRank = (c: number, r: number) => `${FILES[c] ?? "?"}${r + 1}`;

/** Built-in pieces have a short letter. A piece a player made has only an
 *  inner id, so its name is written instead. */
function pieceText(state: GameState, id: string): string {
  return id.includes(":") ? `${state.registry[id]?.name ?? "Piece"} ` : id;
}

function moveText(state: GameState, m: Move): string {
  const letter = state.registry[m.piece.id]?.special === "pawn" ? "" : pieceText(state, m.piece.id);
  const to = fileRank(m.to.c, m.to.r);
  if (m.kind === "drop") return `${pieceText(state, m.piece.id)}@${to}`;
  if (m.kind === "dragonAttack") return `${letter}x${to}*`;
  if (!m.from) return `?${to}`;
  const from = fileRank(m.from.c, m.from.r);
  const sep = m.captured ? "x" : "-";
  const promo = m.promotion ? `=${pieceText(state, m.promotion).trim()}` : "";
  const ep = m.kind === "ep" ? " e.p." : "";
  return `${letter}${from}${sep}${to}${promo}${ep}`;
}

/** White's turns on the left and Black's on the right. A piece with two steps
 *  has both in one turn, and a step that stays put is left out. */
export function moveRows(state: GameState): { n: number; w: string; b: string }[] {
  const rows: { n: number; w: string; b: string }[] = [];
  let last: Move | undefined;
  for (const m of state.history) {
    const side = m.piece.color;
    const second = last?.piece.color === side;
    const stays = !!m.from && m.from.c === m.to.c && m.from.r === m.to.r && !m.captured;
    last = m;
    if (second && stays) continue;
    let row = rows[rows.length - 1];
    if (!row || (!second && (side === "w" || row.b))) {
      row = { n: rows.length + 1, w: "", b: "" };
      rows.push(row);
    }
    const text = moveText(state, m);
    row[side] = row[side] ? `${row[side]}, ${text}` : text;
  }
  return rows;
}
