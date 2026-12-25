import { buildDefaultDesign, loadUserPresets } from "@/game/design";
import type { GameTutorial } from "@/game/tutorials";
import type { Design, PieceDef } from "@/game/types";
import { findTemplate } from "@/game/templates";
import { saveDraft } from "@/lib/make-draft";

/** What is open in the full editor, so leaving it for a moment doesn't lose it.
 *  `/sandbox?open=work` picks it up again. */
export interface SandboxWork {
  name: string;
  description: string;
  design: Design;
  guide?: GameTutorial;
  /** The saved game this came from. Saving writes over it. */
  savedId?: string;
  publishedId?: string | null;
  remixedFromId?: string | null;
  /** The template page this came from, which gets every change too. */
  make?: string;
}

const KEY = "designer:work";

export function saveWork(w: SandboxWork) {
  try { sessionStorage.setItem(KEY, JSON.stringify(w)); } catch { /* private mode, or full */ }
  if (w.make && findTemplate(w.make, loadUserPresets())) {
    saveDraft(w.make, { name: w.name, design: w.design, guide: w.guide, about: w.description || undefined, savedId: w.savedId, sharedId: w.publishedId ?? undefined });
  }
}

export function loadWork(): SandboxWork | null {
  try {
    const w = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as SandboxWork | null;
    return w && Array.isArray(w.design?.placements) ? w : null;
  } catch {
    return null;
  }
}

/** A piece that was just made joins the game that is open, or a fresh board. */
export function addPieceToWork(def: PieceDef, fresh: boolean) {
  const w = (fresh ? null : loadWork()) ?? { name: "", description: "", design: buildDefaultDesign(8, 8, "classic") };
  saveWork({ ...w, design: { ...w.design, customPieces: [...w.design.customPieces.filter((p) => p.id !== def.id), def] } });
}
