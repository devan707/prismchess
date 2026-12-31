import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { SHARDS } from "@/lib/shards";

/** What a visitor sees when they tap something that needs an account. Their piece waits, and what they tapped happens afterwards. */
export function AccountSheet({ name, what = "piece", line, picture, again, onGo, onClose }: {
  /** The piece or game they made, when there is one. */
  name?: string;
  /** What it is, while it has no name. */
  what?: string;
  /** What the account gets them, when nothing of theirs waits. */
  line?: string;
  picture?: ReactNode;
  /** They had their one try, and ask for more. */
  again?: boolean;
  onGo: (how: "new" | "back") => void;
  onClose: () => void;
}) {
  useBackCloses(true, onClose);
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement | null)?.focus(); }} className="mx-auto max-w-lg space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:border-x">
        <div className="flex items-center gap-3.5 pr-10">
          {picture && <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-piece-tile text-[2.4rem]">{picture}</span>}
          <div className="min-w-0">
            <SheetTitle className="font-display text-xl font-bold leading-tight">Sign up free to keep going</SheetTitle>
            <SheetDescription className="mt-1 text-[0.95rem]">
              {line ?? (again ? "That was your free try. An account gets you a chest of your own." : `Your ${name || what} waits right here.`)}
            </SheetDescription>
          </div>
        </div>
        <Button type="button" className="h-[3.25rem] w-full text-base font-bold" onClick={() => onGo("new")}>Sign up free</Button>
        <p className="text-center text-sm text-muted-foreground">With Google or your email. You get {SHARDS.chest} shards a week.</p>
        <button type="button" className="mx-auto flex min-h-11 cursor-pointer items-center text-sm underline underline-offset-4" onClick={() => onGo("back")}>I have an account</button>
      </SheetContent>
    </Sheet>
  );
}
