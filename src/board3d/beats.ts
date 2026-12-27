/**
 * What the 3D board plays for a move. The rules and the game stay where they are:
 * this only reads two positions and says what happened between them.
 */
import { findRoyals } from "@/game/board";
import { attackSquaresFrom } from "@/game/moves";
import { gameStatus, END_REASON_LABEL } from "@/game/rules";
import type { Color, GameState, Move, PieceId, Square } from "@/game/types";

export type Kind = "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";
export type Side = "white" | "dark";
/** A square, counted from 0: f across from the a file, r up from White's side. */
export interface Spot {
  f: number;
  r: number;
}
export interface Man extends Spot {
  type: Kind;
  side: Side;
}

type Happening =
  | { do: "start" }
  /** `swap` is a capture without its attack, for when the finer models aren't here. */
  | { do: "move" | "take" | "swap"; from: Spot; to: Spot; taken?: Spot }
  | { do: "passant"; from: Spot; to: Spot; taken: Spot }
  | { do: "castle"; from: Spot; to: Spot; rookFrom: Spot; rookTo: Spot }
  | { do: "promote"; from: Spot; to: Spot; become: Kind }
  | { do: "check"; king: Spot; by: Spot[] }
  /** `men` is the position before. The same square twice: the winner already stands there. */
  | { do: "mate"; from: Spot; to: Spot; men: Man[] }
  | { do: "draw"; why: string }
  /** `side` is who resigned, or whose time ran out. */
  | { do: "resign" | "timeout"; side: Side };

export type Beat = Happening & {
  /** Where everyone stands when it's over. */
  after: Man[];
  /** A clock is running, or the next move is waiting. */
  hurry?: boolean;
};

const KINDS: Record<PieceId, Kind> = {
  K: "king",
  Q: "queen",
  R: "rook",
  B: "bishop",
  N: "knight",
  P: "pawn",
};
const spot = (s: Square): Spot => ({ f: s.c, r: s.r });
export const sideOf = (c: Color): Side => (c === "w" ? "white" : "dark");
const same = (a: Spot, b: Spot) => a.f === b.f && a.r === b.r;

export function menOf(board: GameState["board"]): Man[] {
  return board.flatMap((row, r) =>
    row.flatMap((p, f) =>
      p && KINDS[p.id] ? [{ type: KINDS[p.id], side: sideOf(p.color), f, r }] : [],
    ),
  );
}

const without = (men: Man[], at: Spot) => men.filter((m) => !same(m, at));
const moved = (men: Man[], from: Spot, to: Spot) =>
  men.map((m) => (same(m, from) ? { ...m, ...to } : m));

/** Every piece of `by` that attacks this square. */
function attackers(state: GameState, target: Square, by: Color): Spot[] {
  return state.board.flatMap((row, r) =>
    row.flatMap((p, c) =>
      p?.color === by &&
      attackSquaresFrom(state, { r, c }).some((s) => s.r === target.r && s.c === target.c)
        ? [{ f: c, r }]
        : [],
    ),
  );
}

/** One move of normal chess, as the things that happen on the board, in order. */
export function beatsFor(before: GameState, after: GameState): Beat[] {
  const move: Move | undefined = after.history[after.history.length - 1];
  const end = menOf(after.board);
  if (!move?.from) return [];
  const from = spot(move.from);
  const to = spot(move.to);
  const start = menOf(before.board);
  const status = gameStatus(after);
  const mate = status.kind === "checkmate";
  const beats: Beat[] = [];

  if (move.kind === "castle" && move.rookFrom && move.rookTo) {
    beats.push({
      do: "castle",
      from,
      to,
      rookFrom: spot(move.rookFrom),
      rookTo: spot(move.rookTo),
      after: end,
    });
  } else if (move.kind === "ep" && move.epCapture) {
    beats.push({ do: "passant", from, to, taken: spot(move.epCapture), after: end });
  } else if (move.promotion) {
    let at = from;
    let men = start;
    if (move.captured) {
      men = moved(without(start, to), from, to);
      beats.push({ do: "take", from, to, after: men });
      at = to;
    }
    beats.push({
      do: "promote",
      from: at,
      to,
      become: KINDS[move.promotion] ?? "queen",
      after: end,
    });
  } else if (!mate) {
    beats.push({ do: move.captured ? "take" : "move", from, to, after: end });
  }

  const loser = after.turn;
  if (mate) {
    // A plain winning move is part of the scene. After anything else, the winner already stands there.
    beats.push(
      beats.length
        ? { do: "mate", from: to, to, men: end, after: end }
        : { do: "mate", from, to, men: start, after: end },
    );
  } else if (status.kind === "playing" && status.check) {
    const king = findRoyals(after, loser)[0];
    const by = attackers(after, king, loser === "w" ? "b" : "w").slice(0, 2);
    if (by.length) beats.push({ do: "check", king: spot(king), by, after: end });
  }
  return beats;
}

/** How a game ended. The same as in useGame.ts. */
export interface Ending {
  result: Color | "draw";
  reason: string;
}

/** The scene for the end of a game. A checkmate is played with its move. */
export function endingBeat(state: GameState, end: Ending): Beat | null {
  const after = menOf(state.board);
  if (end.result === "draw") {
    const why = END_REASON_LABEL[end.reason] ?? "";
    return { do: "draw", why: why.charAt(0).toUpperCase() + why.slice(1), after };
  }
  if (end.reason !== "resign" && end.reason !== "timeout") return null;
  return { do: end.reason, side: sideOf(end.result === "w" ? "b" : "w"), after };
}
