/**
 * What the Wizard can say about a piece beside its sentences: a way to move that's made of steps, how
 * its attacks look and sound, and what the piece itself looks like.
 */
import { CAPTURE_CHOICES, CAPTURE_SOUNDS, EXIT_CHOICES, FX, MOVE_SOUNDS, SHOT_CHOICES } from "@/fx/catalog";
import type { PieceFx } from "@/fx/types";
import type { MoveStep, StepDirAbs, StepDirRel } from "./customMovement";
import { MAX_RANGE } from "./powers";
import { isResting, restWord, type Line } from "./sentences";

// ── A way made of steps ────────────────────────────────────────────────────

const FIRST: Record<string, StepDirAbs> = {
  all: "any-8", orth: "any-orth", diag: "any-diag", fwd: "N", back: "S", E: "E", W: "W", NE: "NE", NW: "NW", SE: "SE", SW: "SW",
};
const NEXT: Record<string, StepDirRel> = { on: "same", turn: "any-perp", half: "any-half" };
const MAX_STEPS = 6;

export const PATH_WORDS = `path (a way to move made of 2 to ${MAX_STEPS} steps in one move, when no "own" line can say it). It lands where the last step ends. Example, 3 squares diagonally and then 1 on the other diagonal: {"k":"path","v":{"does":"both","when":"any"},"steps":[{"dir":"diag","far":3},{"dir":"turn","far":1}]}
  does, when: as in own
  steps, dir of the first: "all" any way; "orth" straight; "diag" diagonally; "fwd" forward; "back" back; "E" to the right; "W" to the left; "NE", "NW" diagonally forward; "SE", "SW" diagonally back
  between, a word of v: "jump" over whatever stands on the way, as usual; "block" every square on the way has to be free, such as a horse in Chinese chess
  again, a word of v: "yes" the same jump again and again in one line. Only with "jump"
  steps, dir of the others: any of those, or "on" the same way again, or "turn" a quarter turn either way, or "half" half a turn either way, so straight becomes diagonal
  steps may individually set "between":"block" or "jump", "stop":true (may stop at this step), "take":true (may capture here and continue).
  steps, far: 1 to ${MAX_RANGE}. The last step can also be "any" any distance, or "1-4" up to 4. One square diagonally and then on in a straight line is [{"dir":"diag","far":1},{"dir":"half","far":"any"}] with "between" "block"`;

/** The steps he sends, or null when they're no steps at all. */
export function pathLine(v: Record<string, unknown> | undefined, steps: unknown): Line | null {
  if (!Array.isArray(steps) || !steps.length || steps.length > MAX_STEPS) return null;
  const out: MoveStep[] = [], jumps = v?.between !== "block" || steps.length < 2;
  for (const [i, x] of steps.entries()) {
    const s = x as { dir?: unknown; far?: unknown; direction?: MoveStep["direction"]; distance?: unknown; between?: unknown; stop?: unknown; take?: unknown } | null;
    const said = String(s?.far ?? s?.distance), last = i === steps.length - 1, any = last && said === "any", to = last && said.match(/^1-(\d+)$/)?.[1];
    const far = Math.round(Number(to || said)), dir = String(s?.dir ?? "");
    const direction: MoveStep["direction"] | null =
      Object.hasOwn(FIRST, dir) ? { kind: "absolute", dir: FIRST[dir] }
      : i > 0 && Object.hasOwn(NEXT, dir) ? { kind: "relative", rel: NEXT[dir] }
      : null;
    if (!direction || !(any || (far >= 1 && far <= MAX_RANGE))) return null;
    out.push({ direction, distance: any ? "unlimited" : far, ...(to && far > 1 ? { each: true as const } : {}), jumps: s?.between === "block" ? false : s?.between === "jump" ? true : jumps, captures: true, ...(s?.stop === true ? { stop: true as const } : {}), ...(s?.take === true ? { take: true as const } : {}) });
  }
  const does = ["both", "move", "take"].includes(String(v?.does)) ? String(v!.does) : "both";
  const when = String(v?.when);
  return { k: "path", v: { does, when: when === "first" ? when : isResting({ k: "path", v: { when } }) ? restWord(when) : "any", ...(v?.again === "yes" && jumps && out.length > 1 && out.every((s) => !s.each && s.distance !== "unlimited") ? { again: "yes" } : {}) }, steps: out };
}

