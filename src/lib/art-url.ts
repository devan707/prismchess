import type { Design, PieceDef } from "@/game/types";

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

/** Drop any picture address that isn't ours from one piece. */
export function cleanPieceArt<T extends Partial<PieceDef>>(def: T): T {
  if (def.imageUrl === undefined || isOwnArtUrl(def.imageUrl)) return def;
  const { imageUrl: _dropped, ...rest } = def;
  void _dropped;
  return rest as T;
}

/** Same for every custom piece in a design. */
export function cleanDesignArt(design: Design): Design {
  if (!Array.isArray(design.customPieces)) return design;
  return { ...design, customPieces: design.customPieces.map((p) => cleanPieceArt(p)) };
}
