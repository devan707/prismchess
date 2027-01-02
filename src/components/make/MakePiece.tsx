import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { OUR_LINES } from "@/game/ours";
import { PIECE_LIBRARY } from "@/game/pieces";
import { FROM_NOTHING } from "@/lib/piece-start";
import { StartRow, STARTER } from "./StartRow";
import { WizardRow } from "./WizardRow";

const PIECES = ["K", "Q", "R", "B", "N", "P", ...Object.keys(OUR_LINES)];
const TILE = `${STARTER} prism-panel flex w-[5.25rem] flex-col`;
const NAME = "flex min-h-9 flex-1 items-center justify-center px-1 py-1 text-center text-xs font-medium leading-tight";

/** On Create: a piece made by hand from one that's there already, or made by the Wizard. */
export function MakePiece() {
  return (
    <div className="space-y-3">
      <StartRow title="Start from a piece" more={<Link to="/pieces/new" search={{ way: "hand" }} className="act -mr-2 shrink-0">All options</Link>} wide="sm:grid-cols-8">
        <Link to="/pieces/new" search={{ way: "hand", start: FROM_NOTHING }} className={TILE}>
          <span aria-hidden className="cover-squares flex aspect-[5/4] items-center justify-center bg-piece-tile font-display text-3xl text-muted-foreground">+</span>
          <span className={NAME}>From nothing</span>
        </Link>
        {PIECES.map((id) => (
          <Link key={id} to="/pieces/new" search={{ way: "hand", start: id }} className={TILE}>
            <span aria-hidden className="flex aspect-[5/4] items-center justify-center bg-piece-tile text-[2.6rem]"><PieceById id={id} color="w" def={PIECE_LIBRARY[id]} /></span>
            <span className={NAME}>{PIECE_LIBRARY[id].name}</span>
          </Link>
        ))}
      </StartRow>
      <WizardRow makes="piece" />
    </div>
  );
}
