import { plainLine, type Line } from "@/game/sentences";
import type { Spell } from "@/game/wish";

/** What came of an idea they typed under "Ask for something new". */
export type NewAnswer =
  /** The game can do it, all of it or a part. `missing` is the rest, and we have that as a request. */
  | { is: "can"; spell: Spell; missing?: string }
  /** We have it as a request. `cant` when it was looked at and the game can't do it yet. */
  | { is: "sent"; cant: boolean }
  /** The piece does that already. */
  | { is: "same" }
  /** They asked for a new ability, and the game already has it. */
  | { is: "known" }
  /** It was a question, and this is the answer. */
  | { is: "says"; say: string }
  /** It could mean different things, so they get one question. We have the idea either way. No options: they write it. */
  | { is: "ask"; id: string; q: string; options: string[] }
  /** That was all for today. */
  | { is: "limit" };

/** Words on the two jobs under the ability cards. */
export const ASK_NEW_ABILITY = "Ask for a new ability";
export const WIZARD_MAKE_FROM_THESE = "Ask the Wizard to make it from these";
export const WIZARD_ADD_FROM_THESE = "Ask the Wizard to add one from these";
export const GAME_ALREADY_HAS = "The game already has this.";
export const BACK_TO_CARDS = "Back to the cards";

/** A request for a new ability: if the game can already do it, say so. Don't offer to build it, and don't keep it as a new request. */
export function asNewAbility(answer: NewAnswer): NewAnswer {
  if (answer.is === "can" && answer.missing) return { is: "sent", cant: true };
  if (answer.is === "can" || answer.is === "same") return { is: "known" };
  return answer;
}

/** After a save, a follow-up is promised only when a request was actually kept. */
export function keptNewRequest(answer: NewAnswer, onlyNew?: boolean): boolean {
  if (answer.is === "limit") return false;
  if (onlyNew && (answer.is === "known" || answer.is === "can" || answer.is === "same" || answer.is === "says")) return false;
  return true;
}

/** Ideas in a day. We pay for looking into them. */
export const NEW_A_DAY = 3;

/** The question, kept with the request until it's answered. `want` is how it's understood without an answer. */
export interface Asking { q: string; options: string[]; want: string }

/** What was offered while they were away, kept with the notice that says so. */
export interface Offer { text: string; spell: Spell; missing?: string; base: Line[] }

const all = (lines: Line[]) => lines.map((l) => plainLine(l)).sort().join("\n");
/** The same sentences, in whatever order. */
export const sameLines = (a: Line[], b: Line[]) => a.length === b.length && all(a) === all(b);

/** Only its picture changes, and that has a place and a price of its own. */
export const onlyLooks = (spell: Spell, lines: Line[], fx: unknown) => !!(spell.draw || spell.look) && sameLines(spell.lines, lines) && !newSounds(spell, fx);

/** What can't be done is the very thing they want: the whole idea, or their answer to our question. Then
 *  what's left is something else that they never asked for, and no part of it. */
export function theVeryThing(missing: string, idea: string, answer?: string): boolean {
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), it = ` ${plain(missing)} `;
  return [idea, answer ?? ""].some((t) => plain(t).length > 1 && it.includes(` ${plain(t)} `));
}

const newSounds = (spell: Spell, fx: unknown) => {
  const now = (fx ?? {}) as Record<string, unknown>;
  return Object.entries(spell.fx ?? {}).some(([k, v]) => now[k] !== v);
};

/** What they'd get, in the piece's own sentences. Empty when nothing would change. */
export function whatsNew(spell: Spell, lines: Line[], fx: unknown, name?: string): string[] {
  const said = (l: Line) => plainLine(l), was = new Set(lines.map(said)), will = new Set(spell.lines.map(said));
  const added = spell.lines.filter((l) => !was.has(said(l))).map((l) => plainLine(l, name ? { name } : undefined));
  const gone = lines.filter((l) => !will.has(said(l)));
  return [
    ...added,
    ...(!added.length ? gone.map((l) => `Taken off: ${plainLine(l)}`) : []),
    ...(newSounds(spell, fx) ? ["It gets a new animation or sound."] : []),
  ];
}
