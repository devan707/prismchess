import { Button } from "@/components/ui/button";
import type { MirroredStep } from "@/game/placing";

const KEY = "pc:mirrorExplained";
export const mirrorExplained = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const noteMirrorExplained = () => { try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked */ } };

/** Says why something also happened on the other side, the first time it does. */
export function MirrorNote({ steps, onTurnOff, onKeep }: { steps: MirroredStep[]; onTurnOff: () => void; onKeep: () => void }) {
  if (!steps.length) return null;
  const placed = steps.some((s) => s.some((c) => c.got));
  const many = steps.length > 1;
  return (
    <div role="status" className="prism-panel space-y-2 rounded-xl border p-3 text-sm">
      <p>
        <strong>Black mirrors White.</strong>{" "}
        {placed ? "What you place is copied to the other side." : "What you clear is cleared on the other side too."}
      </p>
      <p className="text-muted-foreground">
        {placed
          ? `Turn it off and the ${many ? "copies go" : "copy goes"} away.`
          : "Turn it off and the other side comes back."}
      </p>
      <div className="flex gap-2">
        <Button size="sm" className="min-h-11" onClick={onTurnOff}>Turn it off</Button>
        <Button size="sm" variant="outline" className="min-h-11" onClick={onKeep}>Keep it on</Button>
      </div>
    </div>
  );
}
