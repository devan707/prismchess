import type { PieceFx } from "@/fx/types";
import type { MoveOption, RangedAttack } from "@/game/customMovement";
import type { Power } from "@/game/powers";
import type { PieceId } from "@/game/types";
import type { PieceStart } from "@/lib/piece-start";
import type { PieceLook } from "@/looks/types";

/** What is filled in on the piece builder. */
export interface PieceFields {
  name: string;
  description: string;
  look?: PieceLook;
  emoji: string;
  iconMode: "library" | "upload";
  options: MoveOption[];
  ranged: RangedAttack;
  power?: Power;
  /** What it turns into at the far end. */
  promotes?: PieceId[];
  overrideEnabled: boolean;
  overridePts: number;
  fx?: PieceFx;
  abilityRequest: string;
  /** The normal piece it was made from, or "" for none. Older drafts don't say. */
  start?: PieceStart;
}

/** A piece someone hasn't saved yet, kept on this device while they work on it. One for a new
 *  piece, and one for each piece being changed or copied. */
export interface PieceDraft extends PieceFields {
  /** Their own picture, as a data address, until it can be sent. */
  picture?: string;
}

const PREFIX = "piece-draft:";

export function loadPieceDraft(key: string): PieceDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as PieceDraft | null;
    return d && Array.isArray(d.options) && d.options.length > 0 && !!d.ranged ? d : null;
  } catch {
    return null;
  }
}

/** False when the device has no room left. */
export function savePieceDraft(key: string, draft: PieceDraft): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function dropPieceDraft(key: string) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* private mode */ }
}

export function pictureToText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function textToPicture(text: string): Blob | null {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(text);
  if (!m) return null;
  try {
    return new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] });
  } catch {
    return null;
  }
}
