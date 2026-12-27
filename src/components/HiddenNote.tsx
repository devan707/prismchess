import { EyeOff } from "@/components/icons";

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
