// Compiler that turns a player-defined sequence of movement "steps" into the
// engine's existing MovementSpec (leaps + slides). Keeps custom pieces
// runtime-cheap: no extra special branch, no path-tracking — once compiled they
// behave exactly like a built-in leaper or slider.

import type { Hop, Leap, MovementSpec, Offset, SlideDir } from "./types";

// ---------- public types ----------

export type StepDirAbs =
  | "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW"
  | "any-orth"     // N,E,S,W
  | "any-diag"     // NE,SE,SW,NW
  | "any-8";       // all eight

export type StepDirRel =
  | "same"         // continue previous direction
  | "perp-cw"      // 90° clockwise from previous
  | "perp-ccw"     // 90° counter-clockwise
  | "any-perp"     // perp-cw OR perp-ccw
  | "half-cw"      // half as far round: straight becomes diagonal
  | "half-ccw"
  | "any-half";

export interface MoveStep {
  /** Opt-in landing rules for intermediate steps; absent keeps the legacy path. */
  stop?: true;
  take?: true;
  /** First step must be absolute. Subsequent steps may be absolute or relative. */
  direction:
    | { kind: "absolute"; dir: StepDirAbs }
    | { kind: "relative"; rel: StepDirRel };
  distance: number | "unlimited";
  /** Goes over whatever is in between. Without it, a path of several steps needs every square on its
   *  way to be free. */
  jumps: boolean;
  /** Goes the whole distance or not at all, and only when nothing is in the way.
   *  Counts on a single step of 2 or more squares that doesn't jump. Without it,
   *  such a step can stop sooner. */
  exact?: boolean;
  /** Jumps only when there's a piece to jump over. Counts on a single jump of 2 or more squares. */
  over?: boolean;
  /** Goes only over the first piece in its way, see `Hop`. Counts on a single step that doesn't jump. */
  hop?: Hop;
  /** A jump, or the last of several steps, that can also stop on any square before its last one.
   *  "unlimited" is as far as the board goes. */
  each?: true;
  whose?: "mine" | "foes";
  /** Whether this step can capture an enemy on the landing square.
   *  For multi-step chains, only the final step's flag is used. */
  captures: boolean;
}

export type RangedTiming = "before" | "after" | "replace";

/** A single direction+range band of a ranged attack. */
export interface RangedAttackOption {
  /** Absolute direction family. */
  direction: StepDirAbs;
  /** Inclusive square-range, 1..10. */
  minDistance: number;
  maxDistance: number;
}

export interface RangedAttack {
  enabled: boolean;
  timing: RangedTiming;
  /** One or more direction+range bands. The union of all bands defines
   *  the set of squares the piece can fire at. */
  options: RangedAttackOption[];
}

export const RANGED_MAX_DISTANCE = 10;
export const MAX_RANGED_OPTIONS = 4;

export interface CompiledMovement {
  moveSpec: MovementSpec;
  /** Set only when captures differ from movement (e.g. last step has captures=false). */
  captureSpec?: MovementSpec;
  error?: string;
}

// ---------- Move Options (v2: multiple alternative moves per piece) ----------

export type MoveOptionKind = "move-or-capture" | "move-only" | "capture-only";
export type MoveCondition = "none" | "from-starting-square";

export interface MoveOption {
  /** Stable authoring identity, shared by direction variants of one move. */
  id?: string;
  /** One movement chain (1..4 steps) — same shape as before. */
  steps: MoveStep[];
  /** Whether this option moves only, captures only, or either. Replaces
   *  the per-step `captures` flag for option-based pieces. */
  kind: MoveOptionKind;
  /** When this option is available. */
  condition: MoveCondition;
  /** The same jump again and again in one line, as long as it lands on empty squares. */
  again?: true;
  /** Only as an extra move, for a "go again" that names it in `use`. It's never how a turn starts. */
  later?: true;
}

export interface CompiledOption {
  /** Compiled MovementSpec (leap endpoints or slides). */
  spec: MovementSpec;
  kind: MoveOptionKind;
  condition: MoveCondition;
  error?: string;
}

/** Compile a single MoveOption to a MovementSpec. Ignores per-step capture
 *  flags — the option-level `kind` controls capture behavior at runtime. */
