import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lostDrawing, type drawPiece } from "@/lib/chest.functions";
import { keepDrawn } from "@/lib/drawn-pictures";
import { keepRedraw, redrawFor, type DrawnJob, type Redraw } from "@/lib/free-redraw";
import { getAccountUser } from "@/lib/guest";
import { drawingNow, setDrawingNow } from "@/lib/piece-draft";
import type { Chest } from "@/lib/shards";

/** Before the number of a free redraw while he draws it. */
const FREE = "free:";

/** A drawing was paid for and its pictures never came: the phone lost its connection, or the page was closed. */
export async function settleLost(lost: (x: { data: { id: string; free?: boolean } }) => Promise<{ back: number; free?: boolean; freeCover?: boolean; chest: Chest | null }>, onChest: (chest: Chest) => void): Promise<boolean> {
  const now = drawingNow();
  if (!now) return false;
  const free = now.startsWith(FREE);
  const res = await lost({ data: free ? { id: now.slice(FREE.length), free } : { id: now } });
  setDrawingNow(null);
  if (res.chest) onChest(res.chest);
  if (res.back) toast.message("The drawing got lost on the way", { id: "lost-drawing", description: `Your ${res.back} shards are back in your chest.` });
  if (res.free) toast.message("The drawing got lost on the way", { id: "lost-drawing", description: "Your free redraw is still there." });
  if (res.freeCover) toast.message("The drawing got lost on the way", { id: "lost-drawing", description: "Your free first cover is still available." });
  return res.back > 0 || !!res.free || !!res.freeCover;
}

type Ask = (id: string) => ReturnType<typeof drawPiece>;

/** Pays for one drawing, or has the last one drawn again for free. What comes back is kept on this device under `keep`, and goes to the ones to pick from. */
export function usePaidDrawing({ keep, onMade, onBusy, onChest, onAccount }: {
  keep: string | null;
  onMade: (pictures: string[]) => void;
  onBusy: (on: boolean) => void;
  onChest: (chest: Chest) => void;
  onAccount: () => void;
}) {
  const lost = useServerFn(lostDrawing);
  /** The last one, while it can be drawn once more for free. */
  const [redraw, setRedraw] = useState<Redraw | null>(null);
  useEffect(() => setRedraw(redrawFor(keep)), [keep]);
  const setLast = (it: Redraw | null) => { setRedraw(it); keepRedraw(keep, it); };
  /** `along`: the ones it was made from, so they stay next to it. `job`: what's paid for. Without it this is the free one. */
  const run = async (ask: Ask, along: string[], job?: DrawnJob): Promise<string[] | null> => {
    onBusy(true);
    try {
      if (!(await getAccountUser())) {
        onAccount();
        return null;
      }
      const id = job ? crypto.randomUUID() : redraw!.id;
      setDrawingNow(job ? id : FREE + id);
      const res = await ask(id);
      if (res.chest) onChest(res.chest);
      const pictures = res.ok ? [...res.pictures, ...along] : [];
      if (res.ok && keep) await keepDrawn(keep, pictures);
      setDrawingNow(null);
      if (res.ok) {
        setLast(job && res.redraw ? { id, at: Date.now(), job } : null);
        onMade(pictures);
        if (res.half) toast.message("Only one picture came out, so half your shards are back.");
        return res.pictures;
      }
      if (res.used) setLast(null);
      toast.error(res.error);
    } catch {
      // What was paid goes back now, or the next time the page opens.
      if (!(await settleLost(lost, onChest).catch(() => false))) toast.error("We couldn't reach the Wizard. Check your connection and try again.");
    } finally {
      onBusy(false);
    }
    return null;
  };
  return {
    redraw,
    pay: (job: DrawnJob, ask: Ask, along: string[] = []) => run(ask, along, job),
    free: (ask: Ask, along: string[] = []) => run(ask, along),
  };
}
