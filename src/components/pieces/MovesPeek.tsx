import { useRef, useState, type TouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { HowItMoves } from "@/components/pieces/HowItMoves";
import { PieceReachPreview, TinyReach } from "@/components/pieces/PieceReachPreview";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SheetContent } from "@/components/ui/sheet";
import type { PieceDef } from "@/game/types";
import { useBackCloses } from "@/hooks/useBackCloses";
import { cn } from "@/lib/utils";
import { pageOf, type Post } from "@/lib/post";

interface Props {
  def: PieceDef;
  post: Post;
  className?: string;
}

/** The tiny board on a piece's card. A tap shows it large over the list, with the rest of what the
 *  piece does in words, so nobody has to leave the list to see how a piece works. */
export function MovesPeek({ def, post, className }: Props) {
  // Once it has been open it stays, so it can slide away.
  const [open, setOpen] = useState<boolean>();
  const board = useRef<HTMLElement | null>(null);
  return (
    <>
      <TinyReach def={def} className={className} label={`See how ${post.name} moves`} onOpen={(button) => { board.current = button; setOpen(true); }} />
      {open !== undefined && <MovesWindow def={def} post={post} open={open} onClose={() => setOpen(false)} onShut={() => board.current?.focus({ preventScroll: true })} />}
    </>
  );
}

function MovesWindow({ def, post, open, onClose, onShut }: Omit<Props, "className"> & { open: boolean; onClose: () => void; onShut: () => void }) {
  useBackCloses(open, onClose);
  const [phone] = useState(() => matchMedia("(max-width: 639px)").matches);
  const pull = usePullDown(onClose);
  const inside = (
    <>
      {phone && <span aria-hidden className="mx-auto -mt-2 mb-3 block h-1 w-10 rounded-full bg-foreground/25" />}
      <DialogHeader>
        <DialogTitle className="font-display text-xl [overflow-wrap:anywhere]">{post.name}</DialogTitle>
        <DialogDescription>How it moves</DialogDescription>
      </DialogHeader>
      <div className="mt-4 flex flex-col gap-4 sm:mt-0 sm:flex-row sm:gap-6">
        <div className="mx-auto w-full max-w-[300px] sm:mx-0 sm:shrink-0"><PieceReachPreview def={def} width={300} /></div>
        <HowItMoves def={def} />
      </div>
      {/* Takes the place in the history that the back button would have used, so Back comes straight back to the list. */}
      <Button asChild variant="secondary" className="mt-5 h-11 w-full sm:mt-0 sm:w-auto sm:justify-self-start"><Link to={pageOf(post) as never} replace>See the piece</Link></Button>
    </>
  );
  // Keys and screen readers go into the window, and back to the tiny board after it.
  const focus = {
    onOpenAutoFocus: (e: Event) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus({ preventScroll: true }); },
    onCloseAutoFocus: (e: Event) => { e.preventDefault(); onShut(); },
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      {phone
        ? <SheetContent side="bottom" {...focus} {...pull} className="mx-auto max-h-[88dvh] max-w-lg overflow-y-auto overscroll-contain pb-[max(1.25rem,env(safe-area-inset-bottom))]">{inside}</SheetContent>
        : <DialogContent {...focus} className="max-w-2xl">{inside}</DialogContent>}
    </Dialog>
  );
}

/** A sheet follows a finger that pulls it down from its top, and shuts when it's let go far enough down. */
function usePullDown(close: () => void) {
  const from = useRef<{ y: number; at: number } | null>(null);
  const down = (e: TouchEvent) => (from.current ? e.changedTouches[0].clientY - from.current.y : 0);
  const letGo = (e: TouchEvent<HTMLElement>) => {
    const style = e.currentTarget.style;
    style.transition = "";
    const far = down(e), quick = from.current && Date.now() - from.current.at < 250;
    from.current = null;
    if (e.type === "touchend" && far > (quick ? 40 : 100)) close(); // it slides away from where it is
    else style.transform = "";
  };
  return {
    onTouchStart: (e: TouchEvent<HTMLElement>) => {
      const t = e.touches[0];
      from.current = e.touches.length === 1 && e.currentTarget.scrollTop <= 0 ? { y: t.clientY, at: Date.now() } : null;
    },
    onTouchMove: (e: TouchEvent<HTMLElement>) => {
      if (!from.current) return;
      if (e.currentTarget.scrollTop > 0) from.current = null; // they're reading on
      const far = Math.max(0, down(e));
      e.currentTarget.style.transition = "none";
      e.currentTarget.style.transform = far ? `translateY(${far}px)` : "";
    },
    onTouchEnd: letGo,
    onTouchCancel: letGo,
  };
}
