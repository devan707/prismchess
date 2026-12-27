import { Component, lazy, Suspense, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { canShow3D, saveBoard, useBoardChoice } from "@/board3d/prefs";
import { Segments } from "@/components/ui/segments";
import { Board } from "./Board";

// Three.js and the models only come down when someone opens the 3D board.
const Board3D = lazy(() => import("./Board3D"));

/** Where a board puts a tool of its own among the tools of the game. */
export const BOARD_TOOLS = "board-tools";

type Flat = ComponentProps<typeof Board>;
type Deep = ComponentProps<typeof Board3D>;
interface Props extends Flat, Pick<Deep, "hurry" | "ending" | "onBusy"> {
  /** Normal chess. Only that has a 3D board. */
  standard: boolean;
  /** Set for a game begun from "Try 3D". Until 1.3 only those can be in 3D. */
  game?: string;
}

/** Back to the 2D board, in the middle of a game too. Nothing about the game changes. */
function flatten(game?: string) {
  saveBoard("2d", game);
  toast.message("This device couldn't show the 3D board, so here's the 2D one.");
}

/** A game's board: 2D, or 3D in a game begun from "Try 3D". */
export function GameBoard({ standard, game, hurry, ending, onBusy, ...board }: Props) {
  const deep = useBoardChoice(game) === "3d" && !!game && standard && canShow3D();
  if (!deep) return <Board {...board} />;
  const goFlat = () => flatten(game);
  const { state, humanColor, bottom, flipped, legalFor, onMove, disabled } = board;
  const { onSelectionChange, allowEnemyInspect, showHints, explore } = board;
  const position = { state, humanColor, bottom, flipped, legalFor, onMove, disabled };
  return (
    <Catch onError={goFlat} instead={<Board {...board} />}>
      <Suspense
        fallback={
          <p
            role="status"
            data-room="all"
            className="grid h-full w-full max-w-5xl place-content-center rounded-2xl bg-[#0c0b11] text-sm text-white/80 ring-1 ring-border"
          >
            Setting up the 3D board…
          </p>
        }
      >
        <Board3D
          {...position}
          {...{ onSelectionChange, allowEnemyInspect, showHints, explore, hurry, ending, onBusy }}
          onFail={goFlat}
          tools={BOARD_TOOLS}
        />
      </Suspense>
    </Catch>
  );
}

/** What to tell someone whose browser can't draw in 3D. */
export const NO_3D = "This browser can't show 3D. Try Chrome, or another phone.";

/** 2D or 3D, among a game's options. Nothing in games that have no 3D board. */
export function BoardSwitch({ game }: { game?: string }) {
  const deep = useBoardChoice(game) === "3d" && canShow3D();
  if (!game) return null;
  return (
    <Segments
      label="Board"
      value={deep ? "3d" : "2d"}
      options={[
        ["2d", "2D"],
        ["3d", "3D"],
      ]}
      onChange={(v) => {
        if (v === "3d" && !canShow3D()) return void toast.message(NO_3D);
        saveBoard(v, game);
      }}
    />
  );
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
