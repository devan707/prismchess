import type { ReactNode } from "react";
import { RotateCcw, Shield, Snowflake, Sparkles } from "@/components/icons";
import { TURN } from "@/game/moves";
import { abilitiesOf, buttonsOf, isAction, isSteady, POWERS, readyAt, waitAt, type Action } from "@/game/powers";
import type { GameState, Piece } from "@/game/types";
import { cn } from "@/lib/utils";

const PURPLE = "var(--color-board-magic)";

/** On a piece's corner: a purple star while its power is ready, and the turns to go while it isn't.
 *  Nothing once it's used up, or on a piece without one. */
export function PowerSign({ piece, registry, gone }: { piece: Piece; registry: GameState["registry"]; /** Whether an ability can't come back, whatever it says about its rests. */ gone?: (i: number) => boolean }) {
  // The one that's ready first. One with some of its uses left is ready as well.
  const waits = abilitiesOf(registry[piece.id]).flatMap((p, i) => ((p.does === "dash" || (isAction(p) && !isSteady(p) && !piece.raisedOnce)) && waitAt(piece, i) !== -1 && !gone?.(i) ? [Math.max(0, waitAt(piece, i))] : []));
  if (!waits.length) return null;
  const wait = Math.min(...waits);
  return (
    <span
      aria-hidden
      data-power={wait}
      className="pointer-events-none absolute right-[3%] top-[3%] z-[15] flex h-[34%] min-h-3.5 w-[34%] min-w-3.5 items-center justify-center rounded-full font-bold leading-none text-white ring-1 ring-black/40"
      style={{ background: wait ? "rgb(40 32 52 / 0.92)" : PURPLE, fontSize: "max(9px, 0.42em)" }}
    >
      {wait ? wait : <Sparkles className="h-[78%] w-[78%]" />}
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

/** Under the board while a piece with abilities is in hand: one button for each that's ready, which
 *  shows what it can do, and then one that goes back to the piece's moves. They have one place, so
 *  they never cover a square. */
export function PowerSwitch({ abilities, on, onPick, turns }: { abilities: { power: Action; i: number }[]; on: number | null; onPick: (i: number) => void; /** It can be turned: the last button, or what goes with it once it's on. */ turns?: ReactNode }) {
  const shown = abilities.filter(({ i }) => on === null || on === i);
  // Two that do the same thing are told apart by their number.
  const label = ({ power }: { power: Action }, k: number) =>
    shown.filter((a) => a.power.does === power.does).length > 1 ? `${POWERS[power.does].button} ${k + 1}` : POWERS[power.does].button;
  return (
    <div className="absolute left-1/2 top-full z-30 flex -translate-x-1/2 gap-1.5">
      {on === TURN && <button type="button" aria-pressed onClick={() => onPick(TURN)} className={cn(PILL, "bg-popover text-popover-foreground ring-[var(--color-board-magic)]")}>Back to moves</button>}
      {shown.map((a, k) => (
        <button
          key={a.i}
          type="button"
          aria-pressed={on !== null}
          onClick={() => onPick(a.i)}
          className={cn(PILL, on !== null ? "bg-popover text-popover-foreground ring-[var(--color-board-magic)]" : "text-white ring-black/40", shown.length > 2 && "px-2 text-xs")}
          style={on !== null ? undefined : { background: PURPLE }}
        >
          {on !== null ? "Back to moves" : <><Sparkles className="h-4 w-4" /> {label(a, k)}</>}
        </button>
      ))}
      {(on === null || on === TURN) && turns}
    </div>
  );
}
/** Turns the piece in hand. */
export const TurnButton = ({ onPick }: { onPick: () => void }) => (
  <button type="button" onClick={onPick} className={cn(PILL, "text-white ring-black/40")} style={{ background: PURPLE }}><RotateCcw className="h-4 w-4 -scale-x-100" /> Turn</button>
);
const PILL = "flex h-10 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold shadow-lg ring-2 focus-visible:outline-none focus-visible:ring-ring";

/** The abilities of a piece that can be used right now, as far as rests go. */
export const readyButtons = (piece: Piece, registry: GameState["registry"]) =>
  buttonsOf(registry[piece.id]).filter(({ i }) => readyAt(piece, i));

/** In the same place, for an ability that comes after the move: nobody has to use it. */
export function EndTurn({ onEnd, turns }: { onEnd: () => void; turns?: ReactNode }) {
  return (
    <div className="absolute left-1/2 top-full z-30 flex -translate-x-1/2 gap-1.5">
      {turns}
      <button type="button" onClick={onEnd} className={cn(PILL, "bg-popover text-popover-foreground ring-[var(--color-board-magic)]")}>End your turn</button>
    </div>
  );
}
