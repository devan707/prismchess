import type { Design, PieceDef } from "@/game/types";
import type { PieceLook } from "@/looks/types";

/**
 * Pictures inside designs travel with the design: into published games, invites
 * and other people's browsers. Only addresses that go through our own approval
 * may be shown, never any other web address.
 */
const PIECE_ART = /^\/api\/public\/piece-img\/([0-9a-f-]{36})\/([A-Za-z0-9._-]+\.(?:png|jpg))(\?[A-Za-z0-9=&_.-]*)?$/;

export function isOwnArtUrl(url: unknown): url is string {
  return typeof url === "string" && PIECE_ART.test(url);
}

/** Storage path ("<owner>/<file>") behind one of our picture addresses. */
export function artPathFromUrl(url: string | null | undefined): { path: string; ownerId: string } | null {
  if (!url) return null;
  // Profile pictures are saved with the site address in front.
  const m = PIECE_ART.exec(url.replace(/^https?:\/\/[^/]+/, ""));
  return m ? { path: `${m[1]}/${m[2]}`, ownerId: m[1] } : null;
}

export function artUrlForPath(path: string): string {
  return `/api/public/piece-img/${path}`;
}

/** The picture of a piece for Black, when it has one of its own. Its name says so, for whoever stands in for it. */
export const BLACK_ART = "piece-black";
export const isBlackArt = (path: string) => /\/(piece|look)-black-/.test(path);

/** A look that points at a picture that isn't ours. */
const strayLook = (look: PieceLook | undefined): boolean =>
  look?.from === "upload" && (!isOwnArtUrl(look.white) || (look.black !== undefined && !isOwnArtUrl(look.black)));

/** Drop any picture address that isn't ours from one piece. */
export function cleanPieceArt<T extends Partial<PieceDef>>(piece: T): T {
  // The pieces it brings along have pictures too.
  const def = Array.isArray(piece.needs) ? { ...piece, needs: piece.needs.map((n) => cleanPieceArt(n)) } : piece;
  const badUrl = def.imageUrl !== undefined && !isOwnArtUrl(def.imageUrl);
  const badLook = strayLook(def.look);
  if (!badUrl && !badLook) return def;
  const next = { ...def };
  if (badUrl) delete next.imageUrl;
  if (badLook) delete next.look;
  return next;
}

/** Same for every custom piece in a design, and for the looks it sets itself. */
export function cleanDesignArt(design: Design): Design {
  const next = { ...design };
  if (Array.isArray(design.customPieces)) next.customPieces = design.customPieces.map((p) => cleanPieceArt(p));
  const looks = design.art?.looks;
  if (looks && Object.values(looks).some(strayLook)) {
    next.art = { ...design.art, looks: Object.fromEntries(Object.entries(looks).filter(([, l]) => !strayLook(l))) };
  }
  return next;
}
