import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_SET, findBoard, findSet } from "./catalog";
import { useLookPrefs } from "./prefs";
import type { BoardTheme, PieceSet, VariantArt } from "./types";

interface Scope {
  art?: VariantArt | null;
  /** Show the maker's choice even if the player has a favorite. */
  asMade?: boolean;
}

const LooksContext = createContext<Scope>({});

/** Wrap anything that shows a variant, so its pieces and board use the
 *  maker's look unless the player picked their own. */
export function VariantLooks({ art, asMade, children }: Scope & { children: ReactNode }) {
  const value = useMemo(() => ({ art, asMade }), [art, asMade]);
  return <LooksContext.Provider value={value}>{children}</LooksContext.Provider>;
}

export interface Looks {
  set: PieceSet;
  board: BoardTheme;
  overrides: VariantArt["looks"];
  /** The maker's pick for captured pieces, whatever set the player likes. */
  capture: VariantArt["capture"];
}

export function useLooks(): Looks {
  const { art, asMade } = useContext(LooksContext);
  const prefs = useLookPrefs();
  return useMemo(() => {
    const mine = asMade ? null : prefs;
    const set = findSet(mine?.set) ?? findSet(art?.set) ?? findSet(DEFAULT_SET)!;
    const board =
      findBoard(mine?.board) ?? findBoard(art?.board) ?? findBoard(set.board) ?? findBoard("classic")!;
    return { set, board, overrides: art?.looks, capture: art?.capture };
  }, [art, asMade, prefs]);
}

/** Style for one square of a board. */
export function squareStyle(theme: BoardTheme, light: boolean): CSSProperties {
  const picture = light ? theme.light : theme.dark;
  return {
    backgroundColor: light ? "var(--color-board-light)" : "var(--color-board-dark)",
    ...(picture ? { backgroundImage: `url("${picture}")`, backgroundSize: "100% 100%" } : null),
  };
}

/** A square that was cut out: the page shows through. Below another square, that one's edge shows. */
export function gapStyle(under: boolean): CSSProperties {
  return under ? { background: "linear-gradient(to bottom, oklch(0 0 0 / 0.55), oklch(0 0 0 / 0.25) 14%, transparent 14%)" } : {};
}
