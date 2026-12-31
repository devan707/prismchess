import { Sparkles } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Beside the name of one of the game's own characters, where a player has their level. */
export function NpcTag({ className }: { className?: string }) {
  return (
    <span title="An automated character who works here" className={cn("inline-flex h-5 shrink-0 items-center gap-0.5 whitespace-nowrap rounded border border-primary/50 bg-primary/10 px-1 text-[0.6875rem] font-semibold leading-none text-foreground", className)}>
      <Sparkles className="h-3 w-3 text-primary" aria-hidden /> NPC<span className="sr-only">, an automated character</span>
    </span>
  );
}
