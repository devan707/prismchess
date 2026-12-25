import { useSyncExternalStore } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Color, GameState } from "@/game/types";
import { lastMoves } from "./moveText";
import { MovesSheet } from "./MovesSheet";
import { PieceGlyph } from "./PieceGlyph";

const KEY = "play:last-moves";
const listeners = new Set<() => void>();
/** For browsers that refuse to store anything: lasts for this visit. */
let picked: boolean | null = null;
const read = () => {
  if (picked !== null) return picked;
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
};
function save(on: boolean) {
  picked = on;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}
/** Whether the player wants the last moves on the game screen. On until switched off. */
const useOn = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), read, () => true);

export function LastMovesSwitch() {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <Label htmlFor="opt-last-moves" className="text-sm">Last two moves</Label>
        <p className="text-xs text-muted-foreground">In a line under the board, when there's room.</p>
      </div>
      <Switch id="opt-last-moves" checked={useOn()} onCheckedChange={save} />
    </div>
  );
}

/** The last two moves in one small line under the game, where there is room for it. A tap opens
 *  them all. The board never gets smaller for it: with too little room, the line isn't there. */
export function LastMoves({ state, shown, names, onGo }: { state: GameState; shown: GameState; names: Record<Color, string>; onGo: (at: number) => void }) {
  const on = useOn();
  if (!on) return null;
  const moves = lastMoves(shown);
  return (
    <div className="spare-line board-width">
      <span />
      {moves.length > 0 && (
        <MovesSheet
          state={state}
          names={names}
          onGo={onGo}
          trigger={
            <button
              type="button"
              aria-label={`Last moves: ${moves.map((m) => m.said).join(", then ")}. See all moves`}
              className="flex h-full cursor-pointer items-center justify-center gap-4 rounded-md px-3 text-xs tabular-nums text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {moves.map(({ move, where }, i) => (
                <span key={shown.history.length + i} className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="flex h-5 w-5 rounded-sm bg-piece-tile p-px">
                    <PieceGlyph piece={move.piece} def={shown.registry[move.piece.id]} className="h-full w-full" />
                  </span>
                  {where}
                </span>
              ))}
            </button>
          }
        />
      )}
    </div>
  );
}
