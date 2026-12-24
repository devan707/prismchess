/**
 * Checks a variant before it goes out with an invite. No server imports, so it
 * can be tested on its own. The referee for moves is src/game/match.ts.
 */
import { gameStatus, initialStateFromDesign } from "@/game/rules";
import type { Design } from "@/game/types";

const MAX_SIDE = 16;

/** Basic shape check for a design sent with an invite. */
export function designProblem(d: unknown): string | null {
  const design = d as Partial<Design> | null;
  if (!design || typeof design !== "object") return "This variant can't be read.";
  const { rows, cols, placements, customPieces, reserves } = design;
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) return "This variant has no board size.";
  if (rows! < 3 || cols! < 3 || rows! > MAX_SIDE || cols! > MAX_SIDE) return "This board size isn't supported.";
  if (!Array.isArray(placements) || placements.length > rows! * cols!) return "This variant has too many pieces.";
  if (!Array.isArray(customPieces) || customPieces.length > 60) return "This variant has too many custom pieces.";
  if (!reserves || typeof reserves !== "object" || !reserves.w || !reserves.b) return "This variant can't be read.";
  if (JSON.stringify(design).length > 400_000) return "This variant is too large to send.";
  try {
    const status = gameStatus(initialStateFromDesign(design as Design));
    if (status.kind !== "playing") return "This variant is already over before the first move.";
  } catch {
    return "This variant can't be read.";
  }
  return null;
}
