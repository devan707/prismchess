import type { Art, LibraryLook, PieceLook, PieceSet } from "./types";

/** What to draw. `side` = made for this color. `shared` = one picture for both
 *  colors, so stand it on the set's base. `symbol` = draw a text symbol or emoji. */
export type Drawing =
  | { kind: "side"; src: string }
  | { kind: "shared"; src: string }
  | { kind: "symbol"; piece?: string };

export interface ResolveInput {
  id: string;
  color: "w" | "b";
  def?: { look?: PieceLook; imageUrl?: string } | undefined;
  /** True for the pieces that ship with the game. */
  builtin: boolean;
  isBuiltin: (id: string) => boolean;
  set: PieceSet;
  /** The complete set everything can fall back to (Emerald). */
  base: PieceSet;
  overrides?: Record<string, PieceLook>;
  library: Record<string, LibraryLook>;
  /** Turns a stored picture reference into a URL, or null if it isn't allowed. */
  src: (ref: string) => string | null;
}

/** Custom pieces that a set may carry a picture for, by the set's own key.
 *  Both ids are the Trebuchet from Castle Siege. */
const SET_KEY: Record<string, string> = { "u:4yazww": "TR", "u:9zx7yq": "TR" };

/**
 * Order: the maker's pick for this piece in this variant, the set's picture,
 * the piece's own look, then Emerald. Anything missing or broken falls through
 * to the next one, so a piece always shows something.
 */
export function resolveLook(input: ResolveInput): Drawing {
  const { id, def, builtin, set, base, overrides } = input;
  return (
    wear(overrides?.[id], input) ??
    draw(set.looks[SET_KEY[id] ?? id], input) ??
    (builtin
      ? set.symbols
        ? null
        : draw(base.looks[id], input)
      : (wear(def?.look, input) ??
        (def?.imageUrl ? draw({ white: def.imageUrl }, input) : null))) ?? { kind: "symbol" }
  );
}

function wear(look: PieceLook | undefined, input: ResolveInput): Drawing | null {
  if (!look || typeof look !== "object") return null;
  switch (look.from) {
    case "set": {
      const fromSet = draw(input.set.looks[look.piece], input);
      if (fromSet) return fromSet;
      if (input.set.symbols && input.isBuiltin(look.piece)) {
        return { kind: "symbol", piece: look.piece };
      }
      return draw(input.base.looks[look.piece], input);
    }
    case "library": {
      const found = input.library[look.id];
      return draw(found?.finishes?.[input.set.id], input) ?? draw(found?.art, input);
    }
    case "upload":
      return draw({ white: look.white, black: look.black }, input);
    default:
      return null;
  }
}

function draw(art: Art | undefined, { color, src }: ResolveInput): Drawing | null {
  if (!art) return null;
  const white = art.white ? src(art.white) : null;
  if (!white) return null;
  if (art.neutral) return { kind: "side", src: white };
  const black = art.black ? src(art.black) : null;
  if (!black) return { kind: "shared", src: white };
  return { kind: "side", src: color === "w" ? white : black };
}

/** Only pictures the game serves itself, or one just picked on this device. */
export function isOwnPicture(url: string): boolean {
  return /^(\/api\/public\/|data:image\/(png|webp|jpeg);|blob:)/.test(url);
}
