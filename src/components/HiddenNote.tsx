import { useState } from "react";
import { toast } from "sonner";
import { EyeOff } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { gateCheckAgain } from "@/lib/npcs.functions";

/** On something reports or staff have hidden. Other players never get this far. */
export function HiddenNote({ hidden }: { hidden?: boolean | null }) {
  if (!hidden) return null;
  return (
    <p className="flex items-start gap-2 text-xs text-muted-foreground">
      <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      Hidden from other players until we've looked at it. Only its maker and staff can see it.
    </p>
  );
}

/** On something the Gatekeeper hides: what's wrong, what to change, and a way to ask for another look.
 *  `mine` is false for staff, who only read it. */
export function GateNote({ gate, kind, id, mine, onShown }: { gate: { says: string; fix: string }; kind: "piece" | "game"; id: string; mine: boolean; onShown: () => void }) {
  const [now, setNow] = useState(gate);
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    try {
      const res = await gateCheckAgain({ data: { kind, id } });
      if (res.shown) { toast.success("It's fixed. Everybody can see it again."); onShown(); }
      else { setNow(res); toast("Not yet. Here's what's still in the way."); }
    } catch (e) { toast.error(e instanceof Error && e.message ? e.message : "That didn't work. Try again."); }
    setBusy(false);
  };
  return (
    <div role="status" className="space-y-2 rounded-lg border p-3 text-sm">
      <p className="flex items-start gap-2 font-medium"><EyeOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />The Gatekeeper is holding this {kind} back. Only {mine ? "you" : "its maker and staff"} can see it.</p>
      <p>{now.says}</p>
      <p><span className="font-medium">What to change:</span> {now.fix}</p>
      {mine && (
        <>
          <p className="text-xs text-muted-foreground">Tap Edit, make the change and save. It shows again right away.</p>
          <Button variant="outline" disabled={busy} onClick={again}>Check again</Button>
        </>
      )}
    </div>
  );
}
