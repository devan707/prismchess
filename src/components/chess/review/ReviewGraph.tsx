import type { GameReview } from "@/game/chess/review";
import { RATING_LOOK } from "./ratings";

const SHOWN = new Set(["brilliant", "great", "mistake", "blunder"]);

/** White's chances through the game. Tap anywhere to go to that move. */
export function ReviewGraph({ review, total, at, onPick }: {
  review: GameReview;
  /** Moves in the whole game, also those still being looked at. */
  total: number;
  at: number;
  onPick: (ply: number) => void;
}) {
  const w = Math.max(1, total);
  const X = (i: number) => (i / w) * 100;
  const Y = (chance: number) => 2 + (1 - chance) * 36;
  const points = review.standings.map((s, i) => `${X(i).toFixed(2)},${Y(s.chance).toFixed(2)}`);
  const last = X(review.standings.length - 1);
  return (
    <div className="relative h-16 w-full overflow-hidden rounded-md border" style={{ background: "#2a2d34" }}>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
        {points.length > 1 && <polygon points={`0,40 ${points.join(" ")} ${last},40`} fill="#ebe8e1" />}
        <line x1={0} x2={100} y1={20} y2={20} stroke="#8b8f99" strokeWidth={0.5} vectorEffect="non-scaling-stroke" strokeDasharray="3 3" />
      </svg>
      <span aria-hidden className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `calc(${X(at)}% - 1px)` }} />
      {review.moves.filter((m) => SHOWN.has(m.rating)).map((m) => (
        <span
          key={m.ply}
          aria-hidden
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/70"
          style={{
            left: `${X(m.ply + 1)}%`,
            top: `${(Y(review.standings[m.ply + 1].chance) / 40) * 100}%`,
            background: RATING_LOOK[m.rating].color,
          }}
        />
      ))}
      <input
        type="range"
        min={0}
        max={total}
        value={at}
        onChange={(e) => onPick(Number(e.target.value))}
        aria-label="Go to a move"
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
