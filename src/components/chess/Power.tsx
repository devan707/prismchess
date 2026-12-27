import { Shield, Snowflake, Sparkles } from "@/components/icons";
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

/** Over a piece that a power froze, or put a shield on, with the turns that are left. */
export function PieceState({ piece }: { piece: Piece }) {
  const turns = piece.frozen || piece.shield;
  if (!turns) return null;
  const Icon = piece.frozen ? Snowflake : Shield;
  return (
    <span
      aria-hidden
      data-state={piece.frozen ? "frozen" : "shielded"}
      className={cn("pointer-events-none absolute inset-[3%] z-[14]", piece.frozen ? "rounded-[18%]" : "rounded-full")}
      style={
        piece.frozen
          ? {
              // Thick at the edges and thin in the middle, so the piece's own color still shows.
              background: "linear-gradient(125deg, transparent 30%, rgb(255 255 255 / 0.4) 38%, transparent 46%), radial-gradient(circle, rgb(150 215 255 / 0.12) 35%, rgb(130 205 250 / 0.72) 85%)",
              boxShadow: "inset 0 0 0 2px rgb(225 245 255 / 0.95), inset 0 0 8px rgb(90 180 240 / 0.9)",
            }
          : { background: "radial-gradient(circle at 35% 28%, rgb(255 255 255 / 0.5), rgb(170 215 255 / 0.12) 45%, rgb(190 150 255 / 0.32))", boxShadow: "inset 0 0 0 2px rgb(235 225 255 / 0.95), 0 0 6px rgb(190 160 255 / 0.8)" }
      }
    >
      <span
        className="absolute bottom-0 left-0 flex h-[36%] min-h-3.5 items-center gap-px rounded-full px-[6%] font-bold leading-none text-white ring-1 ring-black/40"
        style={{ background: piece.frozen ? "rgb(24 88 140 / 0.95)" : "rgb(88 62 150 / 0.95)", fontSize: "max(9px, 0.42em)" }}
      >
        <Icon className="h-[78%] w-auto" />
        {turns}
      </span>
    </span>
  );
}

/** Under the board while a piece with a power is in hand: shows what the power can do, and goes
 *  back to the piece's moves. It has one place, so it never covers a square. */
export function PowerSwitch({ def, on, onToggle }: { def: GameState["registry"][string]; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        "absolute left-1/2 top-full z-30 flex h-10 -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold shadow-lg ring-2 focus-visible:outline-none focus-visible:ring-ring",
        on ? "bg-popover text-popover-foreground ring-[var(--color-board-magic)]" : "text-white ring-black/40",
      )}
      style={on ? undefined : { background: PURPLE }}
    >
      {on ? "Back to moves" : <><Sparkles className="h-4 w-4" /> {POWERS[def.power!.does].button}</>}
    </button>
  );
}