export const MAX_PATH_BRANCHES=8192;
/** Bound newly authored segment branches before enumerating them. Legacy paths retain their meanings. */
export function pathBranches(steps:MoveStep[]):number {
 return steps.reduce((n,s,i)=>n*(s.direction.kind==='absolute'?(s.direction.dir==='any-8'?8:s.direction.dir.startsWith('any-')?4:1):s.direction.rel.startsWith('any-')?2:1)*((s.each||s.distance==='unlimited')?(s.distance==='unlimited'?15:s.distance):1),1);
}
export function compileOption(opt: MoveOption): CompiledOption {
  if(opt.steps.some((s,i)=>s.stop||s.take||i<opt.steps.length-1&&s.each)&&pathBranches(opt.steps)>MAX_PATH_BRANCHES)return {spec:{},kind:opt.kind,condition:opt.condition,error:'This path branches too widely. Narrow its directions or distances.'};
  if(opt.steps.length>1&&opt.steps.some(s=>s.hop||s.over))return {spec:{},kind:opt.kind,condition:opt.condition,error:"Hops that need a piece to jump over are single-step moves. Add another move instead."};
  const stepsAsCapturing = opt.steps.map((s) => ({ ...s, captures: true }));
  const c = compileMovement(stepsAsCapturing);
  if (c.error) return { spec: {}, kind: opt.kind, condition: opt.condition, error: c.error };
  const spec: MovementSpec = opt.again ? { slides: [...(c.moveSpec.slides ?? []), ...(c.moveSpec.leaps ?? []).map(({ dr, dc }) => ({ dr, dc }))] } : c.moveSpec;
  return { spec, kind: opt.kind, condition: opt.condition };
}


// ---------- direction helpers ----------

const DIR_OFFSETS: Record<Exclude<StepDirAbs, "any-orth" | "any-diag" | "any-8">, Offset> = {
  N:  { dr: -1, dc:  0 },
  NE: { dr: -1, dc:  1 },
  E:  { dr:  0, dc:  1 },
  SE: { dr:  1, dc:  1 },
  S:  { dr:  1, dc:  0 },
  SW: { dr:  1, dc: -1 },
  W:  { dr:  0, dc: -1 },
  NW: { dr: -1, dc: -1 },
};

const ORTH: Offset[] = [DIR_OFFSETS.N, DIR_OFFSETS.E, DIR_OFFSETS.S, DIR_OFFSETS.W];
const DIAG: Offset[] = [DIR_OFFSETS.NE, DIR_OFFSETS.SE, DIR_OFFSETS.SW, DIR_OFFSETS.NW];
const ALL8: Offset[] = [...ORTH, ...DIAG];

function absDirOffsets(d: StepDirAbs): Offset[] {
  if (d === "any-orth") return ORTH;
  if (d === "any-diag") return DIAG;
  if (d === "any-8") return ALL8;
  return [DIR_OFFSETS[d]];
}

function rotate(o: Offset, quarter: 1 | -1): Offset {
  // 90° rotation in screen coords: (dr,dc) -> (dc, -dr) for CW
  return quarter === 1 ? { dr: o.dc, dc: -o.dr } : { dr: -o.dc, dc: o.dr };
}

const ROUND = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const halfTurn = (prev: Offset, by: 1 | -1): Offset =>
  DIR_OFFSETS[ROUND[(ROUND.findIndex((d) => DIR_OFFSETS[d].dr === prev.dr && DIR_OFFSETS[d].dc === prev.dc) + by + 8) % 8]];
function relDirOffsets(prev: Offset, rel: StepDirRel): Offset[] {
  switch (rel) {
    case "same":      return [prev];
    case "perp-cw":   return [rotate(prev, 1)];
    case "perp-ccw":  return [rotate(prev, -1)];
    case "any-perp":  return [rotate(prev, 1), rotate(prev, -1)];
    case "half-cw":   return [halfTurn(prev, 1)];
    case "half-ccw":  return [halfTurn(prev, -1)];
    case "any-half":  return [halfTurn(prev, 1), halfTurn(prev, -1)];
  }
}

/** Of these ways, the ones that go straight on every step: a train goes no other way. */
export const straightOnly = (options: MoveOption[]): MoveOption[] => options.flatMap((o) => {
  const [s, ...more] = o.steps;
  if (s?.direction.kind !== "absolute" || (more.length > 0 && o.steps.some((x, i) => x.jumps || (i > 0 && (x.direction.kind !== "relative" || x.direction.rel.includes("half")))))) return [];
  const { dir } = s.direction;
  return ["N", "E", "S", "W", "any-orth"].includes(dir) ? [o] : dir === "any-8" ? [{ ...o, steps: [{ ...s, direction: { kind: "absolute" as const, dir: "any-orth" as const } }, ...more] }] : [];
});

/** No board has a longer side than this and one more. */
const LONGEST = 15;
function offsetKey(o: Offset) { return `${o.dr},${o.dc}`; }

// ---------- compiler ----------

