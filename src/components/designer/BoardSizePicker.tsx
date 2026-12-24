import { Input } from "@/components/ui/input";

interface Props {
  rows: number;
  cols: number;
  onChange: (rows: number, cols: number) => void;
}

const PRESETS: Array<[number, number, string]> = [
  [5, 5, "5×5"],
  [6, 6, "6×6"],
  [8, 8, "8×8"],
  [10, 10, "10×10"],
  [12, 3, "12×3"],
  [8, 5, "8×5"],
];

export function BoardSizePicker({ rows, cols, onChange }: Props) {
  const clamp = (n: number) => Math.min(12, Math.max(3, Math.floor(n)));
  return (
    <div className="prism-panel rounded-lg border p-3 space-y-3">
      <h3 className="title-card">Board size</h3>
      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map(([r, c, label]) => {
          const active = r === rows && c === cols;
          return (
            <button key={label} type="button" className="pick" aria-pressed={active} onClick={() => onChange(r, c)}>{label}</button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label htmlFor="board-rows" className="text-xs text-muted-foreground">Rows</label>
          <Input
            id="board-rows"
            type="number"
            min={3}
            max={12}
            value={rows}
            onChange={(e) => onChange(clamp(Number(e.target.value || 3)), cols)}
          />
        </div>
        <span className="pt-5 text-muted-foreground">×</span>
        <div className="flex-1">
          <label htmlFor="board-cols" className="text-xs text-muted-foreground">Columns</label>
          <Input
            id="board-cols"
            type="number"
            min={3}
            max={12}
            value={cols}
            onChange={(e) => onChange(rows, clamp(Number(e.target.value || 3)))}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">From 3 to 12 each way.</p>
    </div>
  );
}
