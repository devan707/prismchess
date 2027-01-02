import { goesOut, isTrain, ringOf, shapeOf, sizeOf } from "@/game/big";
import { compileOption, straightOnly, type MoveOption } from "@/game/customMovement";
import { often } from "@/game/explain";
import { abilitiesOf, aroundPlaces, AT, fireDirs, isAction, isSteady, POWERS, reaches, type Action, type Power } from "@/game/powers";
import type { MovementSpec, Offset, PieceDef } from "@/game/types";

/** What it can do on a square, in the board's own terms: only move, take as well, or only take. */
export type Reach = "move" | "attack" | "capture";
/** A line of squares it goes along until something is in the way. */
export interface Slide { dr: number; dc: number; n: number; endless: boolean; from: number[] }
/** What has to stand there before it can jump over it: anything, an enemy, a piece of its own, or an
 *  enemy that it takes on the way. */
export type Hurdle = "any" | "foes" | "mine" | "take";

interface Moves {
  options?: MoveOption[];
  /** Ways it can only go now and then. */
  resting?: MoveOption[];
  /** For pieces from before options. */
  movement?: MovementSpec;
  capture?: MovementSpec;
  ranged?: MovementSpec;
}

/** The squares a piece stands on, from the one in the middle, which is the front one on its right. */
export function footprint(def?: PieceDef): number[][] {
  const size = sizeOf(def);
  return [[0, 0], ...(size && size !== "long" ? [[0, -1]] : []), ...(size && size !== "wide" ? [[1, 0]] : []), ...(size === "square" ? [[1, -1]] : [])];
}

/** Every square a piece in the middle of an empty board of this size can reach, as "row,column". Of a big
 *  one, all that it can cover next. */
export function reachOf({ options: ways = [], resting: now = [], movement, capture, ranged }: Moves, size: number, def?: PieceDef) {
  const [options, resting] = isTrain(def) ? [straightOnly(ways), straightOnly(now)] : [ways, now];
  const center = Math.floor(size / 2), body = footprint(def), mine = new Set(body.map(([r, c]) => `${center + r},${center + c}`));
  const map = new Map<string, Reach>();
  const shots = new Set<string>();
  /** Squares it reaches only before it first moves. */
  const conditional = new Set<string>();
  /** Squares it reaches only by a way that rests. */
  const rests = new Set<string>();
  const slides = new Map<string, Slide>();
  /** Squares where a piece has to stand for it to jump. One is drawn on each line, as an example. */
  const hurdles = new Map<string, Hurdle>();
  /** Where it lands behind an enemy that it takes. It takes nothing on that square itself. */
  const landings = new Set<string>();
  const jumps: (() => void)[] = [];
  let error: string | undefined;
  const inside = (r: number, c: number) => r >= 0 && r < size && c >= 0 && c < size;

  const put = (key: string, reach: Reach, first: boolean) => {
    if (mine.has(key)) return;
    const prev = map.get(key);
    map.set(key, !prev || prev === reach ? reach : "attack");
    // A square it can always reach isn't marked as first move only.
    if (!first) conditional.delete(key);
    else if (!prev) conditional.add(key);
  };
  const add = (spec: MovementSpec, reach: Reach, first: boolean) => {
    for (const [r, c] of body) {
      const row = center + r, col = center + c;
      for (const o of spec.leaps ?? []) {
        if (!inside(row + o.dr, col + o.dc)) continue;
        const n = Math.max(Math.abs(o.dr), Math.abs(o.dc)), half = Math.floor(n / 2);
        if (o.over && n > 1) jumps.push(() => jump({ dr: o.dr / n, dc: o.dc / n }, half, [n], reach, first, "any", false));
        else put(`${row + o.dr},${col + o.dc}`, reach, first);
      }
      for (const { dr, dc, max, exact, hop, whose } of spec.slides ?? []) {
        const most = max && max > 0 ? max : Infinity;
        if (hop && hop !== "through") {
          // The piece in its way can stand anywhere on the line. A square between shows that.
          const land = exact ? most : Math.min(most, 3), over = hop === "past" && exact ? 1 : land - 1;
          const lands = [land];
          if (hop === "past" && !exact) for (let n = land + 1; n <= most && inside(row + dr * n, col + dc * n); n++) lands.push(n);
          jumps.push(() => jump({ dr, dc }, over, lands, hop === "take" ? "move" : reach, first, hop === "take" ? "take" : whose ?? "any", true, most === Infinity && hop === "past"));
          continue;
        }
        let n = 0;
        // The line to the one square it lands on shows that the way there has to be clear.
        if (exact) {
          if (!inside(row + dr * most, col + dc * most)) continue;
          put(`${row + dr * most},${col + dc * most}`, reach, first);
          n = most;
        }
        while (n < most && inside(row + dr * (n + 1), col + dc * (n + 1))) {
          n++;
          put(`${row + dr * n},${col + dc * n}`, reach, first);
        }
        const way = `${r},${c},${dr},${dc}`;
        // One step is just a step.
        if (most > 1 && n > (slides.get(way)?.n ?? 0) && !mine.has(`${row + dr},${col + dc}`)) slides.set(way, { dr, dc, n, endless: n < most, from: [r, c] });
      }
    }
  };

  // A big piece never jumps over anything, so this is always from the square in the middle.
  /** Over a piece `over` squares away, onto the squares behind it. Whatever it can do without one is drawn already. */
  const jump = ({ dr, dc }: Offset, over: number, lands: number[], reach: Reach, first: boolean, kind: Hurdle, slid = true, endless = false) => {
    const at = (n: number) => `${center + dr * n},${center + dc * n}`;
    const free = lands.filter((n) => inside(center + dr * n, center + dc * n) && (!map.has(at(n)) || landings.has(at(n))));
    if (!free.length) return;
    hurdles.set(at(over), kind);
    for (const n of free) { put(at(n), reach, first); if (kind === "take") landings.add(at(n)); }
    // It slides up to what it jumps over. Right beside it there's no way to slide.
    const way = `0,0,${dr},${dc}`;
    if (slid && lands[0] > 2 && !slides.has(way)) slides.set(way, { dr, dc, n: free.at(-1)!, endless, from: [0, 0] });
  };

  for (const o of options) {
    // An extra move starts from wherever the first one ended.
    if (o.later) continue;
    const c = compileOption(o);
    if (c.error) error ??= c.error;
    else add(c.spec, o.kind === "move-only" ? "move" : o.kind === "capture-only" ? "capture" : "attack", o.condition !== "none");
  }
  const land = () => jumps.splice(0).forEach((go) => go());
  land();
  if (resting.length) {
    // A square it can go to anyway stays as it is.
    const always = new Map(map);
    for (const o of resting) add(compileOption(o).spec, o.kind === "move-only" ? "move" : o.kind === "capture-only" ? "capture" : "attack", false);
    land();
    for (const key of map.keys()) { const was = always.get(key); if (was) map.set(key, was); else rests.add(key); }
  }
  if (movement) add(movement, capture ? "move" : "attack", false);
  if (movement && capture) add(capture, "capture", false);
  land();
  for (const [r, c] of body) for (const o of ranged?.leaps ?? []) {
    const key = `${center + r + o.dr},${center + c + o.dc}`;
    if (inside(center + r + o.dr, center + c + o.dc) && !mine.has(key)) shots.add(key);
  }

  return { map, shots, slides: [...slides.values()], conditional, rests, hurdles, landings, error };
}

