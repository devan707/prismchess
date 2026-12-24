import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { saveAnimations, useAnimations } from "@/fx/prefs";

/** The player's own switch. It works for every game on this device. */
export function AnimationSwitch() {
  const on = useAnimations();
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border p-2.5">
      <div className="min-w-0">
        <Label htmlFor="play-animations" className="text-sm">
          Animations
        </Label>
        <p className="text-[11px] text-muted-foreground">
          Show pieces moving and attacks landing. Off, they change squares at once.
        </p>
      </div>
      <Switch id="play-animations" checked={on} onCheckedChange={saveAnimations} />
    </div>
  );
}
