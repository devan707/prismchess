import { Link } from "@tanstack/react-router";
import { ChevronRight } from "@/components/icons";
import { toNext } from "@/lib/levels";
import { Bar } from "./Bar";

/** On your own page: your points and what's left to the next level. */
export function PointsCard({ points, level }: { points: number; level: number }) {
  const next = toNext(points, level);
  return (
    <section aria-label="Points" className="prism-panel rounded-xl border px-4 pb-1 pt-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <b className="font-semibold tabular-nums">{points.toLocaleString()} {points === 1 ? "point" : "points"}</b>
        <span className="text-sm tabular-nums text-muted-foreground">{next ? `${next.left.toLocaleString()} to Level ${next.next}` : "The highest level"}</span>
      </div>
      {next && <Bar part={next.part} label={`On the way to Level ${next.next}`} />}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{next && "Only you see this bar"}</span>
        <Link to="/points" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium hover:underline">How to get points <ChevronRight className="h-4 w-4" aria-hidden /></Link>
      </div>
    </section>
  );
}
