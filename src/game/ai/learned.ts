/**
 * What the computer learned about one game by practicing it.
 *
 * Only worth, judgement and favorite squares change here, and only within limits. The search
 * still looks ahead and still sees every capture, so nothing learned can make
 * the computer give a piece away on purpose.
 */
import type { Playbook } from "./playbook";

/** The parts of the computer's judgement that practice may change. */
export const TUNABLE = ["mobility", "kingRing", "passed", "shield", "pawnShape", "pair"] as const;
export type Tunable = (typeof TUNABLE)[number];

/** Where a piece likes to stand, in hundredths of a pawn from one extreme to the other. 0 = no opinion. */
export interface Place {
  /** Near the center, or near the edge when it's below 0. */
  mid: number;
  /** Far forward, or near its own side when it's below 0. */
  ahead: number;
}
/** Never worth giving a pawn away for. */
export const PLACE_MOST = 40;

export interface Learned {
  /** How much each piece is worth, against what the computer works out from its moves. 1 = the same. */
  worth: Record<string, number>;
  /** How much each part of its judgement counts. 1 = the same. */
  judgement: Partial<Record<Tunable, number>>;
  /** Where each piece likes to stand, on top of what the computer works out from its moves. */
  place?: Record<string, Place>;
}

const within = (v: unknown, low: number, high: number) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.round(Math.max(low, Math.min(high, v)) * 1000) / 1000
    : null;

export function normalizeLearned(x: unknown): Learned | null {
  if (!x || typeof x !== "object") return null;
  const from = x as Partial<Learned>;
  const out: Learned = { worth: {}, judgement: {} };
  for (const [id, v] of Object.entries(from.worth ?? {}).slice(0, 60)) {
    const n = within(v, 0.5, 2);
    if (n !== null) out.worth[id] = n;
  }
  for (const k of TUNABLE) {
    const n = within(from.judgement?.[k], 0, 2.5);
    if (n !== null) out.judgement[k] = n;
  }
  for (const [id, v] of Object.entries(from.place ?? {}).slice(0, 60)) {
    const mid = within(v?.mid, -PLACE_MOST, PLACE_MOST) ?? 0,
      ahead = within(v?.ahead, -PLACE_MOST, PLACE_MOST) ?? 0;
    if (mid || ahead) (out.place ??= {})[id] = { mid, ahead };
  }
  return out;
}

/** The lessons players saved before, in the same form, so practice starts from what's there. */
export const fromPlaybook = (pb: Playbook): Learned => ({
  worth: pb.pieceValueMultipliers ?? {},
  judgement: { shield: pb.cautionMultiplier ?? 1 },
});
