import type { Clarity } from "@/lib/npc-voice";

/** An open item on the build list, used to group the same ask. */
export interface OpenAsk { id: string; note: string; asked: string }

/** What the Blacksmith does with a request the Wizard could not finish. He does not add abilities. */
export type SortedAsk =
  | { do: "known"; where: string; say: string; list: false; notify: false }
  | { do: "same"; of: string; say: string; list: false; notify: false }
  | { do: "no_fit"; why: string; say: string; list: false; notify: false }
  | { do: "person"; why: string; say: string; list: false; notify: true }
  | { do: "ask"; q: string; options: string[]; want: string; list: false; notify: false }
  | { do: "list"; note: string; say: string; list: true; notify: false }
  | { do: "devan"; note: string; say: string; list: true; notify: true };

export const GAME_HAS_IT = (where: string) => where
  ? `The game already has this. Look for ${where} on the cards.`
  : "The game already has this. Look on the cards.";
export const SAME_ASK = "Someone already asked for this. It's being looked at. I'll write to you when there's news.";
export const LOOKING_AT = "It's being looked at. I'll write to you when there's news.";
export const NOT_SURE = "I'm not sure about this one. I'll write to you when there's news.";
export const PASSED_ON = "I've passed this on. Someone will look at it.";
export const noFitLine = (why: string) => `This doesn't fit how pieces work. ${why}`.replace(/\s+/g, " ").trim();

/** After the Blacksmith answers, known, duplicate, and decline leave the admin waiting list. */
export function statusAfterAnswer(sorted: SortedAsk): "pending" | "answered" | "declined" {
  if (sorted.do === "no_fit") return "declined";
  if (sorted.do === "known" || sorted.do === "same") return "answered";
  return "pending";
}

const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2 || /^\d+$/.test(w)));

/** The settled ability, without the closest card that was added for the builder. */
export const settledAsk = (note: string) => note.replace(/\s*Closest today:.*$/i, "").trim();

/** True when two settled abilities are the same new thing. A shared word is not enough. */
export function sameAsk(a: string, b: string): boolean {
  const A = words(settledAsk(a)), B = words(settledAsk(b));
  if (!A.size || !B.size) return false;
  const [small, big] = A.size <= B.size ? [A, B] : [B, A];
  for (const w of small) if (!big.has(w)) return false;
  for (const w of big) if (!small.has(w) && w !== "piece" && w !== "the") return false;
  return true;
}

/** A wish, a request on a piece, or a bug report can be sorted. The Blacksmith reads bugs. He does not fix them. */
export function canSortAsk(row: { kind: string | null; piece_id: string | null }): boolean {
  if (row.kind === "bug") return true;
  return row.piece_id != null || row.kind === "wish";
}

/** The first request that can still be sorted and has no reply yet. */
export function nextUnsorted<T extends { id: string; kind: string | null; piece_id: string | null }>(
  rows: T[],
  seen: (id: string) => boolean,
): T | undefined {
  return rows.find((row) => canSortAsk(row) && !seen(row.id));
}

/** Sort one request. Known, duplicate, nonsense, and clear asks never notify. A complaint, a bug, or something unsure does. */
export function sortAsk({ already, where, clarity, wish, open, self }: {
  already?: boolean;
  where?: string;
  clarity: Clarity;
  wish: string;
  open: OpenAsk[];
  /** The request being sorted. It must not match itself. */
  self?: string;
}): SortedAsk {
  if (already || clarity.do === "known") {
    const card = (clarity.do === "known" ? clarity.where : where) || (clarity.do === "list" ? clarity.near : "") || "";
    return { do: "known", where: card, say: GAME_HAS_IT(card), list: false, notify: false };
  }
  if (clarity.do === "ask") return { do: "ask", q: clarity.q, options: clarity.options, want: clarity.want, list: false, notify: false };
  if (clarity.do === "person") {
    const why = clarity.why || "It's one for a person.";
    return { do: "person", why, say: PASSED_ON, list: false, notify: true };
  }
  if (clarity.do === "no_fit") {
    const why = clarity.why || "It isn't about what a piece does.";
    return { do: "no_fit", why, say: noFitLine(why), list: false, notify: false };
  }
  const note = `${clarity.want}${clarity.near ? ` Closest today: ${clarity.near}` : ""}`.slice(0, 600);
  // Group only when the settled ability is the same. The original wish can hide two different answers.
  const match = clarity.want.trim() ? open.find((o) => o.id !== self && sameAsk(clarity.want, o.note)) : undefined;
  if (match) return { do: "same", of: match.id, say: SAME_ASK, list: false, notify: false };
  if (clarity.unclear || clarity.strong || clarity.sure === false) {
    return { do: "devan", note, say: NOT_SURE, list: true, notify: true };
  }
  return { do: "list", note, say: LOOKING_AT, list: true, notify: false };
}
