import { cn } from "@/lib/utils";

/** How much of something is done, from 0 to 1. */
export function Bar({ part, label, className }: { part: number; label: string; className?: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden rounded-full bg-foreground/10", className)}>
      {/* A little always shows once it has begun. */}
      <div className="h-full rounded-full bg-(image:--level-ten)" style={{ width: percent ? `max(${percent}%, 0.5rem)` : 0 }} />
    </div>
  );
}
