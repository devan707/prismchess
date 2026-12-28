import { Link } from "@tanstack/react-router";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { Bar } from "@/components/levels/Bar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useBackCloses } from "@/hooks/useBackCloses";
import type { Badge, BadgeGroup } from "@/lib/badges";
import secret from "@/assets/badges/secret.webp";
import { QUESTS } from "@/quests/quests";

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

const WAY: Partial<Record<BadgeGroup, { to: string; label: string }>> = {
  Playing: { to: "/lobby", label: "Play a game" },
  Making: { to: "/create", label: "Make something" },
  Community: { to: "/discover", label: "Open Community" },
  Quests: { to: "/lobby", label: "Play a quest" },
  Limited: { to: "/lobby", label: "Play a game" },
  Secret: { to: "/lobby", label: "Play a game" },
};
const BUG = { to: "/help", label: "Report a bug" };

/** One badge, large: what it's for, how far along they are, and the way there. */
export function BadgeSheet({ open: it, onClose }: { open: OpenBadge | null; onClose: () => void }) {
  useBackCloses(!!it, onClose);
  if (!it) return null;
  const { badge, have, progress, theirs } = it;
  const quest = badge.group === "Quests" ? QUESTS.find((q) => badge.id.startsWith(`${q.id}-`)) : undefined;
  const way = badge.id === "found-a-bug" ? BUG : quest ? { to: `/quests/${quest.id}`, label: `Play ${quest.name}` } : WAY[badge.group];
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
        {have && !theirs && <p className="mt-4 text-sm font-medium">You have this one</p>}
        <div className="mx-auto mt-6 grid max-w-xs gap-2">
          {!have && way && <Button asChild className="h-11"><Link to={way.to as never} onClick={onClose}>{way.label}</Link></Button>}
          <SheetClose asChild><Button variant="outline" className="h-11">Close</Button></SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
