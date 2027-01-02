import { ArrowUp, Minus, Plus } from "@/components/icons";
import type { StepDirRel } from "@/game/customMovement";
import { COMPASS } from "@/game/sentences";

const ROSE = ["NW", "N", "NE", "W", "", "E", "SW", "S", "SE"];
const NAME: Record<string, string> = { N: "Forward", NE: "Forward right", E: "Right", SE: "Back right", S: "Back", SW: "Back left", W: "Left", NW: "Forward left" };
const KEY = "pick h-11 w-11 min-w-0 px-0";
const Arrow = ({ to }: { to: number }) => <ArrowUp aria-hidden className="h-5 w-5" style={{ transform: `rotate(${to}deg)` }} />;
const turn = (d: string) => COMPASS.indexOf(d as (typeof COMPASS)[number]) * 45;

/** The eight ways around a piece. Every one that it goes is lit. */
export function Rose({ dirs, onTap }: { dirs: string[]; onTap: (d: string) => void }) {
  return (
    <div role="group" aria-label="Which way" className="grid w-max grid-cols-3 gap-1">
      {ROSE.map((d) => (d ? (
        <button key={d} type="button" className={KEY} aria-label={NAME[d]} title={NAME[d]} aria-pressed={dirs.includes(d)} onClick={() => onTap(d)}><Arrow to={turn(d)} /></button>
      ) : <span key="me" aria-hidden className="flex h-11 w-11 items-center justify-center"><span className="h-3 w-3 rounded-full bg-foreground" /></span>))}
    </div>
  );
}

const TURNS: [StepDirRel, string, number[]][] = [
  ["half-ccw", "Half left", [-45]], ["same", "Straight on", [0]], ["half-cw", "Half right", [45]],
  ["perp-ccw", "Turn left", [-90]], ["any-perp", "Left or right", [-90, 90]], ["perp-cw", "Turn right", [90]],
  ["any-half", "Half left or half right", [-45, 45]],
];
/** Which way a later step goes, seen from the one before it. */
export function Turns({ value, onChange }: { value?: StepDirRel; onChange: (rel: StepDirRel) => void }) {
  return (
    <div role="group" aria-label="Which way from there" className="grid w-max grid-cols-3 gap-1">
      {TURNS.map(([rel, name, to]) => (
        <button key={rel} type="button" className={rel === "any-half" ? "pick h-11 min-w-0 px-0 col-span-3" : KEY} aria-label={name} title={name} aria-pressed={value === rel} onClick={() => onChange(rel)}>
          {to.length > 1 ? <span aria-hidden className="flex">{to.map((n) => <ArrowUp key={n} className="h-4 w-4" style={{ transform: `rotate(${n}deg)` }} />)}</span> : <Arrow to={to[0]} />}
        </button>
      ))}
    </div>
  );
}

export type Reach = { n: number | "any"; /** All of it or nothing. */ exact: boolean };
/** How far: a number of squares, all the way up to it or exactly that, or as far as it likes. */
export function Far({ value: { n, exact }, any, onChange }: { value: Reach; /** Whether it can go on as far as it likes. */ any: boolean; onChange: (next: Reach) => void }) {
  const many = n === "any" ? 3 : Math.max(2, n);
  return (
    <div className="space-y-1" role="group" aria-label="How far">
      <div className="flex items-center gap-1">
        <button type="button" className={KEY} aria-label="One square less" disabled={n === "any" || n <= 1} onClick={() => onChange({ n: +n - 1, exact })}><Minus className="h-4 w-4" /></button>
        <output className="min-w-0 flex-1 text-center text-sm font-semibold leading-tight tabular-nums">{n === "any" ? "As far as it likes" : `${n} ${n === 1 ? "square" : "squares"}`}</output>
        <button type="button" className={KEY} aria-label="One square more" disabled={n === "any" || n >= 15} onClick={() => onChange({ n: +n + 1, exact })}><Plus className="h-4 w-4" /></button>
      </div>
      <div className="flex gap-1">
        {([["Up to", n !== "any" && n > 1 && !exact, { n: many, exact: false }], ["Exactly", n !== "any" && n > 1 && exact, { n: many, exact: true }], ["Any", n === "any", { n: "any", exact: false }]] as const).map(([name, on, next]) => (
          <button key={name} type="button" className="pick min-w-0 flex-1 px-0.5 text-xs" aria-label={name === "Any" ? "Any distance" : name} disabled={name === "Any" && !any} aria-pressed={on} onClick={() => onChange(next)}>{name}</button>
        ))}
      </div>
    </div>
  );
}
