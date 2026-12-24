import type { PieceDef, PieceId } from "@/game/types";
import { getPiecePoints } from "@/game/pieceValue";

interface Props {
  id: PieceId;
  def?: PieceDef;
  className?: string;
}

/**
 * Inline badge: "Worth 5 points" — shown next to piece names/descriptions
 * to surface relative strength.
 */
export function PieceWorthBadge({ id, def, className }: Props) {
  if (def?.royal) {
    return (
      <span
        className={`inline-flex items-center rounded-md border border-input px-2 py-0.5 text-xs font-medium leading-tight text-foreground tabular-nums ${className ?? ""}`}
        title="Lose it and the game is over"
      >
        Royal
      </span>
    );
  }
  const pts = getPiecePoints(id, def);
  if (pts <= 0) return null;
  const display = Number.isInteger(pts) ? pts : pts.toFixed(1);
  return (
    <span
      className={`inline-flex items-center rounded-md border border-input px-2 py-0.5 text-xs font-medium leading-tight text-foreground tabular-nums ${className ?? ""}`}
      title="A pawn is worth 1, a rook 5, a queen 9"
    >
      Worth {display} {pts === 1 ? "point" : "points"}
    </span>
  );
}
