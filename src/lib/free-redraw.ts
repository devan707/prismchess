/** What the Wizard drew last for a piece or a cover, and that it can be drawn once more for free. It stays on
 *  this device next to the pictures, so leaving the page doesn't lose it. Whether it's still free is up to the server. */
import type { CoverStyle, DrawingLook } from "@/lib/drawing-looks";

/** What he was asked for. `of` is the seal of the picture it was made from. */
export type DrawnJob =
  | { is: "piece"; text: string; look: DrawingLook; piece: { name: string; wish?: string } }
  | { is: "change"; text: string; of: string }
  | { is: "black"; of: string }
  | { is: "cover"; text: string; style: CoverStyle }
  | { is: "face"; text: string };
/** `id` is the number of the drawing that's paid for. */
export type Redraw = { id: string; at: number; job: DrawnJob };

const LAST = "wizard-redraw:", A_DAY = 86_400_000;

export function redrawFor(keep: string | null): Redraw | null {
  try {
    const was = keep && (JSON.parse(localStorage.getItem(LAST + keep) ?? "null") as Redraw | null);
    return was && was.id && was.job && Date.now() - was.at < A_DAY ? was : null;
  } catch { return null; }
}
export function keepRedraw(keep: string | null, it: Redraw | null) {
  try {
    if (!keep) return;
    if (!it) return localStorage.removeItem(LAST + keep);
    // Only the ones from today are of any use.
    for (const k of Object.keys(localStorage)) if (k.startsWith(LAST) && !redrawFor(k.slice(LAST.length))) localStorage.removeItem(k);
    localStorage.setItem(LAST + keep, JSON.stringify(it));
  } catch { /* private mode */ }
}
