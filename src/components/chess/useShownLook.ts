import { useState } from "react";
import type { PieceDef } from "@/game/types";
import { drawingFor } from "@/looks/catalog";

type Args = Parameters<typeof drawingFor>;

/** What to draw for a piece. A maker's own picture that isn't cleared yet can't load for
 *  others, so they get what the piece normally looks like. Put `watch` on the img. */
export function useShownLook(piece: Args[0], def: PieceDef | undefined, set: Args[2], overrides: Args[3]) {
  const [missing, setMissing] = useState<string | null>(null);
  const chosen = drawingFor(piece, def, set, overrides);
  const src = chosen.kind === "symbol" ? null : chosen.src;
  const drawing = src && missing === src ? drawingFor(piece, def, set) : chosen;
  const uploaded = !!src && overrides?.[piece.id]?.from === "upload";
  const fail = () => setMissing(src);
  const watch = uploaded
    // On a page that arrives ready drawn, the picture can fail before anyone listens.
    ? { onError: fail, ref: (el: HTMLImageElement | null) => { if (el?.complete && !el.naturalWidth) fail(); } }
    : {};
  return { drawing, watch };
}