/**
 * Compile a chain of MoveSteps into a MovementSpec.
 * - One step, no jump, unlimited or 2+      -> slide direction(s), `exact` when it
 *   must go the whole distance, `hop` when it goes over a piece
 * - Otherwise                                -> precomputed leap endpoints, with the squares on
 *   the way that have to be free
 */
export function compileMovement(steps: MoveStep[]): CompiledMovement {
  if (!steps.length) return { moveSpec: {}, error: "Add at least one movement step." };

  // First step must be absolute.
  if (steps[0].direction.kind !== "absolute") {
    return { moveSpec: {}, error: "The first step must be an absolute direction." };
  }

  // The capture-on-landing rule comes from the LAST step (which determines
  // the endpoint). For single-step pieces that's the only step.
  const lastCaptures = steps[steps.length - 1].captures;

  // --- single-step shortcut: slide or leap ---
  if (steps.length === 1) {
    const s = steps[0];
    if (s.direction.kind !== "absolute") {
      return { moveSpec: {}, error: "The first step must be an absolute direction." };
    }
    const dirs = absDirOffsets(s.direction.dir);
    let moveSpec: MovementSpec;
    if (s.hop && !s.jumps) {
      const far = typeof s.distance === "number" ? { max: s.hop === "run" || s.hop === "through" ? s.distance : Math.max(2, s.distance), ...(s.exact ? { exact: true } : {}) } : {};
      moveSpec = { slides: dirs.map((d) => ({ dr: d.dr, dc: d.dc, ...far, hop: s.hop, ...(s.whose && (s.hop === "behind" || s.hop === "past") ? { whose: s.whose } : {}) })) };
    } else if (s.distance === "unlimited" && !s.jumps) {
      const slides: SlideDir[] = dirs.map((d) => ({ dr: d.dr, dc: d.dc }));
      moveSpec = { slides };
    } else if (typeof s.distance === "number" && s.distance > 1 && !s.jumps) {
      const slides: SlideDir[] = dirs.map((d) => ({ dr: d.dr, dc: d.dc, max: s.distance as number, ...(s.exact ? { exact: true } : {}) }));
      moveSpec = { slides };
    } else if (s.each && s.jumps) {
      const far = s.distance === "unlimited" ? LONGEST : s.distance;
      moveSpec = { leaps: dirs.flatMap((d) => Array.from({ length: far }, (_, i) => ({ dr: d.dr * (i + 1), dc: d.dc * (i + 1) }))) };
    } else {
      const dist = s.distance === "unlimited" ? 1 : s.distance;
      const over = s.over && dist > 1 ? { over: true as const } : {};
      const leaps: Leap[] = dirs.map((d) => ({ dr: d.dr * dist, dc: d.dc * dist, ...over }));
      moveSpec = { leaps: dedupeOffsets(leaps) };
    }
    return lastCaptures ? { moveSpec } : { moveSpec, captureSpec: {} };
  }

  // --- multi-step: enumerate endpoints, each with what has to be free on the way there ---
  if (steps.slice(0, -1).some((s) => s.distance === "unlimited"))
    return { moveSpec: {}, error: "Only the last step can go any distance." };

  const endpoints = new Map<string, Leap>();

  function walk(stepIdx: number, at: Offset, prev: Offset | null, via: Offset[]) {
    if (stepIdx === steps.length) {
      if (at.dr === 0 && at.dc === 0) return; // ignore zero-net moves
      // The last square is where it lands, so only the ones before it have to be free. It has left its own.
      const free = dedupeOffsets(via).filter((o) => offsetKey(o) !== offsetKey(at));
      const key = [at, ...free].map(offsetKey).join(";");
      endpoints.set(key, { ...at, ...(free.length ? { via: free } : {}) });
      return;
    }
    const step = steps[stepIdx];
    const dirs = step.direction.kind === "absolute" ? absDirOffsets(step.direction.dir) : prev ? relDirOffsets(prev, step.direction.rel) : [];
    const far = step.distance === "unlimited" ? LONGEST : step.distance;
    // The last one may also stop on any square before its end.
    for (const d of dirs) for (let n = stepIdx === steps.length - 1 && (step.each || step.distance === "unlimited") ? 1 : far; n <= far; n++) {
      const passed = step.jumps ? [] : Array.from({ length: n }, (_, i) => ({ dr: at.dr + d.dr * (i + 1), dc: at.dc + d.dc * (i + 1) }));
      walk(stepIdx + 1, { dr: at.dr + d.dr * n, dc: at.dc + d.dc * n }, d, [...via, ...passed]);
    }
  }

  walk(0, { dr: 0, dc: 0 }, null, []);
  if (endpoints.size === 0) {
    return { moveSpec: {}, error: "Movement produced no reachable squares." };
  }
  const all = [...endpoints.values()];
  // One that gets there over anything needs no other way there.
  const moveSpec: MovementSpec = { leaps: all.filter((l) => !l.via || !all.some((x) => !x.via && offsetKey(x) === offsetKey(l))) };
  return lastCaptures ? { moveSpec } : { moveSpec, captureSpec: {} };
}

