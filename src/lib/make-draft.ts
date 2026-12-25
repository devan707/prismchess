import type { GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";

/** A game someone is making from a template, kept on this device while they work on
 *  it. One for each template, so starting Mini Chess doesn't lose the other one. */
export interface MakeDraft {
  name: string;
  design: Design;
  /** The maker's own words. Without them the page writes a line itself. */
  about?: string;
  /** The guide, once the maker has seen it. */
  guide?: GameTutorial;
  /** The copies already made of it, so saving or sharing again changes those. */
  savedId?: string;
  sharedId?: string;
  /** Saved or shared as it stands, so the template starts clean next time. */
  kept?: boolean;
}

const PREFIX = "make:";
const key = (template: string) => PREFIX + template;

export function loadDraft(template: string): MakeDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key(template)) ?? "null") as MakeDraft | null;
    return d && Array.isArray(d.design?.placements) ? d : null;
  } catch {
    return null;
  }
}

/** False when the device has no room left, which a few big pictures can cause. */
export function saveDraft(template: string, draft: MakeDraft): boolean {
  try {
    localStorage.setItem(key(template), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function dropDraft(template: string) {
  try { localStorage.removeItem(key(template)); } catch { /* private mode */ }
}

/** Forgets the ones already saved or shared, and gives the names of the rest by template. */
export function openDrafts(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (const k of Object.keys(localStorage).filter((x) => x.startsWith(PREFIX))) {
      const template = k.slice(PREFIX.length);
      const d = loadDraft(template);
      if (!d || d.kept) dropDraft(template);
      else out[template] = d.name.trim() || "Not named yet";
    }
  } catch { /* private mode */ }
  return out;
}