type Drawn = ReturnType<typeof reachOf>;
/** The same picture upside down. Pieces from before 1.2 go one way on the board for both sides, and
 *  White sees that way from the other end. */
export function turnedOver(x: Drawn, size: number): Drawn {
  const key = (k: string) => { const [r, c] = k.split(",").map(Number); return `${size - 1 - r},${c}`; };
  const set = (s: Set<string>) => new Set([...s].map(key));
  const map = <T,>(m: Map<string, T>) => new Map([...m].map(([k, v]) => [key(k), v]));
  return { ...x, map: map(x.map), shots: set(x.shots), conditional: set(x.conditional), rests: set(x.rests), hurdles: map(x.hurdles), landings: set(x.landings), slides: x.slides.map((s) => ({ ...s, dr: -s.dr || 0 })) };
}

/** A line in the key for what it can do besides moving. "shot" is a target that rests, "area" the
 *  squares it works on, and "power" is for one that has no squares to show. */
export interface PowerKey { mark: "shot" | "area" | "power" | "prism"; words: string }
const SAYS: Partial<Record<Action["does"], string>> = { take: "Takes a piece", turn: "Changes a piece's side", return: "Brings a piece back", swap: "Swaps places", blast: "Blows itself up" };

/** What its abilities reach on such a board, seen from its own side: up is ahead. */
export function powersOn(def: PieceDef | undefined, size: number) {
  const center = Math.floor(size / 2);
  /** Always ready, like any other shot, and those that rest. */
  const shots = new Set<string>(), slow = new Set<string>();
  /** How many of its powers work on a square. */
  const area = new Map<string, number>();
  const aura = new Set<string>();
  const keys: PowerKey[] = [];
  /** The squares it stands on. Whatever it does goes from all of them. */
  const body = footprint(def).map(([dr, dc]) => ({ dr, dc })), stood = (o: Offset) => body.some((b) => b.dr === o.dr && b.dc === o.dc);
  const first = { r: 0, c: Math.min(...body.map((b) => b.dc)) }, form = sizeOf(def), shape = form ? shapeOf(form, 0) : 0;
  const all = Array.from({ length: size * size }, (_, i) => ({ dr: Math.floor(i / size) - center, dc: (i % size) - center }));
  const at = (o: Offset) => `${center + o.dr},${center + o.dc}`;
  const ways = (places: number[]) => places.map((k) => ({ dr: -AT[k][0] || 0, dc: -AT[k][1] || 0 }));
  // On the board ahead is the other way: up a row for White.
  const ring = form ? ringOf({ r: -Math.max(...body.map((b) => b.dr)), c: first.c }, shape, 0) : undefined;
  const beside = (places: number[]): Offset[] => (ring ? places.flatMap((k) => ring[k].map(({ r, c }) => ({ dr: -r || 0, dc: c }))) : ways(places));
  const round = beside(AT.map((_, k) => k));
  const paint = (squares: Offset[]) => squares.forEach((o) => area.set(at(o), (area.get(at(o)) ?? 0) + 1));
  const say = (mark: PowerKey["mark"], words: string) => { if (!keys.some((k) => k.words === words)) keys.push({ mark, words }); };

  for (const p of abilitiesOf(def)) {
    const rest = p.times || p.every !== 1 ? `, ${often(p)}` : "";
    // What it does after a move starts from another square, so nothing is drawn round this one.
    const later = p.when === "take" || p.when === "after";
    const when = p.when === "take" ? " when it takes" : "";
    if (p.does === "fire" && p.hits === "ring") {
      if (!later) paint(all.filter((o) => !stood(o) && reaches({ ...p, reach: "near" }, body.map((b) => ({ r: b.dr, c: b.dc })), o.dr, o.dc)));
      say(later ? "power" : "area", `Bursts all around${when}${rest}`);
    } else if (p.does === "fire") {
      if (later || p.dir === "any") { say("power", `Attacks${p.dir === "any" ? " anywhere" : ""}${when}${rest}`); continue; }
      const dirs = ways(fireDirs(p.dir) ?? [...(p.dir !== "diag" ? [0, 1, 2, 3] : []), ...(p.dir !== "orth" ? [4, 5, 6, 7] : [])]);
      const steady = isSteady(p);
      for (const b of body) for (const o of dirs) {
        if (form && !goesOut(first, shape, { r: b.dr, c: b.dc }, o.dr, o.dc)) continue;
        for (let n = p.min ?? 1; n <= Math.min(p.max ?? size, size); n++) {
          const r = center + b.dr + o.dr * n, c = center + b.dc + o.dc * n;
          if (r >= 0 && r < size && c >= 0 && c < size) (steady ? shots : slow).add(`${r},${c}`);
        }
      }
      if (!steady) say("shot", `Shoots${rest || " before it moves"}`);
    } else if (p.does === "boost" && p.whose !== "self") {
      paint(round);
      say("area", p.whose === "both" ? "Helps pieces here" : "Helps your pieces here");
    } else if (p.does === "burst" && p.hits === "blast") {
      paint(round);
      say("area", "Blows up when it's taken");
    } else if (isAction(p)) {
      const { on, short } = POWERS[p.does];
      const squares = later || on === "itself" || on === "way" || (p.reach === "anywhere" && on !== "around" && !p.each) ? []
        : on === "around" ? round : p.each ? beside(aroundPlaces(p.dir) ?? []) : all.filter((o) => !stood(o) && reaches(p, body.map((b) => ({ r: b.dr, c: b.dc })), o.dr, o.dc));
      paint(squares);
      const far = p.reach === "anywhere" && !p.each && !["around", "itself", "way"].includes(on) ? " anywhere" : "";
      say(squares.length ? "area" : "power", `${p.does === "throw" && p.pull ? "Pulls a piece" : (SAYS[p.does] ?? short)}${far}${when}${rest}`);
    }
  }
  if (def?.special === "prism") {
    round.forEach((o) => aura.add(at(o)));
    say("prism", def.turnsOnly === "foes" ? "Changes an enemy's side" : "Changes a piece's side");
  }
  for (const k of shots) slow.delete(k);
  return { shots, slow, area, aura, keys };
}

