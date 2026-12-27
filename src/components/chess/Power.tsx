import type { CSSProperties } from "react";
import { Sparkles } from "@/components/icons";
import { hasPower, POWERS } from "@/game/powers";
import type { GameState, Piece } from "@/game/types";
import { cn } from "@/lib/utils";

const PURPLE = "var(--color-board-magic)";

/** On a piece's corner: a purple star while its power is ready, and the turns to go while it isn't.
 *  Nothing once it's used up, or on a piece without one. */
export function PowerSign({ piece, registry }: { piece: Piece; registry: GameState["registry"] }) {
  if (!hasPower(piece, registry) || (piece.wait ?? 0) < 0) return null;
  return (
    <span
      aria-hidden
      data-power={piece.wait ?? 0}
      className="pointer-events-none absolute right-[3%] top-[3%] z-[15] flex h-[34%] min-h-3.5 w-[34%] min-w-3.5 items-center justify-center rounded-full font-bold leading-none text-white ring-1 ring-black/40"
      style={{ background: piece.wait ? "rgb(40 32 52 / 0.92)" : PURPLE, fontSize: "max(9px, 0.42em)" }}
    >
      {piece.wait ? piece.wait : <Sparkles className="h-[78%] w-[78%]" />}
    </span>
  );
}

/** By the piece in hand: shows what its power can do, and goes back to its moves. */
export function PowerSwitch({ def, on, onToggle, style }: { def: GameState["registry"][string]; on: boolean; onToggle: () => void; style?: CSSProperties }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        "absolute z-30 flex h-9 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold shadow-lg ring-2 focus-visible:outline-none focus-visible:ring-ring",
        on ? "bg-popover text-popover-foreground ring-[var(--color-board-magic)]" : "text-white ring-black/40",
      )}
      style={{ ...(on ? {} : { background: PURPLE }), ...style }}
    >
      {on ? "Back to moves" : <><Sparkles className="h-4 w-4" /> {POWERS[def.power!.does].button}</>}
    </button>
  );
}
