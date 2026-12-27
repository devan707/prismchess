import type { Color, GameState, PieceId } from "@/game/types";
import { PieceById } from "@/components/chess/PieceGlyph";

interface Props {
  state: GameState;
  color: Color;
  selectedDrop: PieceId | null;
  onSelectDrop: (id: PieceId | null) => void;
  disabled?: boolean;
  /** While it's disabled, a tap shows what the piece does instead. */
  onLook?: (id: PieceId) => void;
}

const kindsOf = (state: GameState, color: Color) =>
  Object.entries(state.reserves[color]).filter(([id, n]) => n > 0 && state.registry[id]);

/** With one or two kinds of piece to add, they fit in the name bars and the board keeps the room. */
export const reservesFitBars = (state: GameState) =>
  kindsOf(state, "w").length <= 2 && kindsOf(state, "b").length <= 2;

/** The pieces one player can still add, as small buttons in their name bar. */
export function BarReserves({ state, color, selectedDrop, onSelectDrop, disabled, onLook }: Props) {
  return kindsOf(state, color).map(([id, n]) => {
    const def = state.registry[id];
    const on = !disabled && selectedDrop === id;
    return (
      <button
        key={id}
        type="button"
        disabled={disabled && !onLook}
        aria-pressed={disabled ? undefined : on}
        aria-label={disabled ? `${def.name}, ${n} left to add` : `Add ${def.name}, ${n} left`}
        onClick={() => (disabled ? onLook?.(id) : onSelectDrop(on ? null : id))}
        className={`-my-1 flex h-10 items-center gap-1 rounded-md border px-2 text-xs ${on ? "prism-edge bg-accent/40" : "bg-background hover:bg-accent/30"} disabled:opacity-60`}
      >
        {!disabled && (on ? "Tap a square" : "Add")}
        <span className="flex rounded-sm bg-piece-tile p-0.5">
          <PieceById id={id} color={color} def={def} className="text-base" />
        </span>
        <span className="font-mono">×{n}</span>
      </button>
    );
  });
}

export function ReservesPanel({ state, color, selectedDrop, onSelectDrop, disabled, onLook }: Props) {
  const reserves = state.reserves[color];
  const entries = Object.entries(reserves).filter(([, n]) => n > 0);
  if (entries.length === 0) return null;
  return (
    <div className="prism-panel flex w-full board-width shrink-0 items-center gap-2 overflow-x-auto rounded-lg border p-1">
      <span className="w-20 shrink-0 pl-1 text-xs text-muted-foreground">
        {selectedDrop
          ? "Tap an empty square."
          : `${color === "w" ? "White" : "Black"} can still add:`}
      </span>
      {entries.map(([id, n]) => {
        const def = state.registry[id];
        if (!def) return null;
        const selected = selectedDrop === id;
        return (
          <button
            key={id}
            disabled={disabled && !onLook}
            aria-label={`${def.name}, ${n} left to add`}
            type="button"
            className={`relative flex min-h-11 shrink-0 items-center gap-1 px-2 py-1 rounded-md border text-xs ${selected ? "prism-edge bg-accent/40" : "bg-background hover:bg-accent/30"} disabled:opacity-50`}
            onClick={() => (disabled ? onLook?.(id) : onSelectDrop(selected ? null : id))}
          >
            <span className="flex rounded-sm bg-piece-tile p-0.5">
              <PieceById id={id} color={color} def={def} className="text-xl" />
            </span>
            <span className="font-mono">×{n}</span>
          </button>
        );
      })}
    </div>
  );
}