/** How far its powers go, in squares that a picture has to have room for. */
export const powerRoom = (def: PieceDef | undefined): MovementSpec => ({
  leaps: abilitiesOf(def).flatMap((p: Power) => {
    if (p.does === "fire") return p.max && p.dir !== "any" && !p.when ? [{ dr: p.max, dc: 0 }] : [];
    // One more, so the edge of what it reaches can be seen.
    const far = isAction(p) && p.reach === "near" && !p.each ? (p.max ?? 3) : 0;
    return far && far <= 4 ? [{ dr: far + 1, dc: 0 }] : [];
  }),
});

/** How many squares across a picture has to be for the longest jump or shot in these. With `ends`
 *  there's a square to spare past a short slide, so it doesn't look like one that goes on. */
export function sizeFor(specs: (MovementSpec | undefined)[], least: number, most: number, ends = false) {
  const far = Math.max(0, ...specs.flatMap((s) => s?.leaps ?? []).flatMap((o) => [Math.abs(o.dr), Math.abs(o.dc)]));
  const slide = ends ? Math.max(0, ...specs.flatMap((s) => s?.slides ?? []).map((o) => (o.max && o.max > 1 && o.max < 5 ? o.max + 1 : 0))) : 0;
  return Math.max(least, Math.min(most, 2 * Math.max(far, slide) + 1));
}
