import { lookOf } from "@/lib/levels";
import { cn } from "@/lib/utils";

/** "Level 4", beside a player's name. It gets brighter as they climb. Nothing for someone
 *  without a level, such as a visitor. With `shortens` it reads "Lv 4" where its bar says so. */
export function LevelTag({ level, shortens, className }: { level?: number | null; shortens?: boolean; className?: string }) {
  if (!level) return null;
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded border px-1.5 text-[0.6875rem] font-semibold leading-none", lookOf(level).tag, className)}>
      {shortens ? (
        <>
          <span className="sr-only">Level {level}</span>
          <span aria-hidden className="group-data-[fit=short]/who:hidden">Level {level}</span>
          <span aria-hidden className="hidden group-data-[fit=short]/who:inline">Lv {level}</span>
        </>
      ) : <>Level {level}</>}
    </span>
  );
}
