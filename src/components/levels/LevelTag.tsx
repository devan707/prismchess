import { lookOf } from "@/lib/levels";
import { cn } from "@/lib/utils";

/** "Level 4", beside a player's name. It gets brighter as they climb. Nothing for someone
 *  without a level, such as a visitor. */
export function LevelTag({ level, className }: { level?: number | null; className?: string }) {
  if (!level) return null;
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded border px-1.5 text-[0.6875rem] font-semibold leading-none", lookOf(level).tag, className)}>
      Level {level}
    </span>
  );
}
