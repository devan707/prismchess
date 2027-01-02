import { NativeSelect } from "@/components/ui/input";
import { isWay, type Line } from "@/game/sentences";
import { isNext } from "./ideas";

const ASK = "block text-xs text-muted-foreground";
/** For what happens in the same turn as a move: after which one, and in what order. */
export function ThenControls({ line, lines, onChange }: { line: Line; lines: Line[]; onChange: (l: Line) => void }) {
  const v = line.v, next = isNext(line), takes = line.k === "change" && v.when === "cap", ways = lines.filter(isWay);
  const set = (more: Record<string, string>) => onChange({ ...line, v: { ...v, ...more } });
  const named = (l: Line) => `Move ${ways.indexOf(l) + 1}`;
  if (!next && !takes) return null;
  const starts = ways.filter((l) => l.v.when !== "then"), several = lines.filter(isNext).length > 1;
  return (
    <div className="mt-2.5 space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        {(starts.length > 1 || v.moveIds) && <label className={ASK}><span className="mb-1 block">After which move?</span><NativeSelect value={v.moveIds ?? ""} onChange={(e) => set({ moveIds: e.target.value })}><option value="">Any of its moves</option>{starts.filter((l) => l.id).map((l) => <option key={l.id} value={l.id}>{named(l)}</option>)}</NativeSelect></label>}
        {line.k === "again" && (ways.length > 1 || v.use) && <label className={ASK}><span className="mb-1 block">Which way does it go then?</span><NativeSelect value={v.use ?? ""} onChange={(e) => set({ use: e.target.value })}><option value="">Any way it moves</option>{ways.filter((l) => l.id).map((l) => <option key={l.id} value={l.id}>{named(l)}</option>)}</NativeSelect></label>}
        {next && several && <label className={ASK}><span className="mb-1 block">Its turn</span><NativeSelect value={v.order || "1"} onChange={(e) => set({ order: e.target.value })}>{["First", "Second", "Third"].map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</NativeSelect></label>}
        {next && <label className={ASK}><span className="mb-1 block">How many times?</span><NativeSelect value={v.count ?? "1"} onChange={(e) => set({ count: e.target.value, order: v.order || "1" })}>{["Once", "Twice", "Three times"].map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</NativeSelect></label>}
      </div>
      {next && (
        <div className="flex gap-1.5" role="group" aria-label="Does it have to?">
          <button type="button" className="pick flex-1 px-1 text-xs" aria-pressed={v.must !== "yes"} onClick={() => set({ must: "" })}>You can skip it</button>
          <button type="button" className="pick flex-1 px-1 text-xs" aria-pressed={v.must === "yes"} onClick={() => set({ must: "yes", order: v.order || "1" })}>It has to</button>
        </div>
      )}
    </div>
  );
}
