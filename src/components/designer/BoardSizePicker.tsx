import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EASY_WIDTH, MAX_SIDE, MIN_SIDE } from "@/game/squares";

interface Props {
  rows: number;
  cols: number;
  onChange: (rows: number, cols: number) => void;
  /** Whether a tap on the board cuts squares out right now. */
  cutting: boolean;
  onCutting: (on: boolean) => void;
  /** How many are cut out. */
  cut: number;
  onRestore: () => void;
}

const PRESETS: Array<[number, number, string]> = [
  [5, 5, "5×5"],
  [6, 6, "6×6"],
  [8, 8, "8×8"],
  [10, 10, "10×10"],
  [12, 3, "12×3"],
  [8, 5, "8×5"],
  [8, 10, "8×10"],
  [12, 12, "12×12"],
  [16, 12, "16×12"],
  [16, 16, "16×16"],
];

/** Only a size that's possible changes the board, so "1" on the way to "16" doesn't shrink it. */
function Side({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="flex-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={MIN_SIDE}
        max={MAX_SIDE}
        value={typed ?? value}
        onChange={(e) => {
          setTyped(e.target.value);
          const n = Math.floor(Number(e.target.value));
          if (n >= MIN_SIDE && n <= MAX_SIDE) onChange(n);
        }}
        onBlur={() => setTyped(null)}
      />
    </div>
  );
}

export function BoardSizePicker({ rows, cols, onChange, cutting, onCutting, cut, onRestore }: Props) {
  return (
    <div className="prism-panel rounded-lg border p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="title-card">Board size</h3>
        <Button variant={cutting ? "default" : "outline"} className="min-h-11" aria-pressed={cutting} onClick={() => onCutting(!cutting)}>
          {cutting ? "Done" : "Cut out squares"}
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map(([r, c, label]) => {
          const active = r === rows && c === cols;
          return (
            <button key={label} type="button" className="pick" aria-pressed={active} onClick={() => onChange(r, c)}>{label}</button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <Side id="board-rows" label="Rows" value={rows} onChange={(n) => onChange(n, cols)} />
        <span className="pt-5 text-muted-foreground">×</span>
        <Side id="board-cols" label="Columns" value={cols} onChange={(n) => onChange(rows, n)} />
      </div>
      <p className="text-xs text-muted-foreground">
        {cols > EASY_WIDTH
          ? `More than ${EASY_WIDTH} columns makes small squares on a phone. More rows is fine.`
          : `From ${MIN_SIDE} to ${MAX_SIDE} each way.`}
      </p>
      {cut > 0 && (
        <Button variant="outline" className="min-h-11 w-full" onClick={onRestore}>
          Bring back {cut === 1 ? "the square you cut out" : `all ${cut} squares you cut out`}
        </Button>
      )}
    </div>
  );
}
