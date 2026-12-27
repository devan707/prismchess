import type { Difficulty } from "@/game/types";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CHESS_LEVELS, variantLevel } from "@/game/chess/levels";
import type { PlayPrefs } from "@/lib/play-prefs";

interface Props {
  value: PlayPrefs;
  onChange: (next: PlayPrefs) => void;
  compact?: boolean;
  /** Normal chess has more levels than the variants. */
  standard?: boolean;
}

/** Shared controls for difficulty + show-move-hints + show-piece-info-window. */
export function PlayPrefsForm({ value, onChange, compact, standard }: Props) {
  const set = <K extends keyof PlayPrefs>(k: K, v: PlayPrefs[K]) => onChange({ ...value, [k]: v });
  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div>
        <Label className="text-xs text-muted-foreground">Difficulty</Label>
        <Select value={standard ? value.difficulty : variantLevel(value.difficulty)} onValueChange={(v) => set("difficulty", v as Difficulty)}>
          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            {CHESS_LEVELS.filter((l) => standard || variantLevel(l.id) === l.id).map((l) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <HelpSwitches value={value} onChange={onChange} />
    </div>
  );
}

/** The two helpers on the board. */
export function HelpSwitches({ value, onChange }: Pick<Props, "value" | "onChange">) {
  const set = (patch: Partial<PlayPrefs>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-md border bg-card p-2.5">
        <div className="min-w-0">
          <Label className="text-sm">Show where a piece can go</Label>
          <p className="text-xs text-muted-foreground">Lights up its squares when you tap it.</p>
        </div>
        <Switch checked={value.showHints} onCheckedChange={(v) => set({ showHints: v })} aria-label="Show where a piece can go" />
      </div>
      <div className="flex items-center justify-between gap-3 rounded-md border bg-card p-2.5">
        <div className="min-w-0">
          <Label className="text-sm">Piece tips</Label>
          <p className="text-xs text-muted-foreground">What the piece you tap does, above the board.</p>
        </div>
        <Switch checked={value.showTips} onCheckedChange={(v) => set({ showTips: v })} aria-label="Piece tips" />
      </div>
    </div>
  );
}
