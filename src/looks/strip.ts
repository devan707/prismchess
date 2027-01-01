import type { LibraryLook } from "./types";

/** "dragons-and-myths" → "Dragons and myths" */
export const groupName = (group: string) => group.charAt(0).toUpperCase() + group.slice(1).replace(/-/g, " ");

/** A few looks of each group, one from each in turn. */
export function takingTurns<T extends Pick<LibraryLook, "group">>(looks: T[], groups: string[], each: number): T[] {
  const rows = groups.map((g) => looks.filter((l) => l.group === g).slice(0, each));
  return Array.from({ length: each }, (_, i) => rows.flatMap((r) => (r[i] ? [r[i]] : []))).flat();
}

/** A line of its own in an update, `[looks: vehicles, monsters]`, stands for a strip of those looks. */
const LINE = /(^|\n)[ \t]*\[looks:\s*([a-z][a-z ,-]*)\][ \t]*(?=\n|$)/;
export function looksIn(body: string): { groups: string[]; words: string } {
  const m = LINE.exec(body);
  if (!m) return { groups: [], words: body };
  return { groups: m[2].split(",").map((g) => g.trim()).filter(Boolean), words: `${body.slice(0, m.index)}${body.slice(m.index + m[0].length)}`.replace(/\n{3,}/g, "\n\n").trim() };
}
