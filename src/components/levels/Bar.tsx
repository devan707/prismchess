import { cn } from "@/lib/utils";

/** How much of something is done, from 0 to 1. */
export function Bar({ part, over = 0, label, className }: { part: number; /** How much of the bar is on top of a full one, in its own color. */ over?: number; label: string; className?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden rounded-full bg-foreground/10", className)}>
      {/* A little always shows once it has begun. */}
      <div className={cn("h-full rounded-full bg-(image:--level-ten)", over > 0 && "flex justify-end overflow-hidden")} style={{ width: percent ? `max(${percent}%, 0.5rem)` : 0 }}>
        {over > 0 && <div className="border-l-2 border-background bg-(--keeper)" style={{ width: `max(${Math.round(over * 100)}%, 0.75rem)` }} />}
      </div>
    </div>
  );
}
