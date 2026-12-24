import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Palette } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { VariantArt } from "@/looks/types";
import { BoardBeside } from "./BoardBeside";
import { LOOKS_LINE, LooksPanel } from "./LooksPanel";
import { SampleBoard } from "./SampleBoard";

interface Props {
  art?: VariantArt | null;
  /** The board to keep in view. Without one, a sample game is shown. */
  board?: ReactNode;
  rows?: number;
  cols?: number;
  /** The button that opens it. Without one, a palette icon. */
  trigger?: ReactNode;
}

/** Full screen for choosing looks, with a board that shows every change. */
export function LookSheet({ art, board, rows = 8, cols = 8, trigger }: Props) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="icon" aria-label="Looks" title="Looks">
            <Palette className="h-4 w-4" />
          </Button>
        )}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background text-foreground focus:outline-none">
          <div className="mx-auto max-w-6xl px-4">
            <BoardBeside
              board={board ?? <SampleBoard />}
              rows={rows}
              cols={cols}
              bar={
                <div className="flex items-center justify-between gap-3">
                  <DialogPrimitive.Title className="font-display text-xl font-bold">
                    Looks
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Close asChild>
                    <Button size="sm" className="min-h-10 px-5">
                      Done
                    </Button>
                  </DialogPrimitive.Close>
                </div>
              }
            >
              <DialogPrimitive.Description className="mb-5 text-sm">
                {LOOKS_LINE}
              </DialogPrimitive.Description>
              <LooksPanel art={art} />
            </BoardBeside>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
