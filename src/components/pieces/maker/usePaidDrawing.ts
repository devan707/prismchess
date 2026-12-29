import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { lostDrawing, type drawPiece } from "@/lib/chest.functions";
import { keepDrawn } from "@/lib/drawn-pictures";
import { getAccountUser } from "@/lib/guest";
import { drawingNow, setDrawingNow } from "@/lib/piece-draft";
import type { Chest } from "@/lib/shards";

/** A drawing was paid for and its pictures never came: the phone lost its connection, or the page was closed. */
export async function settleLost(lost: (x: { data: { id: string } }) => Promise<{ back: number; chest: Chest | null }>, onChest: (chest: Chest) => void): Promise<boolean> {
  const id = drawingNow();
  if (!id) return false;
  const res = await lost({ data: { id } });
  setDrawingNow(null);
  if (res.chest) onChest(res.chest);
  if (res.back) toast.message("The drawing got lost on the way", { id: "lost-drawing", description: `Your ${res.back} shards are back in your chest.` });
  return res.back > 0;
}

/** Pays for one drawing. What comes back is kept on this device under `keep`, and goes to the ones to pick from. */
export function usePaidDrawing({ keep, onMade, onBusy, onChest, onAccount }: {
  keep: string | null;
  onMade: (pictures: string[]) => void;
  onBusy: (on: boolean) => void;
  onChest: (chest: Chest) => void;
  onAccount: () => void;
}) {
  const lost = useServerFn(lostDrawing);
  /** `along`: the ones it was made from, so they stay next to it. */
  return async (ask: (id: string) => ReturnType<typeof drawPiece>, along: string[] = []): Promise<string[] | null> => {
    onBusy(true);
    try {
      if (!(await getAccountUser())) {
        onAccount();
        return null;
      }
      const id = crypto.randomUUID();
      setDrawingNow(id);
      const res = await ask(id);
      if (res.chest) onChest(res.chest);
      const pictures = res.ok ? [...res.pictures, ...along] : [];
      if (res.ok && keep) await keepDrawn(keep, pictures);
      setDrawingNow(null);
      if (res.ok) {
        onMade(pictures);
        if (res.half) toast.message("Only one picture came out, so half your shards are back.");
        return res.pictures;
      }
      toast.error(res.error);
    } catch {
      // What was paid goes back now, or the next time the page opens.
      if (!(await settleLost(lost, onChest).catch(() => false))) toast.error("We couldn't reach the Wizard. Check your connection and try again.");
    } finally {
      onBusy(false);
    }
    return null;
  };
}
