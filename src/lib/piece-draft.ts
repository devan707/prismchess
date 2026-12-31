import type { PieceFx } from "@/fx/types";
import { compileRangedAttack, type MoveOption, type RangedAttack } from "@/game/customMovement";
import type { Power } from "@/game/powers";
import { linesOf, type Line } from "@/game/sentences";
import type { Said } from "@/components/pieces/maker/Wizard";
import type { Ask } from "@/game/talk";
import type { PieceThen, Turn } from "@/game/wizard-talk";
import type { PieceDef, PieceId } from "@/game/types";
import type { PieceLook } from "@/looks/types";

/** What is filled in on the piece builder. */
export interface PieceFields {
  name: string;
  description: string;
  look?: PieceLook;
  emoji: string;
  iconMode: "library" | "upload";
  /** It doesn't move. */
  structure: boolean;
  /** How it moves and what it can do, a sentence for each. */
  lines: Line[];
  /** The player's own pieces that a sentence names. */
  needs: PieceDef[];
  overrideEnabled: boolean;
  overridePts: number;
  fx?: PieceFx;
  /** The Wizard made it. Kept with the piece for the badges, and a visitor needs an account to go on with it. */
  wizard?: boolean;
  /** Built by hand, with something the Wizard added. Kept with the piece for the badges. */
  helped?: boolean;
  /** What they asked him for, in their words. */
  wish?: string;
  /** He drew its picture. */
  drawn?: boolean;
  /** The normal piece it was started from. It looks like that one until a look is picked. */
  from?: string;
}

/** A piece someone hasn't saved yet, kept on this device while they work on it. One for a new
 *  piece, and one for each piece being changed or copied. */
export interface PieceDraft extends PieceFields {
  /** Their own picture, as a data address, until it can be sent. */
  picture?: string;
  /** The one for Black, when it has its own. */
  black?: string;
  /** What the Wizard said last, with what he still asks. */
  talk?: { said: Said | null; asks?: Ask[]; past?: Turn<PieceThen>[] };
}

/** What a draft had before the piece maker wrote in sentences. */
interface OlderDraft extends Omit<PieceDraft, "lines" | "structure" | "needs"> {
  options: MoveOption[];
  ranged?: RangedAttack;
  power?: Power;
  promotes?: PieceId[];
  start?: string;
}

const PREFIX = "piece-draft:";

export function loadPieceDraft(key: string): PieceDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as PieceDraft | OlderDraft | null;
    if (!d) return null;
    if ("lines" in d) return Array.isArray(d.lines) ? { ...d, structure: !!d.structure, needs: Array.isArray(d.needs) ? d.needs : [] } : null;
    if (!Array.isArray(d.options) || !d.options.length) return null;
    const { options, ranged, power, promotes, start, ...rest } = d;
    const shots = ranged?.enabled ? compileRangedAttack(ranged).spec : undefined;
    const def = { options, ...(power ? { power } : {}), ...(promotes?.length ? { promotes } : {}), ...(shots?.leaps?.length ? { rangedCapture: { spec: shots, timing: "replace" } } : {}) } as PieceDef;
    return { ...rest, ...linesOf(def), needs: [], ...(start ? { from: start } : {}) };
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

const THEN = "piece-then";
const TRIED = "wizard-tried";
const A_DAY = 86_400_000;

/** What a visitor tapped when they were asked to sign up. It happens once they're back with an account. */
export function rememberThen(what: string, piece: string) {
  try { localStorage.setItem(THEN, JSON.stringify({ what, piece, at: Date.now() })); } catch { /* private mode */ }
}
/** Only for the piece they tapped it on. Opening another one doesn't use it up or do it there. */
export function takeThen(piece: string, now = Date.now()): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(THEN) ?? "null") as { what?: unknown; piece?: unknown; at?: unknown } | null;
    if (t && t.piece !== piece) return null;
    localStorage.removeItem(THEN);
    return t && typeof t.what === "string" && typeof t.at === "number" && now - t.at < A_DAY ? t.what : null;
  } catch {
    return null;
  }
}

/** A visitor gets one piece from the Wizard. */
export const wizardTried = () => { try { return !!localStorage.getItem(TRIED); } catch { return false; } };
export const setWizardTried = () => { try { localStorage.setItem(TRIED, "1"); } catch { /* the server has a limit too */ } };

/** And one game. */
const TRIED_GAME = "wizard-tried-game";
export const gameTried = () => { try { return !!localStorage.getItem(TRIED_GAME); } catch { return false; } };
export const setGameTried = () => { try { localStorage.setItem(TRIED_GAME, "1"); } catch { /* the server has a limit too */ } };

/** The number of an ask for a game that's paid for and hasn't been answered yet, and since when. */
const ASKING = "wizard-asking";
export const setAskNow = (id: string | null) => { try { if (id) localStorage.setItem(ASKING, JSON.stringify({ id, at: Date.now() })); else localStorage.removeItem(ASKING); } catch { /* private mode */ } };
/** Only one that's older than he ever takes: a newer one may still be on its way, on this page or in another tab. */
export function askLost(now = Date.now()): string | null {
  try {
    const it = JSON.parse(localStorage.getItem(ASKING) ?? "null") as { id?: unknown; at?: unknown } | null;
    return typeof it?.id === "string" && now - Number(it.at) > 180_000 ? it.id : null;
  } catch {
    return null;
  }
}

/** The number of a drawing that's paid for and hasn't come yet. */
const DRAWING = "wizard-drawing";
export const setDrawingNow = (id: string | null) => { try { if (id) localStorage.setItem(DRAWING, id); else localStorage.removeItem(DRAWING); } catch { /* private mode */ } };
export const drawingNow = () => { try { return localStorage.getItem(DRAWING); } catch { return null; } };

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
