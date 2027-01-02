import { buildDefaultDesign, loadUserPresets } from "@/game/design";
import type { GameTutorial } from "@/game/tutorials";
import type { Design, PieceDef } from "@/game/types";
import { refit } from "@/game/placing";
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
  /** Has changes that were never saved or shared. */
  unsaved?: boolean;
}

const KEY = "designer:work";

export function saveWork(w: SandboxWork) {
  const text = JSON.stringify(w);
  try { sessionStorage.setItem(KEY, text); } catch { /* private mode, or full */ }
  // An unsaved game also outlives the tab. Anything else has a copy somewhere already.
  try {
    if (isUnfinished(w)) localStorage.setItem(KEY, text);
    else localStorage.removeItem(KEY);
  } catch { /* private mode, or full */ }
  if (w.make && findTemplate(w.make, loadUserPresets())) {
    saveDraft(w.make, { name: w.name, design: w.design, guide: w.guide, about: w.description || undefined, savedId: w.savedId, sharedId: w.publishedId ?? undefined });
  }
}

export function loadWork(): SandboxWork | null {
  try {
    const w = JSON.parse(sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? "null") as SandboxWork | null;
    return w && Array.isArray(w.design?.placements) ? w : null;
  } catch {
    return null;
  }
}

/** A game on a template page keeps its own draft there. */
const isUnfinished = (w: SandboxWork) => !!w.unsaved && !(w.make && findTemplate(w.make, loadUserPresets()));

/** The game someone left without saving, or null. Opening another one would replace it. */
export function unfinishedWork(): SandboxWork | null {
  const w = loadWork();
  return w && isUnfinished(w) ? w : null;
}

/** Forgets it. */
export function dropWork() {
  try { sessionStorage.removeItem(KEY); } catch { /* private mode */ }
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}

/** A piece that was just made joins the game that is open or unfinished, or a fresh board. */
export function addPieceToWork(def: PieceDef, fresh: boolean) {
  const open = fresh ? unfinishedWork() : loadWork();
  const w: SandboxWork = open ?? { name: "", description: "", design: buildDefaultDesign(8, 8, "classic") };
  saveWork({ ...w, unsaved: !!open, design: refit({ ...w.design, customPieces: [...w.design.customPieces.filter((p) => p.id !== def.id), def] }, w.design.customPieces) });
  try { sessionStorage.setItem(JUST_MADE, def.id); } catch { /* it's in the list all the same */ }
}
const JUST_MADE = "designer:just-made";
/** The piece that was just made, told once: it's in hand, ready to be put down. */
export function takeJustMade(): string | null {
  try {
    const id = sessionStorage.getItem(JUST_MADE);
    sessionStorage.removeItem(JUST_MADE);
    return id;
  } catch { return null; }
}
