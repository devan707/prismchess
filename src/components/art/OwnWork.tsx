import { Checkbox } from "@/components/ui/checkbox";

/** The tick that goes with every picture a player adds. The server asks for it too.
 *  A picture the game drew for them doesn't need it. */
export function OwnWork({ checked, onChange, many, disabled }: { checked: boolean; onChange: (v: boolean) => void; many?: boolean; disabled?: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} className="h-5 w-5" />
      <span>{many ? "I made these pictures or I'm allowed to use them." : "I made this picture or I'm allowed to use it."}</span>
    </label>
  );
}