/** Compile the user's ranged attack picker into a MovementSpec of leap offsets.
 *  Unions the leap endpoints produced by every direction+range band. */
export function compileRangedAttack(r: RangedAttack): { spec: MovementSpec; error?: string } {
  if (!r.enabled) return { spec: {} };
  const opts = r.options ?? [];
  if (opts.length === 0) return { spec: {}, error: "Add at least one ranged attack option." };
  const leaps: Offset[] = [];
  for (const opt of opts) {
    const min = Math.max(1, Math.min(RANGED_MAX_DISTANCE, Math.floor(opt.minDistance)));
    const max = Math.max(min, Math.min(RANGED_MAX_DISTANCE, Math.floor(opt.maxDistance)));
    for (const d of absDirOffsets(opt.direction)) {
      for (let k = min; k <= max; k++) {
        leaps.push({ dr: d.dr * k, dc: d.dc * k });
      }
    }
  }
  const deduped = dedupeOffsets(leaps);
  if (deduped.length === 0) return { spec: {}, error: "Ranged attack has no targets." };
  return { spec: { leaps: deduped } };
}

function dedupeOffsets<T extends Offset>(list: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const o of list) {
    if (o.dr === 0 && o.dc === 0) continue;
    const k = offsetKey(o);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(o);
  }
  return out;
}

// ---------- helpers for UI ----------

export const ABSOLUTE_DIR_OPTIONS: { value: StepDirAbs; label: string }[] = [
  { value: "any-orth", label: "Straight, any way" },
  { value: "any-diag", label: "Diagonal, any way" },
  { value: "any-8",    label: "All 8 directions" },
  { value: "N",  label: "Forward" },
  { value: "NE", label: "Forward right" },
  { value: "E",  label: "Right" },
  { value: "SE", label: "Back right" },
  { value: "S",  label: "Back" },
  { value: "SW", label: "Back left" },
  { value: "W",  label: "Left" },
  { value: "NW", label: "Forward left" },
];

export const RELATIVE_DIR_OPTIONS: { value: StepDirRel; label: string }[] = [
  { value: "same",     label: "Keep going" },
  { value: "perp-cw",  label: "Turn right" },
  { value: "perp-ccw", label: "Turn left" },
  { value: "any-perp", label: "Turn right or left" },
  { value: "half-cw",  label: "Half a turn right" },
  { value: "half-ccw", label: "Half a turn left" },
  { value: "any-half", label: "Half a turn, either way" },
];

export const RANGED_TIMING_OPTIONS: { value: RangedTiming; label: string; hint: string }[] = [
  { value: "replace", label: "Instead of moving", hint: "It stays where it is and shoots." },
  { value: "before",  label: "Before it moves",  hint: "It shoots, then can move in the same turn." },
  { value: "after",   label: "After it moves",   hint: "It moves, then shoots from the new square." },
];

export function defaultStep(): MoveStep {
  return {
    direction: { kind: "absolute", dir: "any-8" },
    distance: 1,
    jumps: false,
    captures: true,
  };
}

export function defaultOption(kind: MoveOptionKind = "move-or-capture"): MoveOption {
  return { steps: [defaultStep()], kind, condition: "none" };
}

export const OPTION_KIND_OPTIONS: { value: MoveOptionKind; label: string; hint: string }[] = [
  { value: "move-or-capture", label: "Move or capture", hint: "Like most pieces." },
  { value: "move-only",       label: "Move only",       hint: "Like a pawn going forward." },
  { value: "capture-only",    label: "Capture only",    hint: "Like a pawn's diagonal." },
];

export const CONDITION_OPTIONS: { value: MoveCondition; label: string }[] = [
  { value: "none",                 label: "Any time" },
  { value: "from-starting-square", label: "Only its first move" },
];

export function defaultRangedAttackOption(): RangedAttackOption {
  return { direction: "any-diag", minDistance: 2, maxDistance: 3 };
}

export function defaultRangedAttack(): RangedAttack {
  return {
    enabled: false,
    timing: "replace",
    options: [defaultRangedAttackOption()],
  };
}

