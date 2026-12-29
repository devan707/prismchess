import type { GameTutorial } from "@/game/tutorials";
import type { Said } from "@/components/pieces/maker/Wizard";
import type { GameAsk } from "@/game/game-talk";
import type { Design } from "@/game/types";
import type { Turn } from "@/game/wizard-talk";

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
  /** The Wizard helped with it. A visitor needs an account to go on with what he made. */
  wizard?: boolean;
  /** What they asked him for, in their words. */
  wish?: string;
  /** What he said last. */
  said?: Said;
  /** What was said before that, and the game as it was then. */
  past?: Turn[];
  /** What he still asks, with what each answer changes. */
  asks?: GameAsk[];
  /** The game as the Wizard left it, when he changed one of ours. Pieces changed after that are put back to his. */
  base?: Design;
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

/** Whether this much more fits on the device. */
export function roomFor(characters: number): boolean {
  const k = `${PREFIX}room`;
  try { localStorage.setItem(k, "x".repeat(characters)); return true; } catch { return false; }
  finally { try { localStorage.removeItem(k); } catch { /* private mode */ } }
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

const MADE = "made-from";

/** Remembers which template page a saved or shared game was made on, so Edit opens it there again. */
export function rememberMade(gameId: string, template: string) {
  try {
    const all = JSON.parse(localStorage.getItem(MADE) ?? "{}") as Record<string, string>;
    localStorage.setItem(MADE, JSON.stringify({ ...all, [gameId]: template }));
  } catch { /* private mode, or full: it opens in the full editor */ }
}

const WISHES = "wizard-wishes";
/** A saved game the Wizard made, with what they asked him for, so sharing it later still knows. */
export function rememberWish(gameId: string, wish: string) {
  try {
    const all = JSON.parse(localStorage.getItem(WISHES) ?? "{}") as Record<string, string>;
    localStorage.setItem(WISHES, JSON.stringify({ ...all, [gameId]: wish }));
  } catch { /* private mode, or full: it's shared without */ }
}
/** Null when it isn't one of his. */
export function wishOf(gameId: string | undefined): string | null {
  try {
    return (gameId && (JSON.parse(localStorage.getItem(WISHES) ?? "{}") as Record<string, string>)[gameId]) ?? null;
  } catch {
    return null;
  }
}

export function madeFrom(gameId: string): string | null {
  try {
    return (JSON.parse(localStorage.getItem(MADE) ?? "{}") as Record<string, string>)[gameId] ?? null;
  } catch {
    return null;
  }
}
