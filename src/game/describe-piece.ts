/** Says in words how a piece moves, worked out from its rules, for the few pieces that
 *  `pieceLines` in explain.ts has no exact words for. */
import { compileOption, straightOnly } from "./customMovement";
import { isTrain } from "./big";
import { facingInWords, giftsInWords } from "./explain";
import type { Hop, Leap, MovementSpec, Offset, PieceDef } from "./types";

const STRAIGHT = ["1,0", "0,1", "-1,0", "0,-1"];
const DIAGONAL = ["1,1", "1,-1", "-1,1", "-1,-1"];
const key = (o: Offset) => `${o.dr},${o.dc}`;

function list(items: string[]): string {
  return items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** What it does about pieces in its way: see `Hop`. */
const HOPS: Record<Hop, string> = {
  behind: "only over the first piece in its way, to the square right behind it",
  past: "only over the first piece in its way, to any square behind it",
  take: "only over an enemy, which it takes, to the square right behind it",
  run: "taking every enemy in its way",
  through: "past its own side, until an enemy is in its way",
};

/** `dr` counts squares ahead and `dc` squares to the right. */
function way(o: Offset, faces: boolean): string {
  const [ahead, back] = faces ? ["ahead", "back"] : ["up the board", "down the board"];
  const parts = [];
  if (o.dr) parts.push(`${Math.abs(o.dr)} ${o.dr > 0 ? ahead : back}`);
  if (o.dc) parts.push(`${Math.abs(o.dc)} ${o.dc > 0 ? "right" : "left"}`);
  return parts.join(" and ");
}

function describeSpec(spec: MovementSpec, faces: boolean): string {
  const said: string[] = [];
  // In the builder, up is -1. For older pieces it means down the board for both sides.
  const turn = <T extends Offset>(o: T): T => (faces ? { ...o, dr: -o.dr || 0 } : o);
  const slides = (spec.slides ?? []).map(turn);
  const kinds = new Map(slides.map((s) => [`${s.max ?? 0}${s.exact ? "!" : ""}${s.hop ?? ""}`, s]));
  for (const { max = 0, exact, hop } of kinds.values()) {
    const at = new Set(slides.filter((s) => (s.max ?? 0) === max && !s.exact === !exact && s.hop === hop).map(key));
    const all = (keys: string[]) => keys.every((k) => at.has(k));
    const ways: string[] = [];
    if (all(STRAIGHT)) {
      ways.push("in a straight line");
      STRAIGHT.forEach((k) => at.delete(k));
    }
    if (all(DIAGONAL)) {
      ways.push("diagonally");
      DIAGONAL.forEach((k) => at.delete(k));
    }
    for (const k of at) {
      const [dr, dc] = k.split(",").map(Number);
      const unit = Math.max(Math.abs(dr), Math.abs(dc)) === 1;
      ways.push(unit ? way({ dr, dc }, faces).replace(/\d+ /g, "") : `in repeated jumps of ${way({ dr, dc }, faces)}`);
    }
    said.push(
      `slides ${max ? `${exact ? "exactly" : "up to"} ${max} squares` : "any distance"} ${list(ways)}, ${hop ? HOPS[hop] : spec.slidersJump ? "jumping over pieces" : exact ? "only if nothing is in between" : "stopping at the first piece"}`,
    );
  }
  const hops = (spec.leaps ?? []).filter((o) => o.over).map(turn);
  const leaps = new Map((spec.leaps ?? []).filter((o) => !o.over).map(turn).map((o): [string, Leap] => [key(o), o]));
  const singles: string[] = [];
  const wholes: string[] = [];
  while (leaps.size) {
    const o = leaps.values().next().value as Offset;
    const [a, b] = [Math.abs(o.dr), Math.abs(o.dc)];
    const family = new Set<string>();
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      for (const s of [1, -1]) for (const t of [1, -1]) family.add(`${x * s || 0},${y * t || 0}`);
    if ([...family].every((k) => leaps.has(k))) {
      const far = Math.max(a, b),
        near = Math.min(a, b);
      wholes.push(
        far === 1 && near === 0
          ? "one square straight"
          : far === 1
            ? "one square diagonally"
            : near === 0
              ? `exactly ${far} squares straight`
              : near === far
                ? `exactly ${far} squares diagonally`
                : `${far} squares one way and ${near} to the side, in any direction`,
      );
      family.forEach((k) => leaps.delete(k));
    } else {
      singles.push(way(o, faces));
      leaps.delete(key(o));
    }
  }
  if (hops.length) said.push(`hops ${hops.map((o) => way(o, faces)).join("; ")}, only when there's a piece in between to hop over`);
  if (wholes.length) said.push(`goes ${list(wholes)}, jumping over anything between`);
  if (singles.length)
    said.push(
      `goes ${singles.length > 12 ? `${singles.slice(0, 12).join("; ")}; and ${singles.length - 12} more squares` : singles.join("; ")}, jumping over anything between`,
    );
  return said.join("; ");
}

export function describePiece(def: PieceDef): string {
  // Pieces with hand-written powers, and the ordinary ones, have a description that we wrote.
  if (def.special || !def.id.startsWith("u:")) return def.description ?? "";
  const faces = !!def.facesForward;
  const said: string[] = [];
  if (def.immobile) said.push("Never moves.");
  else if (def.options?.length) {
    for (const o of isTrain(def) ? straightOnly(def.options) : def.options) {
      const c = compileOption(o);
      const how = c.error ? "" : describeSpec(c.spec, faces);
      if (!how) continue;
      const what =
        o.kind === "move-only"
          ? "To move only"
          : o.kind === "capture-only"
            ? "To capture only"
            : "To move or capture";
      said.push(
        `${what}${o.condition === "from-starting-square" ? ", from its starting square" : ""}${o.later ? ", only as an extra move right after another one" : ""}: ${how}.`,
      );
    }
  } else {
    const move = describeSpec(def.movement ?? {}, faces);
    const capture = def.capture ? describeSpec(def.capture, faces) : null;
    if (capture === null) said.push(move && `To move or capture: ${move}.`);
    else said.push(move && `To move only: ${move}.`, capture && `To capture only: ${capture}.`);
  }
  said.push(...facingInWords(def));
  if (def.rangedCapture)
    said.push(
      `It can also capture without moving, on squares it shoots at: ${describeSpec(def.rangedCapture.spec, faces)}.`,
    );
  said.push(...giftsInWords(def));
  if (def.royal) said.push("It's royal: losing it loses the game.");
  return said.filter(Boolean).join(" ");
}
