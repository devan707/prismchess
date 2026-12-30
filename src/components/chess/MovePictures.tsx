import type { GameState, Piece } from "@/game/types";
import { cn } from "@/lib/utils";
import { TurnMark } from "./Facing";
import { GhostMark, KeyMark, MoveMark, ShootMark, TurnedMark } from "./MoveMarks";
import type { MoveLine } from "./moveText";
import { PieceGlyph } from "./PieceGlyph";

/** At most this many pieces side by side. A charge can run over more. */
const MOST = 4;
/** And of the pieces that a Prism turned, since they come on top of the move itself. */
const MOST_TURNED = 2;

/** One move in pictures: the piece, the board's own mark for what it did, whom it did it to, and
 *  the square. Pieces that a Prism turned with it follow on a rainbow square. `short` leaves out where a piece came from when it took something. */
export function MovePictures({ line, state, short, size }: { line: MoveLine; state: GameState; short?: boolean; size: string }) {
  const { did, others, from, to, turned = [] } = line;
  const tile = (piece: Piece, i = 0, on?: "ghost" | "prism") => (
    <span key={i} className={cn("relative flex shrink-0 rounded-sm bg-piece-tile p-px", size, i > 0 && "-ml-2")}>
      {on === "ghost" && <GhostMark raise className="-m-0.5" />}
      {on === "prism" && <TurnedMark />}
      <PieceGlyph piece={piece} def={state.registry[piece.id]} className="relative h-full w-full" />
    </span>
  );
  const mark =
    did === "take" ? <MoveMark kind="capture" />
    : did === "shoot" ? <ShootMark className="h-full w-full" />
    : did === "swap" || did === "power" ? <MoveMark kind="swap" />
    : did === "turn" ? <TurnMark way={line.way!} />
    : null;
  // Moved as in e2-e4. For the rest, the mark and the other piece stand between the two squares.
  const plain = did === "go" || did === "put";
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle">
      {tile(line.piece)}
      {plain ? (
        <span>{from ? `${from}-${to}` : `on ${to}`}</span>
      ) : (
        <>
          {(!short || did === "turn") && <span>{from}</span>}
          {mark && <KeyMark>{mark}</KeyMark>}
          {others.length > 0 && (
            <span className="flex shrink-0">
              {others.slice(0, MOST).map((p, i) => tile(p, i, did === "raise" ? "ghost" : undefined))}
              {others.length > MOST && <span className="ml-0.5">+{others.length - MOST}</span>}
            </span>
          )}
          {did !== "turn" && <span>{to}</span>}
        </>
      )}
      {line.inPassing && <span>e.p.</span>}
      {line.became && (
        <>
          <span>=</span>
          {tile(line.became)}
        </>
      )}
      {turned.length > 0 && (
        <span className="ml-0.5 flex shrink-0 items-center gap-1">
          <span className="flex">{turned.slice(0, MOST_TURNED).map((t, i) => tile(t.piece, i, "prism"))}</span>
          {turned.length > MOST_TURNED && <span>+{turned.length - MOST_TURNED}</span>}
          {turned.length === 1 && turned[0].at && <span>{turned[0].at}</span>}
        </span>
      )}
    </span>
  );
}
