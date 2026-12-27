import { useState } from "react";
import { Flag } from "@/components/icons";
import { GameTool } from "@/components/shell/GameTools";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface Way {
  icon: typeof Flag;
  label: string;
  /** What happens, in one plain sentence. */
  line: string;
  onPick: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/** Every way out of a game, from one button among its tools: only the ones that apply now. */
export function EndTool({ label, title, icon = Flag, ways }: { label: string; title: string; icon?: typeof Flag; ways: Way[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><GameTool icon={icon} label={label} aria-label={title} /></SheetTrigger>
      <SheetContent side="bottom" aria-describedby={undefined} className="mx-auto max-w-xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SheetHeader><SheetTitle>{title}</SheetTitle></SheetHeader>
        <div className="mt-3 divide-y border-y">
          {ways.map(({ icon: Icon, label: name, line, onPick, disabled, danger }) => (
            <SheetClose asChild key={name}>
              <button
                type="button"
                disabled={disabled}
                onClick={onPick}
                className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-1 py-2 text-left hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
              >
                <Icon className={cn("h-5 w-5 shrink-0", danger ? "text-destructive" : "text-muted-foreground")} />
                <span className="min-w-0">
                  <span className="block font-semibold">{name}</span>
                  <span className="block text-sm text-muted-foreground">{line}</span>
                </span>
              </button>
            </SheetClose>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
