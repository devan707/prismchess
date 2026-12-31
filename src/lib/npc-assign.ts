/** Staff assign a support ticket or ability request to the Blacksmith. These helpers stay free of the
 *  server, so tests can run them. The Blacksmith's own lines stay in npc-voice and bug-sort. */
import { BUG_FIXED, BUG_PASSED } from "@/lib/bug-sort";
import { PASSED_ON } from "@/lib/npc-voice";

export const PERSON_LOOKS = "A person needs to look at this.";
export const ASK_SUPPORT = "What happened, and what did you want the game to do?";
export const ASK_REQUEST = "What should the piece do, in one sentence?";

const FIXED_CLAIM =
  /\b((?:this|it|the bug)(?:'s| is| is now) fixed|it's fixed|it is fixed|has been fixed|we've fixed|we fixed|bug is (?:now )?fixed|(?:is|are) now fixed|fixed now)\b/i;
const UNSURE_FIXED =
  /\b(?:cannot|can't|can not|could not|couldn't|unable to|not sure|don't know|do not know|won't say|will not say|no way to)\b[^.!?\n]{0,48}\bfixed\b/gi;

/** What the player asked, in ordinary words the staff can read. */
export function askedPlainly(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return "They didn't write anything we can read.";
  if (t.split(" ").filter(Boolean).length < 3 && !t.includes("?"))
    return `It's hard to tell what they want. They wrote: ${t}`;
  return t.length > 280 ? `${t.slice(0, 277)}...` : t;
}

export function claimsBugFixed(text: string): boolean {
  return FIXED_CLAIM.test(text.replace(UNSURE_FIXED, " "));
}

const ASSIGN_MARK = "#assign-outcome ";

/** Facts the Blacksmith may speak from. The assign outcome stays on the first line for Send. */
export function spokenFacts(facts?: string | null): string | null {
  if (!facts) return facts ?? null;
  if (!facts.startsWith(ASSIGN_MARK)) return facts;
  const next = facts.indexOf("\n");
  return next < 0 ? null : facts.slice(next + 1) || null;
}

/** New drafts always record whether Send has an outcome, including an explicit none. */
export function packAssignOutcome(facts: string | null | undefined, outcome: unknown): string | null {
  const rest = spokenFacts(facts ?? null);
  const line = `${ASSIGN_MARK}${JSON.stringify(outcome ?? null)}`;
  return rest ? `${line}\n${rest}` : line;
}

export function hasAssignOutcome(facts?: string | null): boolean {
  return !!facts?.startsWith(ASSIGN_MARK);
}

export function readAssignOutcome<T>(facts?: string | null): T | null {
  if (!hasAssignOutcome(facts)) return null;
  const line = facts!.slice(ASSIGN_MARK.length).split("\n")[0] ?? "";
  try {
    return JSON.parse(line) as T;
  } catch {
    return null;
  }
}

/** A bug draft must not say the bug is fixed unless the game change is actually in. */
export function keepBugHonest(reply: string, actuallyFixed: boolean): string {
  if (actuallyFixed) return reply.trim() || BUG_FIXED;
  if (claimsBugFixed(reply)) return BUG_PASSED;
  return reply;
}

export function looksLikeBug(kind: string | null | undefined, topic?: string | null): boolean {
  return kind === "bug" || topic === "bug";
}

export function bugIsFixed(row: {
  kind?: string | null;
  status?: string | null;
  list_told_at?: string | null;
  list_state?: string | null;
}): boolean {
  if (row.list_state === "live") return true;
  return (
    row.kind === "bug" &&
    (row.status === "answered" || row.status === "approved") &&
    !row.list_told_at
  );
}

export function tooUnclear(text: string): boolean {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length < 12) return true;
  return /^(help|bug|broken|please|idk|what|huh|\?+)$/i.test(t);
}

export function questionFor(kind: "support" | "request"): string {
  return kind === "request" ? ASK_REQUEST : ASK_SUPPORT;
}

export function personLine(bug: boolean): string {
  return bug ? BUG_PASSED : PERSON_LOOKS;
}

export function handedOff(bug: boolean): string {
  return bug ? BUG_PASSED : PASSED_ON;
}

/** What the staff read: what the player asked, and what the Blacksmith will send. */
export function staffDraft(asked: string, reply: string): { asked: string; answer: string } {
  return { asked: askedPlainly(asked), answer: reply.replace(/\s+/g, " ").trim() };
}

export function missingAi(): string {
  return "The AI isn't set up. You can still type a reply.";
}

export function draftFailed(): string {
  return "The Blacksmith couldn't write a draft. You can still type a reply.";
}
