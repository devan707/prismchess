import type { ReactNode } from "react";
import { ChevronDown } from "@/components/icons";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** One setting: its name and what it's on, and everything else a tap away. */
export function Fold({ name, now, open, onOpen, children }: { name: string; now?: string; open?: boolean; onOpen?: (open: boolean) => void; children: ReactNode }) {
  return (
    <Collapsible open={open} onOpenChange={onOpen} className="rounded-md border">
      <CollapsibleTrigger className="group flex min-h-12 w-full cursor-pointer items-center gap-2 px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex-1 font-semibold">{name}</span>
        <span className="text-right text-sm text-muted-foreground">{now}</span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="p-3 pt-0">{children}</CollapsibleContent>
    </Collapsible>
  );
}
