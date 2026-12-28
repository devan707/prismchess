import { Plus, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ABSOLUTE_DIR_OPTIONS, RELATIVE_DIR_OPTIONS, type MoveStep, type StepDirAbs, type StepDirRel } from "@/game/customMovement";

const MAX_STEPS = 4;

/** A way of several steps goes a set distance and jumps over whatever is between. */
const asPlayed = (steps: MoveStep[]): MoveStep[] =>
  steps.length > 1 ? steps.map((s) => ({ ...s, jumps: true, exact: undefined, over: undefined, distance: s.distance === "unlimited" ? 1 : s.distance })) : steps;

/** Every step of a way to move, set one by one. */
export function StepsEditor({ steps, onChange }: { steps: MoveStep[]; onChange: (next: MoveStep[]) => void }) {
  const set = (next: MoveStep[]) => onChange(asPlayed(next));
  const remove = (i: number) => {
    const [first, ...rest] = steps.filter((_, j) => j !== i);
    // There's no step before the first one to turn from.
    set([first.direction.kind === "absolute" ? first : { ...first, direction: { kind: "absolute", dir: "any-8" } }, ...rest]);
  };
  return (
    <div className="space-y-2">
      {steps.map((step, i) => (
        <StepRow key={i} idx={i} step={step} several={steps.length > 1} onChange={(patch) => set(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))} onRemove={() => remove(i)} />
      ))}
      {steps.length > 1 && <p className="text-xs text-muted-foreground">It jumps over any pieces between where it starts and where it lands.</p>}
      {steps.length < MAX_STEPS && (
        <Button type="button" variant="outline" className="min-h-11" onClick={() => set([...steps, { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: true, captures: true }])}>
          <Plus /> Add a step
        </Button>
      )}
    </div>
  );
}

interface StepProps {
  idx: number;
  step: MoveStep;
  /** One of two or more: it can be removed, and it always jumps. */
  several: boolean;
  onChange: (patch: Partial<MoveStep>) => void;
  onRemove: () => void;
}

function StepRow({ idx, step, several, onChange, onRemove }: StepProps) {
  const isFirst = idx === 0;
  const dirKind = step.direction.kind;

  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-sm font-semibold">Step {idx + 1}</h5>
        {several && (
          <Button size="sm" variant="ghost" onClick={onRemove} className="h-11 w-11 p-0" aria-label="Remove">
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>

      {!isFirst && (
        <div className="flex items-center gap-4 text-sm">
          <label className="flex min-h-11 cursor-pointer items-center gap-1.5">
            <input
              type="radio"
              checked={dirKind === "absolute"}
              onChange={() => onChange({ direction: { kind: "absolute", dir: "any-8" } })}
            />
            Pick a direction
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-1.5">
            <input
              type="radio"
              checked={dirKind === "relative"}
              onChange={() => onChange({ direction: { kind: "relative", rel: "any-perp" } })}
            />
            Turn from the last step
          </label>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-2 text-sm">
        <div>
          <Label className="text-xs">Direction</Label>
          {dirKind === "absolute" ? (
            <NativeSelect
              value={step.direction.kind === "absolute" ? step.direction.dir : "any-8"}
              onChange={(e) => onChange({ direction: { kind: "absolute", dir: e.target.value as StepDirAbs } })}
            >
              {ABSOLUTE_DIR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </NativeSelect>
          ) : (
            <NativeSelect
              value={step.direction.kind === "relative" ? step.direction.rel : "same"}
              onChange={(e) => onChange({ direction: { kind: "relative", rel: e.target.value as StepDirRel } })}
            >
              {RELATIVE_DIR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </NativeSelect>
          )}
        </div>
        <div>
          <Label className="text-xs">Distance</Label>
          <NativeSelect
            value={typeof step.distance === "number" ? String(step.distance) : "unlimited"}
            onChange={(e) => {
              const v = e.target.value;
              const distance = v === "unlimited" ? "unlimited" : Number(v);
              onChange(distance === 2 || distance === 3 ? { distance } : { distance, exact: undefined, over: undefined });
            }}
          >
            <option value="1">1 square</option>
            <option value="2">2 squares</option>
            <option value="3">3 squares</option>
            {!several && <option value="unlimited">Any distance</option>}
          </NativeSelect>
        </div>
        {!several && <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={step.jumps}
              onChange={(e) => onChange({ jumps: e.target.checked, exact: undefined, over: undefined })}
            />
            Jumps over pieces
          </label>
        </div>}
      </div>
      {!several && !step.jumps && (step.distance === 2 || step.distance === 3) && (
        <div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!step.exact}
              onChange={(e) => onChange({ exact: e.target.checked || undefined })}
            />
            Must go exactly {step.distance} squares
          </label>
          <p className="text-xs text-muted-foreground">
            {step.exact ? "It can't go if a piece is in the way." : `Now it can also stop after ${step.distance === 2 ? "1 square" : "1 or 2 squares"}.`}
          </p>
        </div>
      )}
      {!several && step.jumps && (step.distance === 2 || step.distance === 3) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={!!step.over}
            onChange={(e) => onChange({ over: e.target.checked || undefined })}
          />
          Only when there's a piece to jump over
        </label>
      )}
    </div>
  );
}