/** The other way around, so he can change it. Null when it holds something he has no word for. */
export function stepsSaid(steps: MoveStep[]): { dir: string; far: number | string; between?: string; stop?: boolean; take?: boolean }[] | null {
  const word = (from: Record<string, string>, x: string) => Object.keys(from).find((k) => from[k] === x);
  if (steps.some((s) => s.hop) || (steps.length < 2 && (!steps[0]?.jumps || steps[0].over || steps[0].each || steps[0].distance === "unlimited"))) return null;
  const out = steps.map((s) => {
    const dir = s.direction.kind === "absolute" ? word(FIRST, s.direction.dir) : word(NEXT, s.direction.rel);
    return dir ? { dir, far: s.distance === "unlimited" ? "any" : s.each ? `1-${s.distance}` : s.distance, between: s.jumps ? "jump" : "block", ...(s.stop?{stop:true}:{}), ...(s.take?{take:true}:{}) } : null;
  });
  return out.every(Boolean) ? (out as { dir: string; far: number | string; between?: string; stop?: boolean; take?: boolean }[]) : null;
}

// ── How it looks and sounds when it does something ─────────────────────────

const named = (all: [string, string][]) => all.map(([id, name]) => `"${id}" ${name}`).join("; ");
const FX_PARTS: Record<keyof PieceFx, [string, [string, string][]]> = {
  shot: ["when it hits from where it stands", SHOT_CHOICES.map((id) => [id, FX[id].name])],
  capture: ["when it takes a piece by moving onto it", CAPTURE_CHOICES.map((id) => [id, FX[id].name])],
  exit: ["what becomes of the pieces it takes", EXIT_CHOICES.map((e) => [e.id, e.name])],
  move: ["heard when it moves", Object.entries(MOVE_SOUNDS).map(([id, s]) => [id, s.name])],
  captureSound: ["heard when it takes a piece", Object.entries(CAPTURE_SOUNDS).map(([id, s]) => [id, s.name])],
};
export const FX_WORDS = Object.entries(FX_PARTS).map(([part, [what, all]]) => `  ${part}, ${what}: ${named(all)}`).join("\n");

/** Only the parts he set to something we have. */
export function fxFrom(raw: unknown): PieceFx | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const got = Object.entries(FX_PARTS).flatMap(([part, [, all]]) => {
    const v = (raw as Record<string, unknown>)[part];
    return typeof v === "string" && all.some(([id]) => id === v) ? [[part, v]] : [];
  });
  return got.length ? (Object.fromEntries(got) as PieceFx) : undefined;
}

// ── What it looks like ─────────────────────────────────────────────────────

const RULES = /\b(enem\w*|closer|towards?|squares?|spaces?|turns?|moves?|jumps?|captures?|takes?|shoots?|attack\w*|animation|far end)\b/i;
const PICTURE = [
  /^\s*(?:please\s+)?(?:can you\s+)?(?:draw|paint|sketch)\s+(?:me\s+)?(?:it\b\s*(?:as\b)?|a picture of|this\b)?\s*/i,
  /^\s*(?:please\s+)?(?:can you\s+)?(?:make|let|have)\s+(?:it|the piece|him|her|this)\s+look\s+(?:more\s+)?(?:like\s+)?(?:just\s+)?/i,
  /^\s*(?:please\s+)?(?:can you\s+)?(?:change|give it|make|set|fix)\s+(?:(?:a|an|the|its|my|new|another|different|piece|piece's|chess)\s+)*(?:look|looks|icon|picture|image|design|appearance|skin)\b(?:\s+of\s+(?:the|my|this)\s+(?:chess\s+)?piece)?\s*(?:(?:to|into|o|as|like)\b\s*)?(?:(?:just|be|a straight up|straight up)\b\s*)*/i,
  /^\s*(?:it|this|the piece) should look (?:more )?(?:like )?/i,
];
/** "Make it look like a snowball" is about its picture and not about what it does. What it should look
 *  like, "" when they don't say, or null when it's about something else. */
export function pictureWish(text: string): string | null {
  if (RULES.test(text)) return null;
  for (const r of PICTURE) if (r.test(text)) return text.replace(r, "").replace(/[.!\s]+$/, "").trim();
  return null;
}
