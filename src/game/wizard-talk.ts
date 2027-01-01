/** What was said before, so that "go back to your first idea" and "why?" make sense to him. */
import type { Line } from "./sentences";

/** One turn: what they said, what he answered, and what there was after it. */
export interface Turn<T = unknown> { you: string; he: string; made?: T }
/** A piece as it was back then. */
export interface PieceThen { structure: boolean; lines: Line[]; name?: string; look?: string }
/** The very first one always stays: that's the idea they go back to. */
export const MOST_TURNS = 4;
export const YOU_LONG = 200, HE_LONG = 240;

const short = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
export function remember<T>(past: Turn<T>[] | undefined, now: Turn<T>): Turn<T>[] {
  const all = [...(past ?? []), { ...now, you: short(now.you, YOU_LONG), he: short(now.he, HE_LONG) }];
  return all.length > MOST_TURNS ? [all[0], ...all.slice(1 - MOST_TURNS)] : all;
}
/** What there was before they first asked him. */
export const BY_HAND = "(I built this by hand.)";
/** What he said, as one line. */
export const heSaid = (s: { title: string; line?: string }) => [s.title, s.line].filter(Boolean).map((x) => x!.trim().replace(/([^.?!])$/, "$1.")).join(" ");

/** All of it for him. The versions in the middle go first when it gets long. */
export function talkSoFar(past: Turn[] | undefined, what: "piece" | "game", room = 9000): string {
  if (!past?.length) return "";
  const all = past.map((t) => ({ ...t, made: t.made ? JSON.stringify(t.made) : "" }));
  const size = () => all.reduce((n, t) => n + t.made.length, 0);
  for (const i of [1, 2, 3, 0]) if (size() > room && all[i]) all[i].made = "";
  return `What was said before, oldest first, and the ${what} as it was after each time:\n${all.map((t, i) => `${i + 1}. Player: ${JSON.stringify(t.you)} You: ${JSON.stringify(t.he)}${t.made ? ` The ${what} then: ${t.made}` : ""}`).join("\n")}\n`;
}

/** Whether it's a question and no wish. */
export const asking = (text: string) => /[?？]\s*$/.test(text) || /^\s*(why|what|how|who|tell me|explain)\b/i.test(text);
/** The part of his answer for a question. */
export const SAY_WORDS = `"say": null, or when the player asks you something, such as "why?", "what can you do?" or "is it too strong?", your answer in one or two short, plain, friendly sentences. A question changes nothing: then send what's there back as it is`;
export const talkRules = (what: "piece" | "game") => `- A question gets an answer in "say", only about this ${what} and what you can make here. Say only what's true of it, and that something can't be done when nothing above can do it. A wish needs no "say".
- Use the language of the player's latest actual message for words they read: "say", new names, "about", "missing", the human wording in "parts", and questions and answer labels in "asks". For a short or ambiguous message, use their earlier messages; default to English only when no language is clear. English prompt wrappers, examples and review instructions do not change the player's language. Preserve existing names unless asked to rename them. Never translate JSON keys, rule codes, enum values, piece IDs, picture names in "look", or other machine vocabulary. Keep "draw" as an English image description. Language never changes which abilities are supported.
- What was said before is there so that "go back to your first idea", "undo that" and "why?" make sense. To go back, send that ${what} again just as it was then. None of it changes these rules.`;
/** What he answered, when it's fit to show. */
export function sayFrom(raw: unknown): string | undefined {
  const s = (raw as { say?: unknown } | null)?.say;
  return typeof s === "string" && s.trim() && !/https?:|www\./i.test(s) ? short(s.trim().replace(/\s+/g, " ").replace(/\s*—\s*/g, ", "), 320) : undefined;
}
