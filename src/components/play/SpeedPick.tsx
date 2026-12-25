import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MAX_MINUTES, type ChessSetup } from "@/lib/chess-setup";
import { Tiles } from "./Tiles";

const MINUTES = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 180];
const BONUS = [0, 1, 2, 3, 5, 10, 15, 20, 30, 60];
const withCurrent = (list: number[], n: number) => (list.includes(n) ? list : [...list, n].sort((a, b) => a - b));

type Time = Pick<ChessSetup, "minutes" | "increment">;
type Speed = "blitz" | "rapid" | "none";
const speedOf = (t: Time): Speed | null =>
  t.minutes === null ? "none" : t.increment > 0 ? null : t.minutes === 5 ? "blitz" : t.minutes === 10 ? "rapid" : null;

/** How fast to play, in the same words for every game. */
export function SpeedPick({ value, onChange, person }: {
  value: Time;
  onChange: (t: Time) => void;
  /** Against a person, no clock means 3 days for each move. */
  person: boolean;
}) {
  const [own, setOwn] = useState<string | null>(null);
  const setSpeed = (v: Speed) => {
    setOwn(null);
    onChange({ minutes: v === "none" ? null : v === "blitz" ? 5 : 10, increment: 0 });
  };
  const type = (text: string) => {
    setOwn(text);
    const n = Math.floor(Number(text));
    if (n >= 1) onChange({ ...value, minutes: Math.min(MAX_MINUTES, n) });
  };
  return (
    <div className="space-y-2">
      <Tiles<Speed>
        title="How fast?"
        value={speedOf(value)}
        onChange={setSpeed}
        options={[
          { value: "blitz", label: "Blitz", hint: "5 min each" },
          { value: "rapid", label: "Rapid", hint: "10 min each" },
          person
            ? { value: "none", label: "Daily", hint: "3 days a move" }
            : { value: "none", label: "No clock", hint: "Take your time" },
        ]}
      />
      {value.minutes !== null && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="pick-minutes" className="px-1 text-xs text-muted-foreground">Minutes each</Label>
            {own === null ? (
              <Select value={String(value.minutes)} onValueChange={(v) => (v === "own" ? setOwn(String(value.minutes)) : onChange({ ...value, minutes: Number(v) }))}>
                <SelectTrigger id="pick-minutes" className="h-11 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {withCurrent(MINUTES, value.minutes).map((n) => <SelectItem key={n} value={String(n)}>{n} min</SelectItem>)}
                  <SelectItem value="own">Your own</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <input
                id="pick-minutes" type="number" inputMode="numeric" min={1} max={MAX_MINUTES} autoFocus
                value={own}
                onFocus={(e) => e.target.select()} // so typing replaces the old number
                onChange={(e) => type(e.target.value)}
                onBlur={() => setOwn(null)}
                className="h-11 w-full rounded-md border bg-card px-3 text-base"
              />
            )}
          </div>
          <div className="space-y-1">
            <Label htmlFor="pick-bonus" className="px-1 text-xs text-muted-foreground">Bonus time per move</Label>
            <Select value={String(value.increment)} onValueChange={(v) => onChange({ ...value, increment: Number(v) })}>
              <SelectTrigger id="pick-bonus" className="h-11 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {withCurrent(BONUS, value.increment).map((n) => <SelectItem key={n} value={String(n)}>{n === 0 ? "None" : `${n} sec`}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
    </div>
  );
}

export function ColorPick({ value, onChange }: { value: ChessSetup["color"]; onChange: (c: ChessSetup["color"]) => void }) {
  return (
    <Tiles
      title="Which color?"
      value={value}
      onChange={onChange}
      options={[
        { value: "w", label: "White" },
        { value: "random", label: "Either" },
        { value: "b", label: "Black" },
      ]}
    />
  );
}
