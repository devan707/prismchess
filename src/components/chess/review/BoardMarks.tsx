import type { Color, Square } from "@/game/types";
import type { Rating } from "@/game/chess/rating";
import { RATING_LOOK } from "./ratings";

/** Drawn over a board of any size: the rating on a square, and an arrow for the better move. */
export function BoardMarks({ side, badge, arrow, rows = 8, cols = 8 }: {
  /** Whose side is at the bottom. */
  side: Color;
  badge?: { square: Square; rating: Rating } | null;
  arrow?: { from: Square; to: Square } | null;
  rows?: number;
  cols?: number;
}) {
  const x = (s: Square) => (side === "w" ? s.c : cols - 1 - s.c);
  const y = (s: Square) => (side === "w" ? rows - 1 - s.r : s.r);
  let line = null;
  if (arrow) {
    const [x1, y1, x2, y2] = [x(arrow.from) + 0.5, y(arrow.from) + 0.5, x(arrow.to) + 0.5, y(arrow.to) + 0.5];
    const long = Math.hypot(x2 - x1, y2 - y1);
    const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    line = (
      <g transform={`translate(${x1} ${y1}) rotate(${turn})`} fill={RATING_LOOK.best.color} opacity={0.88}>
        <path d={`M0.3 -0.09H${long - 0.38}V-0.26L${long - 0.02} 0L${long - 0.38} 0.26V0.09H0.3Z`} stroke="#15171c" strokeWidth={0.03} />
      </g>
    );
  }
  const look = badge && RATING_LOOK[badge.rating];
  return (
    <svg viewBox={`0 0 ${cols} ${rows}`} aria-hidden className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible">
      {line}
      {badge && look && (
        <g transform={`translate(${Math.min(cols - 0.28, x(badge.square) + 0.86)} ${Math.max(0.28, y(badge.square) + 0.14)})`}>
          <circle r={0.26} fill={look.color} stroke="#15171c" strokeWidth={0.04} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={0.3} fontWeight={800} fill="#15171c" fontFamily="system-ui, sans-serif">
            {look.sign}
          </text>
        </g>
      )}
    </svg>
  );
}
