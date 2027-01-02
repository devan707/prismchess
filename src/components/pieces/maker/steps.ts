/** A way to move as the maker shows it: one straight line with everything a sentence can say, or a path of a few
 *  steps. Everything here turns one into the other without losing what both can hold. */
import { compileOption, type MoveStep, type StepDirAbs } from "@/game/customMovement";
import { dirFrom, dirsOf, optionsFrom, setPart, type Line } from "@/game/sentences";

export const MAX_STEPS = 6;
const DIR: Record<string, string> = { "any-8": "all", "any-orth": "orth", "any-diag": "diag" };
/** The eight ways that one step goes. */
export const waysOfStep = (s: MoveStep): string[] => (s.direction.kind === "absolute" ? dirsOf(DIR[s.direction.dir] ?? s.direction.dir) : []);
/** Those ways as one step has them: one of them, or a whole family. */
export const asStepDir = (dirs: string[]): StepDirAbs | undefined => {
  const is = dirFrom(dirs);
  return ({ all: "any-8", orth: "any-orth", diag: "any-diag" } as Record<string, StepDirAbs>)[is] ?? (dirs.length === 1 ? (dirs[0] as StepDirAbs) : undefined);
};

/** One step is one line, which says more: several directions, or what it may jump over. */
export function asLine(l: Line): Line {
  const [s, ...more] = l.k === "path" ? l.steps! : [];
  if (!s || more.length || s.direction.kind !== "absolute" || s.stop || s.take || (s.hop && s.jumps)) return l;
  const n = s.distance, one = n === 1, exactly = !one && n !== "unlimited" && (s.exact || (s.jumps && !s.each));
  // An old jump of any distance only ever went one square.
  if (n === "unlimited" && s.jumps && !s.each) return l;
  const { again: _, ...v } = l.v;
  const hop = s.hop && ({ behind: "hop", past: "past", take: "take", run: "run", through: "mine" } as const)[s.hop];
  return { ...(l.id ? { id: l.id } : {}), k: "own", v: { ...v, far: n === "unlimited" ? "any" : `${exactly ? "x" : ""}${n}`, dir: dirFrom(waysOfStep(s)), jump: one ? "no" : hop ? (hop === "hop" && exactly ? "need" : hop) : s.jumps ? (s.over ? "need" : "yes") : "no", ...(s.whose ? { whose: s.whose } : {}) } };
}

/** The steps of a way to move. An L is two of them. */
export const stepsOf = (l: Line): MoveStep[] => (l.k === "path" ? l.steps! : optionsFrom(l)[0]?.steps ?? []);
/** A single line, with its directions and distance side by side. */
export const isPlain = (l: Line) => l.k === "own" && l.v.far[0] !== "L";

export const withSteps = (l: Line, steps: MoveStep[], again = l.v.again === "yes" || l.v.far === "LL"): Line =>
  asLine({ ...(l.id ? { id: l.id } : {}), k: "path", v: { does: l.v.does, when: l.v.when, ...(again && canRepeat(steps) ? { again: "yes" } : {}) }, steps });
/** The same path over and over needs every step to be one sure jump. */
export const canRepeat = (steps: MoveStep[]) => steps.length > 1 && steps.every((s) => s.jumps && !s.stop && !s.take && !s.each && s.distance !== "unlimited");

/** One more step after the ones it has. `lost` is what the first ones can't keep once it's a path. */
export function addStep(l: Line): { line: Line; lost?: string } {
  let steps = stepsOf(l), lost: string | undefined;
  if (isPlain(l)) {
    const { far, dir, jump } = l.v, n = Number(far.replace("x", "")) || 1, dirs = dirsOf(dir), is = asStepDir(dirs);
    if (!is) lost = "Step 1 goes one way now. Add another move for the other ways.";
    steps = [{ direction: { kind: "absolute", dir: is ?? (dirs[0] as StepDirAbs) }, distance: n, jumps: jump !== "no", captures: true, ...(n > 1 && far[0] !== "x" ? { each: true as const } : {}) }];
    if (jump !== "no" && jump !== "yes") lost = "Step 1 jumps over any piece now.";
    if (far === "any") lost = "Step 1 goes 1 square now. Only the last step can go any distance.";
  } else if (steps.some((s) => s.distance === "unlimited")) {
    steps = steps.map((s) => (s.distance === "unlimited" ? { ...s, distance: 1, each: undefined } : s));
    lost = "The step before it goes 1 square now. Only the last step can go any distance.";
  }
  const next: MoveStep = { direction: { kind: "relative", rel: "any-perp" }, distance: 1, jumps: steps[steps.length - 1].jumps, captures: true };
  return { line: withSteps(l, [...steps, next], false), ...(lost ? { lost } : {}) };
}
export function dropStep(l: Line, at: number): Line {
  const next = stepsOf(l).filter((_, i) => i !== at);
  if (next[0] && next[0].direction.kind !== "absolute") next[0] = { ...next[0], direction: { kind: "absolute", dir: "any-8" } };
  return withSteps(l, next, false);
}
/** Which ways a plain line goes: one more, or one less when it has others. From every way, it's just the one that's
 *  tapped: "only forward" is what people are after, and would take seven taps. */
export const tapWay = (l: Line, d: string): Line => {
  const dirs = dirsOf(l.v.dir), next = dirs.length === 8 ? [d] : dirs.includes(d) ? dirs.filter((x) => x !== d) : [...dirs, d];
  return next.length ? setPart(l, "dir", dirFrom(next)) : l;
};
/** Whether the rules can play it. */
export const pathProblem = (l: Line) => optionsFrom(l).map((x) => compileOption(x).error).find(Boolean);
