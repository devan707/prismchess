import { compileOption, type MoveOption } from "@/game/customMovement";
import type { MovementSpec } from "@/game/types";

/** What it can do on a square, in the board's own terms: only move, take as well, or only take. */
export type Reach = "move" | "attack" | "capture";
/** A line of squares it goes along until something is in the way. */
export interface Slide { dr: number; dc: number; n: number; endless: boolean }

interface Moves {
  options?: MoveOption[];
  /** Ways it can only go now and then. */
  resting?: MoveOption[];
  /** For pieces from before options. */
  movement?: MovementSpec;
  capture?: MovementSpec;
  ranged?: MovementSpec;
}

/** Every square a piece in the middle of an empty board of this size can reach, as "row,column". */
export function reachOf({ options = [], resting = [], movement, capture, ranged }: Moves, size: number) {
  const center = Math.floor(size / 2);
  const map = new Map<string, Reach>();
  const shots = new Set<string>();
  /** Squares it reaches only before it first moves. */
  const conditional = new Set<string>();
  /** Squares it reaches only by a way that rests. */
  const rests = new Set<string>();
  const slides = new Map<string, Slide>();
  let error: string | undefined;
  const inside = (r: number, c: number) => r >= 0 && r < size && c >= 0 && c < size;

  const put = (key: string, reach: Reach, first: boolean) => {
    const prev = map.get(key);
    map.set(key, !prev || prev === reach ? reach : "attack");
    // A square it can always reach isn't marked as first move only.
    if (!first) conditional.delete(key);
    else if (!prev) conditional.add(key);
  };
  const add = (spec: MovementSpec, reach: Reach, first: boolean) => {
    for (const o of spec.leaps ?? []) if (inside(center + o.dr, center + o.dc)) put(`${center + o.dr},${center + o.dc}`, reach, first);
    for (const { dr, dc, max, exact } of spec.slides ?? []) {
      const most = max && max > 0 ? max : Infinity;
      let n = 0;
      // The line to the one square it lands on shows that the way there has to be clear.
      if (exact) {
        if (!inside(center + dr * most, center + dc * most)) continue;
        put(`${center + dr * most},${center + dc * most}`, reach, first);
        n = most;
      }
      while (n < most && inside(center + dr * (n + 1), center + dc * (n + 1))) {
        n++;
        put(`${center + dr * n},${center + dc * n}`, reach, first);
      }
      const way = `${dr},${dc}`;
      // One step is just a step.
      if (most > 1 && n > (slides.get(way)?.n ?? 0)) slides.set(way, { dr, dc, n, endless: n < most });
    }
  };

  for (const o of options) {
    const c = compileOption(o);
    if (c.error) error ??= c.error;
    else add(c.spec, o.kind === "move-only" ? "move" : o.kind === "capture-only" ? "capture" : "attack", o.condition !== "none");
  }
  if (resting.length) {
    // A square it can go to anyway stays as it is.
    const always = new Map(map);
    for (const o of resting) add(compileOption(o).spec, o.kind === "move-only" ? "move" : o.kind === "capture-only" ? "capture" : "attack", false);
    for (const key of map.keys()) { const was = always.get(key); if (was) map.set(key, was); else rests.add(key); }
  }
  if (movement) add(movement, capture ? "move" : "attack", false);
  if (movement && capture) add(capture, "capture", false);
  for (const o of ranged?.leaps ?? []) if (inside(center + o.dr, center + o.dc)) shots.add(`${center + o.dr},${center + o.dc}`);

  return { map, shots, slides: [...slides.values()], conditional, rests, error };
}

/** How many squares across a picture has to be for the longest jump or shot in these. With `ends`
 *  there's a square to spare past a short slide, so it doesn't look like one that goes on. */
export function sizeFor(specs: (MovementSpec | undefined)[], least: number, most: number, ends = false) {
  const far = Math.max(0, ...specs.flatMap((s) => s?.leaps ?? []).flatMap((o) => [Math.abs(o.dr), Math.abs(o.dc)]));
  const slide = ends ? Math.max(0, ...specs.flatMap((s) => s?.slides ?? []).map((o) => (o.max && o.max > 1 && o.max < 5 ? o.max + 1 : 0))) : 0;
  return Math.max(least, Math.min(most, 2 * Math.max(far, slide) + 1));
}
