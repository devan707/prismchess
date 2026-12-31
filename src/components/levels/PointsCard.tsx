import { Link } from "@tanstack/react-router";
import { ChevronRight } from "@/components/icons";
import { ChestButton, useChest } from "@/components/pieces/maker/Chest";
import { toNext } from "@/lib/levels";
import { Bar } from "./Bar";

/** On your own page: your points, what's left to the next level, and your shards. */
export function PointsCard({ points, level }: { points: number; level: number }) {
  const next = toNext(points, level), { chest, look } = useChest();
  return (
    <section aria-label="Points" className="prism-panel rounded-xl border px-4 pb-1 pt-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <b className="font-semibold tabular-nums">{points.toLocaleString()} {points === 1 ? "point" : "points"}</b>
        <span className="text-sm tabular-nums text-muted-foreground">{next ? `${next.left.toLocaleString()} to Level ${next.next}` : "The highest level"}</span>
      </div>
      {next && <Bar part={next.part} label={`On the way to Level ${next.next}`} />}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{next && "Only you see this bar"}</span>
        <Link to="/points" search={{ show: "points" }} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium hover:underline">How to get points <ChevronRight className="h-4 w-4" aria-hidden /></Link>
      </div>
      {chest && (
        <div className="-mx-4 flex items-center gap-3 border-t px-4 py-1">
          <ChestButton chest={chest} onLook={() => void look()} />
          <span className="min-w-0 flex-1 text-sm text-muted-foreground">shards of light</span>
          <Link to="/points" search={{ show: "shards" }} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium hover:underline">What they're for <ChevronRight className="h-4 w-4" aria-hidden /></Link>
        </div>
      )}
    </section>
  );
}
