import type { Line } from "@/game/sentences";
import { checkSpell } from "@/game/wish";

/** A wish for a piece, as "Ask for it to be added" sends it. */
export interface WishSent { piece: { name: string; structure: boolean; lines: Line[] }; wish: string; /** What the Wizard said he can't do. */ missing?: string; /** What we offered, and it isn't what they meant. */ offered?: string; /** We asked what they meant, and they didn't say. This is how we understand it. */ unsaid?: string }

/** A wish or a bug that staff must hear about. A readable wish waits for the Blacksmith. */
export function makerNotice(kind: "wish" | "bug", text: string, details: unknown): { title: string; body: string } | null {
  if (kind === "bug") return { title: "Something's wrong with a piece", body: text };
  if (!wishSent(text, details)) return { title: "A piece request needs a look", body: text };
  return null;
}

/** Reads what came with it. It's from the player's own page, so nothing in it is taken for granted.
 *  Null when it isn't about a piece, or can't be read. */
export function wishSent(text: string, details: unknown): WishSent | null {
  const d = (details && typeof details === "object" ? details : {}) as { wish?: unknown; missing?: unknown; offered?: unknown; asking?: { want?: unknown } | null; made?: { name?: unknown; structure?: unknown; lines?: unknown } | null };
  const said = (x: unknown, most: number) => (typeof x === "string" ? x.trim().slice(0, most) : "");
  const wish = said(d.wish, 500), missing = said(d.missing, 400), offered = said(d.offered, 600), unsaid = d.asking && typeof d.asking === "object" ? said(d.asking.want, 400) || wish : "";
  if (!wish || !d.made || typeof d.made !== "object" || !Array.isArray(d.made.lines)) return null;
  let made: ReturnType<typeof checkSpell> = null;
  try { made = checkSpell({ structure: d.made.structure === true, lines: d.made.lines.slice(0, 16) }, d.made.lines.slice(0, 16) as Line[]); } catch { /* not a piece */ }
  if (!made) return null;
  // What they typed under it comes first.
  const more = text.split("Asked the Wizard for:")[0].trim();
  return {
    piece: { name: said(d.made.name, 60) || "their piece", structure: made.structure, lines: made.lines },
    wish: more && more !== wish ? `${wish}. ${more}` : wish,
    ...(offered ? { offered } : {}),
    ...(unsaid ? { unsaid } : {}),
    // The same words again only say that he couldn't read it, or got it wrong. Then he has another go.
    ...(missing && missing !== wish ? { missing } : {}),
  };
}
