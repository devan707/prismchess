import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { Bar } from "@/components/levels/Bar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import { wayTo } from "@/lib/badge-way";
import type { Badge } from "@/lib/badges";
import { featureBadge } from "@/lib/badges.functions";
import { shardsFor } from "@/lib/shards";
import secret from "@/assets/badges/secret.webp";

export interface OpenBadge {
  badge: Badge;
  have: boolean;
  progress?: { done: number; goal: number } | null;
  /** On someone else's page there's nothing to do about it. */
  theirs?: boolean;
}

/** What nobody is told before they have it. */
export const hidden = (b: OpenBadge) => b.badge.group === "Secret" && !b.have;
export const pictureOf = (b: OpenBadge) => (hidden(b) ? { picture: secret } : b.badge);

/** One badge, large: what it's for, how far along they are, and the way there. One they have can be
 *  the one that shows beside their name: `onFeatured` hears it right away, and again if it wasn't saved. */
export function BadgeSheet({ open: it, onClose, featured, onFeatured }: {
  open: OpenBadge | null; onClose: () => void; featured: string | null; onFeatured: (badge: string | null) => void;
}) {
  useBackCloses(!!it, onClose);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const shown = it?.badge.id;
  useEffect(() => setProblem(false), [shown]);
  const pick = async (badge: string | null) => {
    setBusy(true);
    setProblem(false);
    onFeatured(badge);
    try { await featureBadge({ data: { badge } }); }
    catch { onFeatured(featured); setProblem(true); }
    finally { setBusy(false); }
  };
  if (!it) return null;
  const { badge, have, progress, theirs } = it;
  const way = wayTo(badge);
  const mine = have && !theirs, isFeatured = mine && featured === badge.id;
  const more = !have && !hidden(it) && progress && progress.goal > 1 ? progress : null;
  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" onOpenAutoFocus={(e) => e.preventDefault()} className="mx-auto max-w-lg pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
        <BadgePicture badge={pictureOf(it)} off={!have && !hidden(it)} className="mx-auto mt-2 h-36 w-36" />
        <SheetTitle className="mt-4 font-display text-2xl font-bold">{hidden(it) ? "Secret" : badge.name}</SheetTitle>
        <SheetDescription className="mt-1 text-base">{hidden(it) ? "You'll see what it is when you get it." : badge.line}</SheetDescription>
        {more && (
          <div className="mx-auto mt-5 max-w-xs">
            <Bar part={more.done / more.goal} label={badge.name} />
            <p className="mt-2 text-sm tabular-nums text-muted-foreground">{more.done} of {more.goal}</p>
          </div>
        )}
        {!have && <p className="mt-4 text-sm font-medium tabular-nums">Brings {shardsFor(badge.id)} bonus shards</p>}
        {mine && <p role="status" className="mt-4 text-sm font-medium">{isFeatured ? "This is your featured badge" : "You have this one"}</p>}
        <div className="mx-auto mt-6 grid max-w-xs gap-2">
          {!have && way && <Button asChild className="h-11"><Link to={way.to as never} onClick={onClose}>{way.label}</Link></Button>}
          {mine && !isFeatured && (
            <>
              <Button className="h-11" disabled={busy} onClick={() => void pick(badge.id)}>Feature this badge</Button>
              <p className="mb-1 text-xs text-muted-foreground">It shows beside your name in games and in the community.</p>
            </>
          )}
          {isFeatured && <Button variant="outline" className="h-11" disabled={busy} onClick={() => void pick(null)}>Stop featuring it</Button>}
          {problem && <p role="alert" className="text-sm text-destructive">That wasn't saved. Try again.</p>}
          <SheetClose asChild><Button variant="outline" className="h-11">Close</Button></SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
