import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, X } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** A step that needs the whole screen, over the page it belongs to, so nothing
 *  on that page is lost. */
export function FullScreen({ title, line, onClose, back, narrow, footer, children }: {
  title: string;
  line: string;
  onClose: () => void;
  /** It lies on another full screen: an arrow back in place of the cross. */
  back?: boolean;
  /** One column to read, also on a wide screen. */
  narrow?: boolean;
  /** The one thing to press, always in view at the bottom. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const width = narrow ? "max-w-lg" : "max-w-5xl";
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogPrimitive.Portal>
        {/* Keeps the page underneath from scrolling. */}
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background" />
        <DialogPrimitive.Content className="fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain bg-background text-foreground focus:outline-none">
          <div className="sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)]">
            <div className={`mx-auto flex h-14 ${width} items-center gap-1 ${back ? "pl-1 pr-4" : "justify-between pl-4 pr-1"}`}>
              {back && <DialogPrimitive.Close asChild><Button size="icon" variant="ghost" aria-label="Back"><ChevronLeft /></Button></DialogPrimitive.Close>}
              <DialogPrimitive.Title className="truncate font-display text-lg font-bold">{title}</DialogPrimitive.Title>
              {!back && <DialogPrimitive.Close asChild><Button size="icon" variant="ghost" aria-label="Close"><X /></Button></DialogPrimitive.Close>}
            </div>
          </div>
          <div className={`mx-auto w-full ${width} flex-1 px-3 pt-4 sm:px-4 ${footer ? "pb-6" : "pb-[max(2rem,env(safe-area-inset-bottom))]"}`}>
            <DialogPrimitive.Description className="mb-4 px-1 text-sm text-muted-foreground">{line}</DialogPrimitive.Description>
            {children}
          </div>
          {footer && (
            <div className="sticky bottom-0 z-10 border-t bg-background px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
              <div className="mx-auto max-w-lg sm:px-1">{footer}</div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
