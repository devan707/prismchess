import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Color, GameState } from "@/game/types";
import { pointsOnBoard } from "@/game/pieceValue";
import { Captured, MoveHistory } from "./MoveHistory";

/** Everything a game keeps count of: the moves, what was captured, and the points left. */
export function MovesSheet({
  state,
  names,
  trigger,
  onGo,
}: {
  state: GameState;
  names: Record<Color, string>;
  trigger: ReactNode;
  /** Shows the board as it was after this many moves. */
  onGo: (at: number) => void;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Moves</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-3">
          <MoveHistory state={state} bare />
          {state.history.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => onGo(0)}>
                Go to the start
              </Button>
              <Button variant="outline" onClick={() => onGo(state.history.length)}>
                Go to the latest
              </Button>
            </div>
          )}
          <Captured state={state} />
          <dl className="prism-panel grid grid-cols-[1fr_auto] gap-y-1 rounded-lg border p-3 text-sm">
            <dt className="col-span-2 text-xs text-muted-foreground">Points on the board</dt>
            {(["w", "b"] as const).map((c) => (
              <div key={c} className="contents">
                <dt>
                  {names[c]}, {c === "w" ? "White" : "Black"}
                </dt>
                <dd className="font-semibold tabular-nums">{pointsOnBoard(state, c)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">
            {state.standard
              ? "Pawn 1, knight 3, bishop 3, rook 5, queen 9."
              : "Tap a piece on the board to see what it's worth."}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
