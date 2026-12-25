import type { Color, GameState, Move, Piece, PieceId } from "@/game/types";
import { FILES } from "@/game/board";

const fileRank = (c: number, r: number) => `${FILES[c] ?? "?"}${r + 1}`;

const stays = (m: Move) =>
  !!m.from && m.from.c === m.to.c && m.from.r === m.to.r && !m.captured;
const isShot = (m: Move) => m.kind === "dragonAttack" || m.kind === "archerShoot";

/** One move, ready to be drawn or said. */
export interface MoveLine {
  piece: Piece;
  /** Empty for a piece put on the board. */
  from: string;
  to: string;
  /** What it did there. All but `go` and `put` have a mark of their own on the board. */
  did: "go" | "put" | "take" | "shoot" | "swap" | "raise";
  /** The pieces it did it to. */
  others: Piece[];
  /** What a pawn became. */
  became?: Piece;
  inPassing?: boolean;
  /** All of it in words. */
  said: string;
}

const list = (words: string[]) => (words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

export function moveLine(state: GameState, m: Move): MoveLine {
  const name = (id: PieceId) => state.registry[id]?.name ?? "piece";
  const mine = m.piece.color;
  const to = fileRank(m.to.c, m.to.r);
  const from = m.from ? fileRank(m.from.c, m.from.r) : "";
  const raises = m.kind === "necroRaise" || m.kind === "resurrect";
  // A charge lists everything it ran over, the first of them in `captured` as well.
  const taken = [...(m.juggTrampled?.length ? m.juggTrampled : m.captured ? [m.captured] : []), ...(m.partnerCaptured ? [m.partnerCaptured] : [])];

  let did: MoveLine["did"] = taken.length ? "take" : m.from ? "go" : "put";
  let others = taken;
  let what = from ? `${from} to ${to}` : `put on ${to}`;
  if (isShot(m)) {
    did = "shoot";
    what = `${from} shoots ${taken.length ? list(taken.map((p) => name(p.id))) : "at"} on ${to}`;
  } else if (m.kind === "portalSwap") {
    did = "swap";
    others = m.swappedWith ? [m.swappedWith] : [];
    what = `${from} trades places with ${m.swappedWith ? name(m.swappedWith.id) : "the piece"} on ${to}`;
  } else if (raises) {
    did = "raise";
    others = m.resurrectPieceId ? [{ id: m.resurrectPieceId, color: mine, undead: !!m.resurrectOriginalOwner && m.resurrectOriginalOwner !== mine }] : [];
    what = `${from} raises ${m.resurrectPieceId ? name(m.resurrectPieceId) : "a piece"} on ${to}`;
  } else if (taken.length) {
    // A pair takes on two squares, and a charge along the way.
    what = `${from} takes ${list(taken.map((p) => name(p.id)))}${taken.length > 1 ? `, to ${to}` : ` on ${to}`}`;
  }
  if (m.kind === "castle" || m.kind === "juggCastle") what = `castles, ${what}`;
  if (m.kind === "ep") what += ", in passing";
  if (m.promotion) what += `, and becomes a ${name(m.promotion)}`;
  return {
    piece: m.piece,
    from,
    to,
    did,
    others,
    ...(m.promotion ? { became: { id: m.promotion, color: mine } } : {}),
    ...(m.kind === "ep" ? { inPassing: true } : {}),
    said: `${mine === "w" ? "White" : "Black"} ${name(m.piece.id)} ${what}`,
  };
}

/** The last few moves, newest last, for the line on the game screen. */
export function lastMoves(state: GameState, count = 2): MoveLine[] {
  // A second step that wasn't taken is no move.
  return state.history.filter((m) => !stays(m)).slice(-count).map((m) => moveLine(state, m));
}

/** White's turns on the left and Black's on the right. A piece with two steps
 *  has both in one turn, and a step that stays put is left out. */
export function moveRows(state: GameState): { n: number; w: MoveLine[]; b: MoveLine[] }[] {
  const rows: { n: number; w: MoveLine[]; b: MoveLine[] }[] = [];
  let last: Color | undefined;
  for (const m of state.history) {
    const side = m.piece.color;
    const second = last === side;
    last = side;
    if (second && stays(m)) continue;
    let row = rows[rows.length - 1];
    if (!row || (!second && (side === "w" || row.b.length))) {
      row = { n: rows.length + 1, w: [], b: [] };
      rows.push(row);
    }
    row[side].push(moveLine(state, m));
  }
  return rows;
}
