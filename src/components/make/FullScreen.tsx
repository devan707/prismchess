import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** A step that needs the whole screen, over the page it belongs to, so nothing
 *  on that page is lost. */
export function FullScreen({ title, line, onClose, children }: { title: string; line: string; onClose: () => void; children: ReactNode }) {
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background text-foreground focus:outline-none">
          <div className="sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 pl-4 pr-1">
              <DialogPrimitive.Title className="truncate font-display text-lg font-bold">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <Button size="icon" variant="ghost" aria-label="Close"><X /></Button>
              </DialogPrimitive.Close>
            </div>
          </div>
          <div className="mx-auto max-w-5xl px-3 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:px-4">
            <DialogPrimitive.Description className="mb-4 px-1 text-sm text-muted-foreground">{line}</DialogPrimitive.Description>
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
