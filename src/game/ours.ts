/**
 * Our own pieces in the sentences of the piece maker, to start a new piece from. They play as the real ones
 * do: tests/our-pieces.test.ts compares them on random boards.
 */
import type { MoveStep, StepDirRel } from "./customMovement";
import { PIECE_LIBRARY } from "./pieces";
import { FAR_END, line, START_WAYS, type Line } from "./sentences";

/** Three steps of one square each, round corners. Only the last one can take. */
const threeSteps = (second: StepDirRel, third: StepDirRel): Line => {
  const step = (direction: MoveStep["direction"]): MoveStep => ({ direction, distance: 1, jumps: false, captures: true });
  return { k: "path", v: { does: "both", when: "any" }, steps: [step({ kind: "absolute", dir: "any-8" }), step({ kind: "relative", rel: second }), step({ kind: "relative", rel: third })] };
};
const TWINS = () => line("team", { then: "mirror", life: "one" });
const PRISM_PROOF = () => line("guard", { gain: "prism" });

export const OUR_LINES: Record<string, () => Line[]> = {
  A: () => [line("own"), line("own", { does: "move", far: "x2", dir: "orth", jump: "yes" }), line("attack", { dir: "diag", far: "2-3" })],
  D: () => [line("own", { does: "take" }), line("magic", { does: "port", far: "anywhere", often: "1" }), line("attack", { dir: "all", far: "2-2", over: "no" })],
  H: () => [line("own"), line("again", { when: "after", next: "any", often: "1" })],
  J: () => [line("own", { far: "5", dir: "fwd", jump: "run" }), line("own", { dir: "side" }), line("guard"), PRISM_PROOF(), line("body", { size: "wide" })],
  M: () => [line("own", { dir: "diag" }), line("place", { from: "any", at: "fell", what: "", far: "next", often: "1" }), PRISM_PROOF()],
  S: () => [...START_WAYS.P, line("change"), FAR_END()],
  Z: () => ([["same", "any-half"], ["same", "any-perp"], ["any-half", "same"], ["any-half", "any-half"], ["any-half", "any-perp"], ["any-perp", "same"], ["any-perp", "any-half"], ["perp-cw", "perp-ccw"], ["perp-ccw", "perp-cw"]] as [StepDirRel, StepDirRel][]).map(([a, b]) => threeSteps(a, b)),
  W: () => [line("own", { far: "any", dir: "diag" }), { k: "path", v: { does: "both", when: "any", again: "yes" }, steps: [{ direction: { kind: "absolute", dir: "any-orth" }, distance: 1, jumps: true, captures: true }, { direction: { kind: "relative", rel: "same" }, distance: 1, jumps: true, captures: true }] }, PRISM_PROOF()],
  E: () => [line("own", { far: "L" }), TWINS()],
  V: () => [line("own", { far: "any", dir: "orth" }), TWINS()],
};

/** The one of ours that a wish wants something like: "like your Archer", "a copy of the Juggernaut". A wizard or a
 *  dragon by itself is only what a piece is called. */
export function oursIn(text: string): string | undefined {
  const names = Object.keys(OUR_LINES).map((id) => [id, PIECE_LIBRARY[id].name.toLowerCase()] as const);
  const said = text.toLowerCase().replace(/[’]/g, "'");
  return names.find(([, name]) => new RegExp(`\\b(?:like|similar to|same as|based on|copy of|version of|our|your)(?: (?:an?|the|your|our|that|prism chess'?s?))? ${name.replace(/ (?:pawn)$/, "(?: pawn)?")}s?\\b`).test(said))?.[0];
}
