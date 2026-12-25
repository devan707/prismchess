import { Component, lazy, Suspense, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { canShow3D, saveBoard, useBoardChoice } from "@/board3d/prefs";
import { Box } from "@/components/icons";
import { GameTool } from "@/components/shell/GameTools";
import { Board } from "./Board";

// Three.js and the models only come down when someone opens the 3D board.
const Board3D = lazy(() => import("./Board3D"));

type Flat = ComponentProps<typeof Board>;
type Deep = ComponentProps<typeof Board3D>;
interface Props extends Flat, Pick<Deep, "hurry" | "ending" | "onBusy"> {
  /** Normal chess. Only that has a 3D board. */
  standard: boolean;
}

/** Back to the 2D board, in the middle of a game too. Nothing about the game changes. */
function goFlat() {
  saveBoard("2d");
  toast.message("This device couldn't show the 3D board, so here's the 2D one.");
}

/** A game's board: 2D, or 3D when the player picked it. */
export function GameBoard({ standard, hurry, ending, onBusy, ...board }: Props) {
  const deep = useBoardChoice() === "3d" && standard && canShow3D();
  if (!deep) return <Board {...board} />;
  const { state, humanColor, flipped, legalFor, onMove, disabled } = board;
  const { onSelectionChange, allowEnemyInspect, showHints } = board;
  const game = { state, humanColor, flipped, legalFor, onMove, disabled };
  return (
    <Catch onError={goFlat} instead={<Board {...board} />}>
      <Suspense
        fallback={
          <p
            role="status"
            className="grid aspect-square w-full board-width place-content-center rounded-2xl bg-[#040907] text-sm text-white/80 ring-1 ring-border sm:aspect-[7/6]"
          >
            Setting up the 3D board…
          </p>
        }
      >
        <Board3D
          {...game}
          {...{ onSelectionChange, allowEnemyInspect, showHints, hurry, ending, onBusy }}
          onFail={goFlat}
        />
      </Suspense>
    </Catch>
  );
}

/** What to tell someone whose browser can't draw in 3D. */
export const NO_3D = "This browser can't show 3D. Try Chrome, or another phone.";

/** The switch among a game's tools. Nothing in games that have no 3D board. */
export function BoardTool({ standard }: { standard: boolean }) {
  const deep = useBoardChoice() === "3d" && canShow3D();
  if (!standard) return null;
  const change = () => {
    if (!canShow3D()) return void toast.message(NO_3D);
    saveBoard(deep ? "2d" : "3d");
  };
  return <GameTool icon={Box} label={deep ? "2D board" : "3D board"} onClick={change} />;
}

/** The download can fail on a poor line, and then the game goes on in 2D. */
class Catch extends Component<
  { onError: () => void; instead: ReactNode; children: ReactNode },
  { broken: boolean }
> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.broken ? this.props.instead : this.props.children;
  }
}
