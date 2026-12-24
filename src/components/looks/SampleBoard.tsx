import { useMemo } from "react";
import { Board } from "@/components/chess/Board";
import { BUILTIN_GAMES } from "@/game/library";
import { initialStateFromDesign } from "@/game/rules";
import type { GameState } from "@/game/types";

/** A board to look at, not to play on. */
export function StillBoard({ state, flipped = false }: { state: GameState; flipped?: boolean }) {
  return (
    <Board
      state={state}
      humanColor="w"
      flipped={flipped}
      legalFor={() => []}
      onMove={() => false}
      disabled
      quiet
    />
  );
}

/** Menagerie at the start: it has the most kinds of pieces on a small board. */
export function SampleBoard() {
  const state = useMemo(() => {
    const game = BUILTIN_GAMES.find((g) => g.id === "menagerie-8") ?? BUILTIN_GAMES[0];
    return initialStateFromDesign(game.build());
  }, []);
  return <StillBoard state={state} />;
}
