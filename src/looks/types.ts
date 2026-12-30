import type { CaptureStyle } from "@/fx/types";

/**
 * How pieces look. Nothing here changes how a piece moves, and nothing under
 * src/game may import from this folder except these types.
 *
 *   Piece = the rules (PieceDef). Look = one picture, for each side.
 *   Set   = a family of looks, keyed by piece id.
 *
 * See docs/looks.md.
 */

/** A picture for each side. With no `black`, one picture serves both sides
 *  and the base it stands on (light or dark, in the set's colors) tells the sides apart. */
export interface Art {
  white: string;
  black?: string;
  /** The same picture for both sides on purpose (the Prism has no side). */
  neutral?: boolean;
}

/** What a piece wears. Stored as JSON, so keep it plain data. */
export type PieceLook =
  /** Follows whichever set is showing: "wear that set's Archer". */
  | { from: "set"; piece: string }
  /** A picture from the game's own gallery, e.g. "animals/fox". */
  | { from: "library"; id: string }
  /** The maker's own picture, with an optional second one for Black. */
  | { from: "upload"; white: string; black?: string; /** The Wizard drew it, so its check is paid for. Only while it's on this device. */ drawn?: true };

/** The base a set puts under a piece that has one picture for both sides. */
export interface SideFinish {
  /** Edge of the base, and the outline around the picture. */
  line: string;
  /** Thin ring inside the edge, and the side of the base. */
  rim: string;
  /** CSS background of the base: light for White, dark for Black. */
  fill: string;
}

/** Plain data, so sets made by players can be stored the same way later. */
export interface PieceSet {
  id: string;
  name: string;
  author: string;
  description?: string;
  /** Board theme that suits this set. */
  board?: string;
  /** May be incomplete. Missing pieces fall back (see resolve.ts). */
  looks: Record<string, Art>;
  finish: { white: SideFinish; black: SideFinish };
  /** The original text and emoji symbols: built-in pieces need no picture. */
  symbols?: boolean;
}

export interface BoardTheme {
  id: string;
  name: string;
  light?: string;
  dark?: string;
}

export interface LibraryLook {
  id: string;
  name: string;
  group: string;
  art: Art;
  /** The same picture drawn to match one set, by set id. */
  finishes?: Record<string, Art>;
}

/** The look a variant's maker chose. Lives in `Design.art`; every field is optional. */
export interface VariantArt {
  set?: string;
  board?: string;
  /** One-off looks for single pieces in this variant, by piece id. */
  looks?: Record<string, PieceLook>;
  /** What becomes of every captured piece in this game. A piece's own pick wins. */
  capture?: CaptureStyle;
}
